const assert = require("assert");
const { getApps, initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, Timestamp } = require("firebase-admin/firestore");

const projectId = process.env.GCLOUD_PROJECT || "demo-growcommunitybiz";
const authPort = Number(process.env.AUTH_EMULATOR_PORT || 19199);
const functionsPort = Number(process.env.FUNCTIONS_EMULATOR_PORT || 15101);
const app = getApps().length ? getApps()[0] : initializeApp({ projectId });
const firestore = getFirestore(app);
const auth = getAuth(app);
const db = firestore;
const createdUids = new Set();

function callableUrl(name) {
  return `http://127.0.0.1:${functionsPort}/${projectId}/us-central1/${name}`;
}

async function signIn(email, password) {
  const response = await fetch(`http://127.0.0.1:${authPort}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password, returnSecureToken: true })
  });
  const body = await response.json();
  assert.equal(response.ok, true, JSON.stringify(body));
  return body.idToken;
}

async function callFunction(name, data, idToken) {
  const response = await fetch(callableUrl(name), {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ data })
  });
  const body = await response.json();
  if (!response.ok || body.error) {
    const error = new Error(body.error?.message || `Callable ${name} failed`);
    error.code = body.error?.status || response.status;
    throw error;
  }
  return body.result;
}

async function createUser(label, adminClaim = false) {
  const record = await auth.createUser({
    email: `deletion-${label}-${Date.now()}-${Math.random().toString(16).slice(2)}@example.test`,
    password: "DeletionPass123!"
  });
  createdUids.add(record.uid);
  if (adminClaim) await auth.setCustomUserClaims(record.uid, { admin: true });
  await db.collection("users").doc(record.uid).set({ uid: record.uid, email: record.email, role: adminClaim ? "admin" : "user" });
  return record;
}

async function writeInBatches(entries) {
  for (let offset = 0; offset < entries.length; offset += 450) {
    const batch = db.batch();
    entries.slice(offset, offset + 450).forEach(({ ref, data }) => batch.set(ref, data));
    await batch.commit();
  }
}

async function readJob(jobId) {
  const snapshot = await db.collection("accountDeletionJobs").doc(jobId).get();
  assert.equal(snapshot.exists, true);
  return snapshot.data();
}

async function processUntilComplete(jobId, token, seenStages = []) {
  for (let i = 0; i < 12; i += 1) {
    const jobBefore = await readJob(jobId);
    if (jobBefore.status === "complete") return seenStages;
    const result = await callFunction("processAccountDeletion", { jobId }, token);
    const jobAfter = await readJob(jobId);
    seenStages.push(`${jobBefore.stage}:${result.status}->${jobAfter.stage}`);
    if (jobAfter.status === "pending" && jobAfter.nextRetryAt) {
      await db.collection("accountDeletionJobs").doc(jobId).update({ nextRetryAt: Timestamp.fromMillis(Date.now() - 1) });
    }
  }
  throw new Error(`Deletion job ${jobId} did not complete`);
}

describe("Account deletion Functions (Firebase emulators only)", function () {
  this.timeout(120000);
  let administrator;
  let adminToken;

  before(async function () {
    administrator = await createUser("administrator", true);
    adminToken = await signIn(administrator.email, "DeletionPass123!");
  });

  after(async function () {
    for (const uid of createdUids) await auth.deleteUser(uid).catch(() => {});
  });

  it("deletes more than 500 posts and businesses across batches, then removes user/Auth records", async function () {
    const target = await createUser("large-account");
    const businessEntries = [];
    const postEntries = [];
    for (let i = 0; i < 505; i += 1) {
      const businessId = `deletion-large-business-${target.uid}-${i}`;
      businessEntries.push({ ref: db.collection("businesses").doc(businessId), data: { ownerUID: target.uid, businessName: `Business ${i}`, category: "Test", description: "test", businessImages: [] } });
      if (i < 3) {
        postEntries.push({ ref: db.collection("business_posts").doc(`deletion-large-post-${target.uid}-${i}`), data: { ownerUID: target.uid, businessId, imageURL: "https://example.test/image.jpg", caption: "test" } });
      }
    }
    await writeInBatches([...businessEntries, ...postEntries]);
    const requested = await callFunction("deleteUserAccount", { uid: target.uid }, adminToken);
    const stages = await processUntilComplete(requested.jobId, adminToken);
    assert(stages.length >= 5, `expected multiple deletion stages, got ${stages.join(",")}`);
    assert.equal((await db.collection("businesses").where("ownerUID", "==", target.uid).get()).empty, true);
    assert.equal((await db.collection("business_posts").where("ownerUID", "==", target.uid).get()).empty, true);
    assert.equal((await db.collection("users").doc(target.uid).get()).exists, false);
    await assert.rejects(auth.getUser(target.uid));
    const completed = await readJob(requested.jobId);
    assert.equal(completed.status, "complete");
    assert.equal(completed.stage, "complete");
    const replay = await callFunction("processAccountDeletion", { jobId: requested.jobId }, adminToken);
    assert.equal(replay.status, "busy_or_complete");
  });

  it("allows only one concurrent worker claim and recovers an expired lease", async function () {
    const target = await createUser("concurrent");
    const requested = await callFunction("deleteUserAccount", { uid: target.uid }, adminToken);
    await db.collection("accountDeletionJobs").doc(requested.jobId).update({
      leaseUntil: Timestamp.fromMillis(Date.now() + 120000),
      leaseId: "test-held-lease"
    });
    const results = await Promise.all([
      callFunction("processAccountDeletion", { jobId: requested.jobId }, adminToken),
      callFunction("processAccountDeletion", { jobId: requested.jobId }, adminToken)
    ]);
    assert(results.every((result) => result.status === "busy_or_complete"));
    await db.collection("accountDeletionJobs").doc(requested.jobId).update({
      leaseUntil: Timestamp.fromMillis(Date.now() - 1),
      nextRetryAt: Timestamp.fromMillis(Date.now() - 1)
    });
    const recovered = await callFunction("processAccountDeletion", { jobId: requested.jobId }, adminToken);
    assert.equal(recovered.success, true);
    await processUntilComplete(requested.jobId, adminToken);
    assert.equal((await readJob(requested.jobId)).retryCount || 0, 0);
  });

  it("records a controlled partial failure, retries, protects the last admin, and is idempotent", async function () {
    const target = await createUser("retry");
    const jobRef = db.collection("accountDeletionJobs").doc();
    await jobRef.set({ targetUID: target.uid, status: "pending", stage: "invalid-test-stage", cursor: null, retryCount: 0 });
    await assert.rejects(callFunction("processAccountDeletion", { jobId: jobRef.id }, adminToken));
    let failed = await readJob(jobRef.id);
    assert.equal(failed.status, "pending");
    assert.equal(failed.retryCount, 1);
    assert(failed.lastError);
    await jobRef.update({ stage: "posts", nextRetryAt: Timestamp.fromMillis(Date.now() - 1) });
    await processUntilComplete(jobRef.id, adminToken);
    assert.equal((await readJob(jobRef.id)).status, "complete");
    const replay = await callFunction("processAccountDeletion", { jobId: jobRef.id }, adminToken);
    assert.equal(replay.status, "busy_or_complete");

    await assert.rejects(callFunction("deleteUserAccount", { uid: administrator.uid }, adminToken), (error) => error.code === "FAILED_PRECONDITION");
  });
});
