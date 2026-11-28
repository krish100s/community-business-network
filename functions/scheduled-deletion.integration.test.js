const assert = require("assert");
const { getApps, initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, Timestamp } = require("firebase-admin/firestore");

const projectId = process.env.GCLOUD_PROJECT || "demo-growcommunitybiz";
const pubsubPort = Number(process.env.PUBSUB_EMULATOR_PORT || 18501);
const app = getApps().length ? getApps()[0] : initializeApp({ projectId });
const firestore = getFirestore(app);
const db = firestore;
const auth = getAuth(app);
const createdUids = new Set();
const createdJobs = new Set();

function delay(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

async function createTarget(label) {
  const user = await auth.createUser({
    email: `scheduled-${label}-${Date.now()}-${Math.random().toString(16).slice(2)}@example.test`,
    password: "ScheduledPass123!"
  });
  createdUids.add(user.uid);
  await db.collection("users").doc(user.uid).set({ uid: user.uid, email: user.email, role: "user" });
  return user;
}

async function publishScheduleEvent() {
  const topic = "firebase-schedule-processPendingAccountDeletions";
  const response = await fetch(`http://127.0.0.1:${pubsubPort}/v1/projects/${projectId}/topics/${topic}:publish`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ messages: [{ data: Buffer.from(JSON.stringify({ scheduled: true })).toString("base64") }] })
  });
  const body = await response.text();
  assert.equal(response.ok, true, body);
}

async function waitForJob(jobId, predicate, timeout = 30000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const snapshot = await db.collection("accountDeletionJobs").doc(jobId).get();
    if (snapshot.exists && predicate(snapshot.data())) return snapshot.data();
    await delay(250);
  }
  const final = await db.collection("accountDeletionJobs").doc(jobId).get();
  throw new Error(`Timed out waiting for job ${jobId}: ${JSON.stringify(final.data() || null)}`);
}

async function createJob(targetUID, stage) {
  const ref = db.collection("accountDeletionJobs").doc();
  createdJobs.add(ref.id);
  await ref.set({ targetUID, status: "pending", stage, cursor: null, retryCount: 0 });
  return ref;
}

describe("Scheduled account deletion worker (demo emulators only)", function () {
  this.timeout(90000);

  after(async function () {
    for (const jobId of createdJobs) await db.collection("accountDeletionJobs").doc(jobId).delete().catch(() => {});
    for (const uid of createdUids) await auth.deleteUser(uid).catch(() => {});
  });

  it("discovers and completes a pending job from a real Pub/Sub event", async function () {
    const target = await createTarget("complete");
    const job = await createJob(target.uid, "auth");
    await Promise.all([publishScheduleEvent(), publishScheduleEvent()]);
    const completed = await waitForJob(job.id, (data) => data.status === "complete");
    assert.equal(completed.stage, "complete");
    await assert.rejects(auth.getUser(target.uid));
  });

  it("records a worker failure and recovers on a later scheduled event", async function () {
    const target = await createTarget("retry");
    const job = await createJob(target.uid, "invalid-test-stage");
    await publishScheduleEvent();
    const failed = await waitForJob(job.id, (data) => data.status === "pending" && Number(data.retryCount) === 1);
    assert(failed.lastError);
    await db.collection("accountDeletionJobs").doc(job.id).update({
      stage: "auth",
      nextRetryAt: Timestamp.fromMillis(Date.now() - 1)
    });
    await publishScheduleEvent();
    const completed = await waitForJob(job.id, (data) => data.status === "complete");
    assert.equal(completed.stage, "complete");
    await assert.rejects(auth.getUser(target.uid));
  });
});
