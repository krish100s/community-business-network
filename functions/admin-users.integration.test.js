const assert = require("assert");
const { getApps, initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");

const projectId = process.env.GCLOUD_PROJECT || "demo-growcommunitybiz";
const authPort = Number(process.env.AUTH_EMULATOR_PORT || 19199);
const functionsPort = Number(process.env.FUNCTIONS_EMULATOR_PORT || 15101);
const app = getApps().length ? getApps()[0] : initializeApp({ projectId });
const auth = getAuth(app);
const firestore = getFirestore(app);
const db = firestore;
const createdUids = [];

function url(name) {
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

async function callListAdminUsers(idToken) {
  const headers = { "content-type": "application/json" };
  if (idToken) headers.authorization = `Bearer ${idToken}`;
  const response = await fetch(url("listAdminUsers"), {
    method: "POST",
    headers,
    body: JSON.stringify({ data: {} })
  });
  const body = await response.json();
  return { response, body };
}

async function createUser(label, adminClaim) {
  const record = await auth.createUser({
    email: `admin-users-${label}-${Date.now()}-${Math.random().toString(16).slice(2)}@example.test`,
    password: "AdminUsersPass123!"
  });
  createdUids.push(record.uid);
  if (adminClaim) await auth.setCustomUserClaims(record.uid, { admin: true });
  await db.collection("users").doc(record.uid).set({
    uid: record.uid,
    email: record.email,
    fullname: "Test User",
    businessname: "Test Business",
    phone: "+15555550123",
    address: "Private address",
    password: "must never be returned",
    role: adminClaim ? "admin" : "user"
  });
  return record;
}

describe("listAdminUsers callable (Firebase emulators only)", function () {
  this.timeout(60000);
  let normalUser;
  let administrator;
  let normalToken;
  let adminToken;

  before(async function () {
    normalUser = await createUser("normal", false);
    administrator = await createUser("admin", true);
    normalToken = await signIn(normalUser.email, "AdminUsersPass123!");
    adminToken = await signIn(administrator.email, "AdminUsersPass123!");
  });

  after(async function () {
    for (const uid of createdUids) {
      await auth.deleteUser(uid).catch(() => {});
      await db.collection("users").doc(uid).delete().catch(() => {});
    }
  });

  it("rejects unauthenticated and non-admin callers", async function () {
    const unauthenticated = await callListAdminUsers();
    assert.equal(unauthenticated.body.error.status, "PERMISSION_DENIED");
    const normal = await callListAdminUsers(normalToken);
    assert.equal(normal.body.error.status, "PERMISSION_DENIED");
  });

  it("returns only the permitted administrator user summary fields", async function () {
    const result = await callListAdminUsers(adminToken);
    assert.equal(result.response.ok, true, JSON.stringify(result.body));
    assert.ok(Array.isArray(result.body.result.users));
    const returned = result.body.result.users.find((user) => user.id === normalUser.uid);
    assert.deepEqual(Object.keys(returned).sort(), ["businessname", "email", "fullname", "id", "role"]);
    assert.equal(returned.email, normalUser.email);
    assert.equal(returned.role, "user");
    assert.equal("phone" in returned, false);
    assert.equal("address" in returned, false);
    assert.equal("password" in returned, false);
  });
});
