const assert = require("assert");
const crypto = require("crypto");
const { getApps, initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");

const projectId = process.env.GCLOUD_PROJECT || "demo-growcommunitybiz";
const functionsPort = process.env.FUNCTIONS_EMULATOR_PORT || "15101";
const authPort = process.env.FIREBASE_AUTH_EMULATOR_HOST ? process.env.FIREBASE_AUTH_EMULATOR_HOST.split(":").pop() : "19199";
process.env.FIREBASE_AUTH_EMULATOR_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST || `127.0.0.1:${authPort}`;
const app = getApps().length ? getApps()[0] : initializeApp({ projectId });
const auth = getAuth(app);
const firestore = getFirestore(app);
const db = firestore;

async function createUser(email, adminClaim = false) {
  const user = await auth.createUser({ email, password: "TestPass123!" });
  if (adminClaim) await auth.setCustomUserClaims(user.uid, { admin: true });
  await db.collection("users").doc(user.uid).set({ uid: user.uid, email, role: adminClaim ? "admin" : "user" });
  return user;
}

async function signIn(email) {
  const response = await fetch(`http://127.0.0.1:${authPort}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "TestPass123!", returnSecureToken: true })
  });
  const body = await response.json();
  assert.equal(response.ok, true, JSON.stringify(body));
  return body.idToken;
}

async function callFunction(name, data, token) {
  const response = await fetch(`http://127.0.0.1:${functionsPort}/${projectId}/us-central1/${name}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ data })
  });
  return response.json();
}

describe("Cloudinary signed upload authorization (emulators)", function () {
  this.timeout(30000);
  let owner;
  let other;
  let ownerToken;
  let otherToken;
  let administrator;
  let administratorToken;
  let businessId;

  beforeEach(async function () {
    owner = await createUser(`cloudinary-owner-${crypto.randomUUID()}@example.test`);
    other = await createUser(`cloudinary-other-${crypto.randomUUID()}@example.test`);
    administrator = await createUser(`cloudinary-admin-${crypto.randomUUID()}@example.test`, true);
    ownerToken = await signIn(owner.email);
    otherToken = await signIn(other.email);
    administratorToken = await signIn(administrator.email);
    businessId = `cloudinary-business-${owner.uid}`;
    await db.collection("businesses").doc(businessId).set({ ownerUID: owner.uid, businessName: "Test", category: "Test", description: "Test", businessImages: [] });
  });

  it("rejects unauthenticated, invalid type, oversized, and unauthorized ownership requests", async function () {
    assert.equal((await callFunction("createCloudinaryUploadSignature", { category: "profile", contentType: "image/png", size: 10 })).error.status, "UNAUTHENTICATED");
    assert.equal((await callFunction("createCloudinaryUploadSignature", { category: "unsupported", contentType: "image/png", size: 10 }, ownerToken)).error.status, "INVALID_ARGUMENT");
    assert.equal((await callFunction("createCloudinaryUploadSignature", { category: "profile", contentType: "text/plain", size: 10 }, ownerToken)).error.status, "INVALID_ARGUMENT");
    assert.equal((await callFunction("createCloudinaryUploadSignature", { category: "profile", contentType: "image/png", size: 11 * 1024 * 1024 }, ownerToken)).error.status, "INVALID_ARGUMENT");
    assert.equal((await callFunction("createCloudinaryUploadSignature", { category: "business-logo", businessId, contentType: "image/png", size: 10 }, otherToken)).error.status, "PERMISSION_DENIED");
  });

  it("allows an administrator to request a signature for an owned business namespace", async function () {
    if (process.env.EXPECT_CLOUDINARY_CONFIG !== "true") this.skip();
    const result = await callFunction("createCloudinaryUploadSignature", { category: "business-gallery", businessId, contentType: "image/webp", size: 1024 }, administratorToken);
    assert.ok(result.result.signature);
    assert.ok(result.result.folder.includes(owner.uid));
  });

  it("returns a signed upload payload for a valid authenticated owner when configured", async function () {
    if (process.env.EXPECT_CLOUDINARY_CONFIG !== "true") this.skip();
    const result = await callFunction("createCloudinaryUploadSignature", { category: "business-logo", businessId, contentType: "image/png", size: 1024 }, ownerToken);
    assert.ok(result.result.signature);
    assert.equal(result.result.resourceType, "image");
    assert.ok(result.result.publicId);
    assert.ok(result.result.folder.includes(owner.uid));
  });

  it("reports missing Cloudinary configuration without exposing credentials", async function () {
    if (process.env.EXPECT_CLOUDINARY_CONFIG === "true") this.skip();
    const result = await callFunction("createCloudinaryUploadSignature", { category: "profile", contentType: "image/png", size: 1024 }, ownerToken);
    assert.equal(result.error?.status || result.status, "FAILED_PRECONDITION");
    assert.ok(!JSON.stringify(result).match(/secret|api_secret/i));
  });
});
