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

async function createUser(label, isAdmin) {
  const record = await auth.createUser({
    email: `admin-lock-${label}-${Date.now()}-${Math.random().toString(16).slice(2)}@example.test`,
    password: "AdminLockPass123!"
  });
  createdUids.add(record.uid);
  if (isAdmin) await auth.setCustomUserClaims(record.uid, { admin: true });
  await db.collection("users").doc(record.uid).set({ uid: record.uid, email: record.email, role: isAdmin ? "admin" : "user" });
  return record;
}

describe("Administrator role serialization (Firebase emulators only)", function () {
  this.timeout(60000);
  let adminA;
  let adminB;
  let adminToken;

  before(async function () {
    adminA = await createUser("a", true);
    adminB = await createUser("b", true);
    await new Promise((resolve) => setTimeout(resolve, 250));
    adminToken = await signIn(adminA.email, "AdminLockPass123!");
  });

  after(async function () {
    for (const uid of createdUids) await auth.deleteUser(uid).catch(() => {});
    await db.collection("systemLocks").doc("administrator-role-operation").delete().catch(() => {});
  });

  it("serializes concurrent removals and preserves one final administrator", async function () {
    const results = await Promise.allSettled([
      callFunction("setUserAdminRole", { uid: adminA.uid, enabled: false }, adminToken),
      callFunction("setUserAdminRole", { uid: adminB.uid, enabled: false }, adminToken)
    ]);
    assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
    assert.equal(results.filter((result) => result.status === "rejected" && result.reason.code === "FAILED_PRECONDITION").length, 1);
    const remaining = (await auth.listUsers()).users.filter((user) => user.customClaims && user.customClaims.admin === true);
    assert.equal(remaining.length, 1);
  });
});
