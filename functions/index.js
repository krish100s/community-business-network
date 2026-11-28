const functions = require("firebase-functions/v1");
const admin = require("firebase-admin");
const nodemailer = require("nodemailer");
const crypto = require("crypto");
const { FieldPath, FieldValue, Timestamp } = require("firebase-admin/firestore");
const { defineString, defineSecret } = require("firebase-functions/params");

const SMTP_HOST = defineString("SMTP_HOST");
const SMTP_PORT = defineString("SMTP_PORT", { default: "587" });
const SMTP_SECURE = defineString("SMTP_SECURE", { default: "false" });
const SMTP_USER = defineString("SMTP_USER");
const SMTP_FROM = defineString("SMTP_FROM");
const SMTP_PASS = defineSecret("SMTP_PASS");
const CLOUDINARY_CLOUD_NAME = defineString("CLOUDINARY_CLOUD_NAME");
const CLOUDINARY_API_KEY = defineString("CLOUDINARY_API_KEY");
const CLOUDINARY_API_SECRET = defineSecret("CLOUDINARY_API_SECRET");

admin.initializeApp();

function requireAdmin(context) {
  if (!context.auth || context.auth.token.admin !== true) {
    throw new functions.https.HttpsError("permission-denied", "Administrator access required.");
  }
}

const CLOUDINARY_MAX_BYTES = 10 * 1024 * 1024;
const CLOUDINARY_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

function cloudinarySignature(parameters, secret) {
  const serialized = Object.keys(parameters).sort().map((key) => `${key}=${parameters[key]}`).join("&");
  return crypto.createHash("sha1").update(`${serialized}${secret}`).digest("hex");
}

async function assertUploadOwner(uid, category, businessId) {
  if (category === "profile") return uid;
  if (!businessId) throw new functions.https.HttpsError("invalid-argument", "A business is required for this upload.");
  const business = await admin.firestore().collection("businesses").doc(businessId).get();
  if (!business.exists || (business.data().ownerUID !== uid && !(await isAdminUid(uid)))) {
    throw new functions.https.HttpsError("permission-denied", "You cannot upload for this business.");
  }
  return business.data().ownerUID;
}

async function isAdminUid(uid) {
  const user = await admin.auth().getUser(uid);
  return user.customClaims && user.customClaims.admin === true;
}

exports.createCloudinaryUploadSignature = functions.runWith({ secrets: [CLOUDINARY_API_SECRET] }).https.onCall(async (data, context) => {
  if (!context.auth) throw new functions.https.HttpsError("unauthenticated", "Authentication is required.");
  const category = String(data && data.category || "").trim();
  const businessId = String(data && data.businessId || "").trim();
  const contentType = String(data && data.contentType || "").trim().toLowerCase();
  const size = Number(data && data.size);
  if (!["profile", "business-logo", "business-gallery", "post"].includes(category)) {
    throw new functions.https.HttpsError("invalid-argument", "Invalid upload category.");
  }
  if (!CLOUDINARY_MIME_TYPES.has(contentType)) {
    throw new functions.https.HttpsError("invalid-argument", "Only JPEG, PNG, WEBP, and GIF images are allowed.");
  }
  if (!Number.isSafeInteger(size) || size <= 0 || size > CLOUDINARY_MAX_BYTES) {
    throw new functions.https.HttpsError("invalid-argument", "Image exceeds the 10 MB limit.");
  }
  const ownerUid = await assertUploadOwner(context.auth.uid, category, businessId);
  let cloudName;
  let apiKey;
  let apiSecret;
  try {
    cloudName = CLOUDINARY_CLOUD_NAME.value();
    apiKey = CLOUDINARY_API_KEY.value();
    apiSecret = CLOUDINARY_API_SECRET.value();
  } catch (error) {
    throw new functions.https.HttpsError("failed-precondition", "Cloudinary is not configured.");
  }
  if (!cloudName || !apiKey || !apiSecret) {
    throw new functions.https.HttpsError("failed-precondition", "Cloudinary is not configured.");
  }
  const folder = `growcommunitybiz/${category}/${ownerUid}`;
  const publicId = crypto.randomUUID();
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = cloudinarySignature({ folder, public_id: publicId, timestamp }, apiSecret);
  return { cloudName, apiKey, folder, publicId, resourceType: "image", timestamp, signature, maxBytes: CLOUDINARY_MAX_BYTES };
});

function validateUid(value) {
  const uid = String(value || "").trim();
  if (!uid || uid.length > 128) {
    throw new functions.https.HttpsError("invalid-argument", "A valid user UID is required.");
  }
  return uid;
}

async function countAdministrators() {
  let nextPageToken;
  let count = 0;
  do {
    const page = await admin.auth().listUsers(1000, nextPageToken);
    count += page.users.filter((user) => user.customClaims && user.customClaims.admin === true).length;
    nextPageToken = page.pageToken;
  } while (nextPageToken);
  return count;
}

const ADMIN_REGISTRY_ID = "administrator-registry";

async function listAdministratorUids() {
  const adminUids = [];
  let nextPageToken;
  do {
    const page = await admin.auth().listUsers(1000, nextPageToken);
    page.users.forEach((user) => {
      if (user.customClaims && user.customClaims.admin === true) adminUids.push(user.uid);
    });
    nextPageToken = page.pageToken;
  } while (nextPageToken);
  return adminUids;
}

async function reconcileAdministratorRegistry() {
  const ref = admin.firestore().collection("systemState").doc(ADMIN_REGISTRY_ID);
  const adminUids = await listAdministratorUids();
  await ref.set({ adminUids, updatedAt: FieldValue.serverTimestamp() });
  return { ref, adminUids: new Set(adminUids) };
}

const getAdministratorRegistry = reconcileAdministratorRegistry;

async function assertNotLastAdministrator(uid) {
  const target = await admin.auth().getUser(uid);
  const { adminUids } = await getAdministratorRegistry();
  if (target.customClaims && target.customClaims.admin === true && adminUids.size <= 1) {
    throw new functions.https.HttpsError("failed-precondition", "The last administrator cannot be removed or disabled.");
  }
}

async function restoreUserClaims(uid, claims) {
  await admin.auth().setCustomUserClaims(uid, claims);
  await reconcileAdministratorRegistry();
}

const ADMIN_OPERATION_LOCK_ID = "administrator-role-operation";
const ADMIN_OPERATION_LEASE_MS = 30 * 1000;

async function withAdministratorOperationLock(operation) {
  const firestore = admin.firestore();
  const lockRef = firestore.collection("systemLocks").doc(ADMIN_OPERATION_LOCK_ID);
  const lockId = crypto.randomUUID();
  const now = Date.now();

  await firestore.runTransaction(async (transaction) => {
    const lock = await transaction.get(lockRef);
    const data = lock.data() || {};
    if (lock.exists && data.leaseUntil && data.leaseUntil.toMillis && data.leaseUntil.toMillis() > now) {
      throw new functions.https.HttpsError("aborted", "Another administrator operation is in progress.");
    }
    transaction.set(lockRef, {
      lockId,
      leaseUntil: Timestamp.fromMillis(now + ADMIN_OPERATION_LEASE_MS),
      updatedAt: FieldValue.serverTimestamp()
    });
  });

  try {
    return await operation();
  } finally {
    await firestore.runTransaction(async (transaction) => {
      const lock = await transaction.get(lockRef);
      if (lock.exists && lock.data().lockId === lockId) transaction.delete(lockRef);
    }).catch(() => {
      // The lease is finite, so a failed cleanup cannot permanently block admin operations.
    });
  }
}

async function deleteQueryDocuments(query) {
  const snapshot = await query.get();
  if (snapshot.empty) return;
  const batch = admin.firestore().batch();
  snapshot.docs.forEach((doc) => batch.delete(doc.ref));
  await batch.commit();
}

async function initializePublicStats(data, context) {
  requireAdmin(context);
  const firestore = admin.firestore();
  const statsRef = firestore.collection("publicStats").doc("site");
  try {
    return await firestore.runTransaction(async (transaction) => {
      const existing = await transaction.get(statsRef);
      if (existing.exists) {
        throw new functions.https.HttpsError("already-exists", "Public statistics are already initialized.");
      }
      const [users, businesses, posts] = await Promise.all([
        transaction.get(firestore.collection("users")),
        transaction.get(firestore.collection("businesses")),
        transaction.get(firestore.collection("business_posts"))
      ]);
      transaction.create(statsRef, {
        userCount: users.size,
        businessCount: businesses.size,
        postCount: posts.size,
        initializedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp()
      });
      return { success: true, userCount: users.size, businessCount: businesses.size, postCount: posts.size };
    });
  } catch (error) {
    if (error instanceof functions.https.HttpsError) throw error;
    if (String(error && error.code) === "6" || String(error && error.code).toLowerCase() === "already-exists") {
      throw new functions.https.HttpsError("already-exists", "Public statistics are already initialized.");
    }
    throw error;
  }
}

exports.initializePublicStats = functions.https.onCall(initializePublicStats);

async function updatePublicStats(change, field, eventId) {
  const delta = !change.before.exists && change.after.exists ? 1
    : change.before.exists && !change.after.exists ? -1
      : 0;
  if (!delta) return null;
  const firestore = admin.firestore();
  const eventRef = firestore.collection("publicStatsEvents").doc(eventId);
  const statsRef = firestore.collection("publicStats").doc("site");
  await firestore.runTransaction(async (transaction) => {
    const event = await transaction.get(eventRef);
    if (event.exists) return;
    const stats = await transaction.get(statsRef);
    if (!stats.exists || !stats.data().initializedAt) return;
    const current = stats.exists ? Number(stats.data()[field] || 0) : 0;
    transaction.set(statsRef, {
      [field]: Math.max(0, current + delta),
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });
    transaction.create(eventRef, {
      field,
      delta,
      createdAt: FieldValue.serverTimestamp()
    });
  });
  return null;
}

exports.updatePublicStatsOnUserChange = functions.firestore.document("users/{uid}").onWrite((change, context) => updatePublicStats(change, "userCount", context.eventId));
exports.updatePublicStatsOnBusinessChange = functions.firestore.document("businesses/{businessId}").onWrite((change, context) => updatePublicStats(change, "businessCount", context.eventId));
exports.updatePublicStatsOnPostChange = functions.firestore.document("business_posts/{postId}").onWrite((change, context) => updatePublicStats(change, "postCount", context.eventId));

exports.listAdminUsers = functions.https.onCall(async (data, context) => {
  requireAdmin(context);
  const snapshot = await admin.firestore().collection("users").get();
  return {
    users: snapshot.docs.map((userDoc) => {
      const data = userDoc.data() || {};
      return {
        id: userDoc.id,
        fullname: typeof data.fullname === "string" ? data.fullname : "",
        email: typeof data.email === "string" ? data.email : "",
        businessname: typeof data.businessname === "string" ? data.businessname : "",
        role: data.role === "admin" ? "admin" : (data.role === "user" ? "user" : "")
      };
    })
  };
});

exports.setUserAdminRole = functions.https.onCall(async (data, context) => {
  requireAdmin(context);
  const uid = validateUid(data && data.uid);
  const enabled = data && data.enabled === true;
  return withAdministratorOperationLock(async () => {
    if (!enabled) await assertNotLastAdministrator(uid);
    const user = await admin.auth().getUser(uid);
    const claims = { ...(user.customClaims || {}) };
    const previousClaims = { ...claims };
    if (enabled) claims.admin = true;
    else delete claims.admin;

    if (enabled) {
      const userRef = admin.firestore().collection("users").doc(uid);
      const previousRole = (await userRef.get()).data()?.role;
      await admin.firestore().collection("users").doc(uid).set({
        role: "admin",
        updatedAt: FieldValue.serverTimestamp()
      }, { merge: true });
      try {
        await admin.auth().setCustomUserClaims(uid, claims);
        await reconcileAdministratorRegistry();
      } catch (error) {
        await userRef.set({
          ...(previousRole === undefined ? { role: "user" } : { role: previousRole }),
          updatedAt: FieldValue.serverTimestamp()
        }, { merge: true }).catch(() => {});
        await reconcileAdministratorRegistry().catch(() => {});
        throw error;
      }
    } else {
      await admin.auth().setCustomUserClaims(uid, claims);
      try {
        await admin.firestore().collection("users").doc(uid).set({
          role: "user",
          updatedAt: FieldValue.serverTimestamp()
        }, { merge: true });
        await reconcileAdministratorRegistry();
      } catch (error) {
        await reconcileAdministratorRegistry().catch(() => {});
        throw error;
      }
    }

    return { success: true, uid, admin: enabled };
  });
});

exports.disableUserAccount = functions.https.onCall(async (data, context) => {
  requireAdmin(context);
  const uid = validateUid(data && data.uid);
  return withAdministratorOperationLock(async () => {
    await assertNotLastAdministrator(uid);
    const target = await admin.auth().getUser(uid);
    await admin.auth().updateUser(uid, { disabled: true });
    try {
      await admin.firestore().collection("users").doc(uid).set({
        accountStatus: "disabled",
        updatedAt: FieldValue.serverTimestamp()
      }, { merge: true });
      await reconcileAdministratorRegistry();
    } catch (error) {
      await admin.auth().updateUser(uid, { disabled: target.disabled }).catch(() => {});
      throw error;
    }
    return { success: true, uid, disabled: true };
  });
});

exports.deleteUserAccount = functions.https.onCall(async (data, context) => {
  requireAdmin(context);
  const uid = validateUid(data && data.uid);
  return withAdministratorOperationLock(async () => {
    await assertNotLastAdministrator(uid);
    const jobRef = admin.firestore().collection("accountDeletionJobs").doc();
    await jobRef.set({
      targetUID: uid,
      status: "pending",
      stage: "posts",
      cursor: null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp()
    });
    return { success: true, jobId: jobRef.id, status: "pending" };
  });
});

async function processDeletionJobStep(jobId) {
  const firestore = admin.firestore();
  const jobRef = firestore.collection("accountDeletionJobs").doc(jobId);
  const jobSnap = await jobRef.get();
  if (!jobSnap.exists) throw new functions.https.HttpsError("not-found", "Deletion job not found.");
  const job = jobSnap.data();
  if (job.status === "complete") return { success: true, status: "complete" };
  const uid = validateUid(job.targetUID);
  await assertNotLastAdministrator(uid);
  const pageSize = 400;

  if (job.stage === "posts") {
    let query = firestore.collection("business_posts").orderBy(FieldPath.documentId()).limit(pageSize);
    if (job.cursor) query = query.startAfter(job.cursor);
    const page = await query.get();
    const ownedBusinessIds = new Set();
    const businessCache = new Map();
    for (const post of page.docs) {
      const businessId = post.data().businessId;
      if (post.data().ownerUID === uid) ownedBusinessIds.add(businessId);
      if (!businessCache.has(businessId)) {
        businessCache.set(businessId, await firestore.collection("businesses").doc(businessId).get());
      }
      const business = businessCache.get(businessId);
      if (business.exists && business.data().ownerUID === uid) ownedBusinessIds.add(businessId);
    }
    const batch = firestore.batch();
    page.docs.forEach((post) => {
      if (post.data().ownerUID === uid || ownedBusinessIds.has(post.data().businessId)) batch.delete(post.ref);
    });
    if (!page.empty) await batch.commit();
    await jobRef.update(page.size < pageSize
      ? { stage: "businesses", cursor: null, status: "running", updatedAt: FieldValue.serverTimestamp() }
      : { cursor: page.docs[page.docs.length - 1].id, status: "running", updatedAt: FieldValue.serverTimestamp() });
    return { success: true, status: "running", stage: page.size < pageSize ? "businesses" : "posts" };
  }

  if (job.stage === "businesses") {
    let query = firestore.collection("businesses").where("ownerUID", "==", uid).orderBy(FieldPath.documentId()).limit(pageSize);
    if (job.cursor) query = query.startAfter(job.cursor);
    const page = await query.get();
    if (!page.empty) {
      const batch = firestore.batch();
      page.docs.forEach((business) => batch.delete(business.ref));
      await batch.commit();
    }
    await jobRef.update(page.size < pageSize
      ? { stage: "user", cursor: null, status: "running", updatedAt: FieldValue.serverTimestamp() }
      : { cursor: page.docs[page.docs.length - 1].id, status: "running", updatedAt: FieldValue.serverTimestamp() });
    return { success: true, status: "running", stage: page.size < pageSize ? "user" : "businesses" };
  }

  if (job.stage === "user") {
    await firestore.collection("users").doc(uid).delete();
    await jobRef.update({ stage: "auth", status: "running", updatedAt: FieldValue.serverTimestamp() });
    return { success: true, status: "running", stage: "auth" };
  }

  if (job.stage === "auth") {
    await withAdministratorOperationLock(async () => {
      await assertNotLastAdministrator(uid);
      await admin.auth().deleteUser(uid);
      await reconcileAdministratorRegistry();
    });
    await jobRef.update({ stage: "complete", status: "complete", updatedAt: FieldValue.serverTimestamp() });
    return { success: true, status: "complete", cloudinaryCleanup: "not_available_without_public_ids" };
  }

  throw new functions.https.HttpsError("failed-precondition", "Unknown deletion job stage.");
}

async function claimDeletionJob(jobRef) {
  return admin.firestore().runTransaction(async (transaction) => {
    const current = await transaction.get(jobRef);
    const data = current.data() || {};
    const now = Date.now();
    if (!current.exists || data.status === "complete") return false;
    if (data.nextRetryAt && data.nextRetryAt.toMillis && data.nextRetryAt.toMillis() > now) return false;
    if (data.leaseUntil && data.leaseUntil.toMillis && data.leaseUntil.toMillis() > now) return false;
    transaction.update(jobRef, {
      status: "running",
      leaseId: crypto.randomUUID(),
      leaseUntil: Timestamp.fromMillis(now + 2 * 60 * 1000),
      updatedAt: FieldValue.serverTimestamp()
    });
    return true;
  });
}

async function releaseDeletionLease(jobRef) {
  await jobRef.update({
    leaseId: FieldValue.delete(),
    leaseUntil: FieldValue.delete(),
    updatedAt: FieldValue.serverTimestamp()
  });
}

exports.processAccountDeletion = functions.https.onCall(async (data, context) => {
  requireAdmin(context);
  const jobId = String(data && data.jobId || "").trim();
  if (!jobId) throw new functions.https.HttpsError("invalid-argument", "A deletion job ID is required.");
  const jobRef = admin.firestore().collection("accountDeletionJobs").doc(jobId);
  if (!await claimDeletionJob(jobRef)) return { success: true, status: "busy_or_complete" };
  try {
    const result = await processDeletionJobStep(jobId);
    await releaseDeletionLease(jobRef);
    return result;
  } catch (error) {
    await jobRef.update({
      status: "pending",
      lastError: String(error && error.message || error).slice(0, 1000),
      retryCount: FieldValue.increment(1),
      nextRetryAt: Timestamp.fromMillis(Date.now() + 60 * 1000),
      leaseId: FieldValue.delete(),
      leaseUntil: FieldValue.delete(),
      updatedAt: FieldValue.serverTimestamp()
    });
    throw new functions.https.HttpsError("internal", "Deletion job paused and will retry.");
  }
});

exports.processPendingAccountDeletions = functions.pubsub.schedule("every 5 minutes").onRun(async () => {
  const snapshot = await admin.firestore().collection("accountDeletionJobs")
    .where("status", "in", ["pending", "running"]).limit(25).get();
  for (const job of snapshot.docs) {
    const claimed = await claimDeletionJob(job.ref);
    if (!claimed) continue;
    try {
      await processDeletionJobStep(job.id);
      await releaseDeletionLease(job.ref);
    } catch (error) {
      await job.ref.update({
        status: "pending",
        lastError: String(error && error.message || error).slice(0, 1000),
        retryCount: FieldValue.increment(1),
        nextRetryAt: Timestamp.fromMillis(Date.now() + 60 * 1000),
        leaseId: FieldValue.delete(),
        leaseUntil: FieldValue.delete(),
        updatedAt: FieldValue.serverTimestamp()
      });
    }
  }
  return null;
});

function getSmtpConfig() {
  const cfg = {
    host: SMTP_HOST.value(),
    port: SMTP_PORT.value(),
    secure: SMTP_SECURE.value(),
    user: SMTP_USER.value(),
    pass: SMTP_PASS.value(),
    from: SMTP_FROM.value()
  };
  if (!cfg.host || !cfg.user || !cfg.pass || !cfg.from) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "SMTP parameters are not configured."
    );
  }
  return cfg;
}

function createTransporter() {
  const cfg = getSmtpConfig();
  return nodemailer.createTransport({
    host: cfg.host,
    port: Number(cfg.port || 587),
    secure: String(cfg.secure || "false") === "true",
    auth: {
      user: cfg.user,
      pass: cfg.pass
    }
  });
}

function createOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function hashOtp(otp) {
  return crypto.createHash("sha256").update(otp).digest("hex");
}

const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;

exports.sendEmailResetOtp = functions.runWith({ secrets: [SMTP_PASS] }).https.onCall(async (data) => {
  const email = String(data.email || "").trim().toLowerCase();
  if (!email) {
    throw new functions.https.HttpsError("invalid-argument", "Email is required.");
  }

  const snapshot = await admin.firestore().collection("users").where("email", "==", email).limit(1).get();
  if (snapshot.empty) {
    throw new functions.https.HttpsError("not-found", "No account found for that email.");
  }

  const rateKey = crypto.createHash("sha256").update(email).digest("hex");
  const rateRef = admin.firestore().collection("passwordResetRateLimits").doc(rateKey);
  const rateDoc = await rateRef.get();
  if (rateDoc.exists && rateDoc.data().lastSentAt && Date.now() - rateDoc.data().lastSentAt.toMillis() < OTP_RESEND_COOLDOWN_MS) {
    throw new functions.https.HttpsError("resource-exhausted", "Please wait before requesting another code.");
  }

  const otp = createOtp();
  const sessionId = crypto.randomUUID();
  const expiresAt = Date.now() + OTP_TTL_MS;

  await admin.firestore().collection("passwordResetOtps").doc(sessionId).set({
    email,
    otpHash: hashOtp(otp),
    createdAt: FieldValue.serverTimestamp(),
    expiresAt: Timestamp.fromMillis(expiresAt),
    used: false,
    verified: false,
    attempts: 0,
    maxAttempts: OTP_MAX_ATTEMPTS
  });
  await rateRef.set({ lastSentAt: FieldValue.serverTimestamp() }, { merge: true });

  const transporter = createTransporter();
  await transporter.sendMail({
    from: getSmtpConfig().from,
    to: email,
    subject: "GrowCommunityBiz - Password Reset OTP",
    text: `
GrowCommunityBiz

Your password reset OTP is:

${otp}

This OTP will expire in 10 minutes.

If you did not request a password reset, please ignore this email.
`
  });

  return { sessionId };
});

exports.verifyEmailResetOtp = functions.https.onCall(async (data) => {
  const email = String(data.email || "").trim().toLowerCase();
  const otp = String(data.otp || "").trim();
  const sessionId = String(data.sessionId || "").trim();

  if (!email || !otp || !sessionId) {
    throw new functions.https.HttpsError("invalid-argument", "Email, OTP, and session ID are required.");
  }

  const ref = admin.firestore().collection("passwordResetOtps").doc(sessionId);
  const result = await admin.firestore().runTransaction(async (transaction) => {
    const doc = await transaction.get(ref);
    if (!doc.exists) return "missing";
    const dataDoc = doc.data() || {};
    if (dataDoc.used) return "used";
    if (dataDoc.expiresAt && dataDoc.expiresAt.toMillis && dataDoc.expiresAt.toMillis() < Date.now()) return "expired";
    if (Number(dataDoc.attempts || 0) >= Number(dataDoc.maxAttempts || OTP_MAX_ATTEMPTS)) return "locked";
    if (dataDoc.email !== email || dataDoc.otpHash !== hashOtp(otp)) {
      transaction.update(ref, { attempts: FieldValue.increment(1) });
      return "invalid";
    }
    transaction.update(ref, { verified: true, verifiedAt: FieldValue.serverTimestamp() });
    return "verified";
  });
  if (result === "missing") throw new functions.https.HttpsError("not-found", "OTP session not found.");
  if (result === "expired") throw new functions.https.HttpsError("deadline-exceeded", "OTP expired. Please request a new one.");
  if (result === "used" || result === "locked") throw new functions.https.HttpsError("failed-precondition", "OTP already used or locked.");
  if (result === "invalid") throw new functions.https.HttpsError("permission-denied", "Invalid OTP.");
  return { success: true };
});

exports.resetPasswordWithEmailOtp = functions.https.onCall(async (data) => {
  const email = String(data.email || "").trim().toLowerCase();
  const sessionId = String(data.sessionId || "").trim();
  const newPassword = String(data.newPassword || "");

  if (!email || !sessionId || !newPassword) {
    throw new functions.https.HttpsError("invalid-argument", "Email, session ID, and new password are required.");
  }
  if (newPassword.length < 8) {
    throw new functions.https.HttpsError("invalid-argument", "Password must be at least 8 characters.");
  }

  const sessionDoc = await admin.firestore().collection("passwordResetOtps").doc(sessionId).get();
  if (!sessionDoc.exists || !sessionDoc.data().verified || sessionDoc.data().used) {
    throw new functions.https.HttpsError("permission-denied", "Email OTP verification required.");
  }
  if (sessionDoc.data().expiresAt && sessionDoc.data().expiresAt.toMillis && sessionDoc.data().expiresAt.toMillis() < Date.now()) {
    throw new functions.https.HttpsError("deadline-exceeded", "OTP expired. Please request a new one.");
  }

  if (sessionDoc.data().email !== email) {
    throw new functions.https.HttpsError("permission-denied", "Email does not match verified session.");
  }

  const userRecord = await admin.auth().getUserByEmail(email);
  await admin.firestore().runTransaction(async (transaction) => {
    const latest = await transaction.get(sessionDoc.ref);
    const latestData = latest.data() || {};
    if (!latest.exists || !latestData.verified || latestData.used) {
      throw new functions.https.HttpsError("failed-precondition", "OTP session is no longer valid.");
    }
    transaction.update(sessionDoc.ref, { used: true, usedAt: FieldValue.serverTimestamp() });
  });
  await admin.auth().updateUser(userRecord.uid, { password: newPassword });

  return { success: true };
});
