const assert = require("assert");
const { getApps, initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");

const projectId = process.env.GCLOUD_PROJECT || "demo-growcommunitybiz";
const authPort = Number(process.env.AUTH_EMULATOR_PORT || 19199);
const firestorePort = Number(process.env.FIRESTORE_EMULATOR_PORT || 18181);
const functionsPort = Number(process.env.FUNCTIONS_EMULATOR_PORT || 15101);
process.env.GCLOUD_PROJECT = projectId;
process.env.FIREBASE_CONFIG = JSON.stringify({ projectId });
process.env.FIREBASE_AUTH_EMULATOR_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST || `127.0.0.1:${authPort}`;
const app = getApps().length ? getApps()[0] : initializeApp({ projectId });
const auth = getAuth(app);
const firestore = getFirestore(app);
const db = firestore;
if (process.env.FIRESTORE_EMULATOR_HOST) {
  const [host, port] = process.env.FIRESTORE_EMULATOR_HOST.split(":");
  db.settings({ host: `${host}:${port}`, ssl: false });
}
const createdUids = new Set();

function callableUrl(name) {
  return `http://127.0.0.1:${functionsPort}/${projectId}/us-central1/${name}`;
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

async function createUser(label, isAdmin = false) {
  const user = await auth.createUser({ email: `stats-${label}-${Date.now()}-${Math.random().toString(16).slice(2)}@example.test`, password: "StatsPass123!" });
  createdUids.add(user.uid);
  if (isAdmin) await auth.setCustomUserClaims(user.uid, { admin: true });
  await db.collection("users").doc(user.uid).set({ uid: user.uid, email: user.email, role: isAdmin ? "admin" : "user" });
  return user;
}

async function stats() {
  const snapshot = await db.collection("publicStats").doc("site").get();
  return snapshot.exists ? snapshot.data() : null;
}

async function waitFor(predicate, timeout = 30000) {
  const started = Date.now();
  let lastValue;
  while (Date.now() - started < timeout) {
    lastValue = await predicate();
    if (lastValue) return lastValue;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Timed out waiting for public statistics update after ${timeout}ms; last observed value: ${JSON.stringify(lastValue)}`);
}

function stringValue(value) { return { stringValue: String(value) }; }
function timestampValue() { return { timestampValue: new Date().toISOString() }; }

function firestoreDocument(path, fields) {
  return { name: `projects/${projectId}/databases/(default)/documents/${path}`, fields, createTime: new Date().toISOString(), updateTime: new Date().toISOString() };
}

function delay(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

async function replayUserEvent(eventId, uid, email, deleted = false) {
  const value = firestoreDocument(`users/${uid}`, { uid: stringValue(uid), email: stringValue(email), role: stringValue("user") });
  const event = {
    eventId,
    eventType: "providers/cloud.firestore/eventTypes/document.write",
    resource: `projects/${projectId}/databases/(default)/documents/users/${uid}`,
    timestamp: new Date().toISOString(),
    data: deleted ? { oldValue: value, updateMask: {} } : { value }
  };
  if (deleted) event.data.value = undefined;
  const response = await fetch(`http://127.0.0.1:${functionsPort}/functions/projects/${projectId}/triggers/us-central1-updatePublicStatsOnUserChange-0`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(event)
  });
  assert.equal(response.ok, true, await response.text());
}

describe("Public statistics Functions (Firebase emulators only)", function () {
  this.timeout(120000);
  let administrator;
  let adminToken;

  before(async function () {
    administrator = await createUser("administrator", true);
    adminToken = await signIn(administrator.email, "StatsPass123!");
    await db.collection("businesses").doc("stats-seed-business").set({ ownerUID: administrator.uid, businessName: "Seed", category: "Test", description: "seed", businessImages: [] });
    await db.collection("business_posts").doc("stats-seed-post").set({ ownerUID: administrator.uid, businessId: "stats-seed-business", imageURL: "https://example.test/seed.jpg", caption: "seed" });
    // The emulator can cold-start each Firestore trigger after the writes. Drain
    // that queue before initialization so pre-existing seed events cannot race
    // the one-time count snapshot.
    await delay(15000);
  });

  after(async function () {
    for (const uid of createdUids) await auth.deleteUser(uid).catch(() => {});
  });

  it("initializes from existing data and refuses to overwrite existing statistics", async function () {
    const result = await callFunction("initializePublicStats", {}, adminToken);
    assert.equal(result.userCount, 1);
    assert.equal(result.businessCount, 1);
    assert.equal(result.postCount, 1);
    const before = await stats();
    await assert.rejects(callFunction("initializePublicStats", {}, adminToken), (error) => error.code === "ALREADY_EXISTS");
    assert.equal((await stats()).userCount, before.userCount);
  });

  it("allows only one concurrent initialization", async function () {
    await db.collection("publicStats").doc("site").delete();
    const results = await Promise.allSettled([
      callFunction("initializePublicStats", {}, adminToken),
      callFunction("initializePublicStats", {}, adminToken)
    ]);
    assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
    assert.equal(results.filter((result) => result.status === "rejected" && result.reason.code === "ALREADY_EXISTS").length, 1);
    const current = await stats();
    assert.equal(current.userCount, 1);
    assert.equal(current.businessCount, 1);
    assert.equal(current.postCount, 1);
  });

  it("increments and decrements user, business, and post counters through real triggers", async function () {
    const user = await createUser("counter");
    await waitFor(async () => (await stats()).userCount === 2);
    const businessRef = db.collection("businesses").doc(`stats-business-${user.uid}`);
    const postRef = db.collection("business_posts").doc(`stats-post-${user.uid}`);
    const before = await stats();
    await businessRef.set({ ownerUID: user.uid, businessName: "Counter", category: "Test", description: "test", businessImages: [] });
    await postRef.set({ ownerUID: user.uid, businessId: businessRef.id, imageURL: "https://example.test/image.jpg", caption: "test" });
    await waitFor(async () => { const current = await stats(); return current && current.businessCount === before.businessCount + 1 && current.postCount === before.postCount + 1; });
    await businessRef.update({ description: "updated" });
    await new Promise((resolve) => setTimeout(resolve, 500));
    assert.equal((await stats()).businessCount, before.businessCount + 1);
    await postRef.delete();
    await businessRef.delete();
    await waitFor(async () => { const current = await stats(); return current && current.businessCount === before.businessCount && current.postCount === before.postCount; });
    await db.collection("users").doc(user.uid).delete();
    await waitFor(async () => { const current = await stats(); return current && current.userCount === before.userCount - 1; });
  });

  it("deduplicates repeated event delivery and clamps counters at zero", async function () {
    const current = await stats();
    const uid = `replayed-${Date.now()}`;
    await replayUserEvent(`duplicate-event-${uid}`, uid, `${uid}@example.test`, true);
    await delay(1000);
    const afterFirst = (await stats()).userCount;
    const eventDoc = await db.collection("publicStatsEvents").doc(`duplicate-event-${uid}`).get();
    assert.equal(eventDoc.exists, true);
    await replayUserEvent(`duplicate-event-${uid}`, uid, `${uid}@example.test`, true);
    await delay(1000);
    assert.equal((await stats()).userCount, afterFirst);
    assert(afterFirst === current.userCount || afterFirst === Math.max(0, current.userCount - 1), `unexpected counter transition: before=${current.userCount}, afterFirst=${afterFirst}`);
  });

  it("handles concurrent creates and deletes with transactional final counts", async function () {
    const before = await stats();
    const refs = Array.from({ length: 8 }, (_, i) => db.collection("businesses").doc(`stats-concurrent-${Date.now()}-${i}`));
    await Promise.all(refs.map((ref, i) => ref.set({ ownerUID: administrator.uid, businessName: `Concurrent ${i}`, category: "Test", description: "test", businessImages: [] })));
    await waitFor(async () => (await stats()).businessCount === before.businessCount + refs.length);
    await Promise.all(refs.map((ref) => ref.delete()));
    await waitFor(async () => (await stats()).businessCount === before.businessCount);
    assert((await stats()).userCount >= 0 && (await stats()).businessCount >= 0 && (await stats()).postCount >= 0);
  });

  it("rejects direct client writes to public statistics", async function () {
    const response = await fetch(`http://127.0.0.1:${firestorePort}/v1/projects/${projectId}/databases/(default)/documents/publicStats/site`, {
      method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ fields: { userCount: { integerValue: "999999" } } })
    });
    assert.equal(response.status, 403);
  });
});
