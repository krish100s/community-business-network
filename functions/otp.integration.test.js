const assert = require("assert");
const net = require("net");
const crypto = require("crypto");
const { getApps, initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, FieldValue, Timestamp } = require("firebase-admin/firestore");

const projectId = process.env.GCLOUD_PROJECT || "demo-growcommunitybiz";
const functionsPort = Number(process.env.FUNCTIONS_EMULATOR_PORT || 15101);
const app = getApps().length ? getApps()[0] : initializeApp({ projectId });
const auth = getAuth(app);
const firestore = getFirestore(app);
const email = `otp-test-${Date.now()}@example.test`;
const password = "InitialPass123!";
let user;
let smtpServer;
let smtpMessages = [];

function callableUrl(name) {
  return `http://127.0.0.1:${functionsPort}/${projectId}/us-central1/${name}`;
}

async function callFunction(name, data) {
  const response = await fetch(callableUrl(name), {
    method: "POST",
    headers: { "content-type": "application/json" },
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

function startSmtpSink() {
  smtpServer = net.createServer((socket) => {
    let message = "";
    socket.setEncoding("utf8");
    socket.write("220 local-test-smtp\r\n");
    socket.on("data", (chunk) => {
      message += chunk;
      const lines = message.split(/\r?\n/);
      const command = lines[lines.length - 2] || "";
      if (/^DATA/i.test(command)) {
        socket.write("354 End data with <CR><LF>.<CR><LF>\r\n");
      } else if (message.includes("\r\n.\r\n")) {
        smtpMessages.push(message);
        socket.write("250 queued\r\n");
      } else if (/^(EHLO|HELO)/im.test(command)) {
        socket.write("250-localhost\r\n250 OK\r\n");
      } else if (/^(MAIL FROM|RCPT TO)/i.test(command)) {
        socket.write("250 OK\r\n");
      } else if (/^QUIT/i.test(command)) {
        socket.end("221 bye\r\n");
      }
    });
  });
  return new Promise((resolve, reject) => {
    smtpServer.once("error", reject);
    smtpServer.listen(2525, "127.0.0.1", resolve);
  });
}

async function waitForMessage() {
  for (let i = 0; i < 50; i += 1) {
    const message = smtpMessages.at(-1);
    if (message) return message;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error("Timed out waiting for local SMTP message");
}

function otpFromMessage(message) {
  const match = message.match(/\n(\d{6})\r?\n/);
  assert(match, "SMTP message did not contain a six-digit OTP");
  return match[1];
}

async function otpDoc(sessionId) {
  return (await firestore.collection("passwordResetOtps").doc(sessionId).get()).data();
}

describe("OTP callable Functions (Firebase emulators only)", function () {
  this.timeout(30000);

  before(async function () {
    await startSmtpSink();
    user = await auth.createUser({ email, password, emailVerified: true });
    await firestore.collection("users").doc(user.uid).set({
      uid: user.uid, email, fullname: "OTP Test User", createdAt: FieldValue.serverTimestamp()
    });
  });

  after(async function () {
    if (user) await auth.deleteUser(user.uid);
    await firestore.collection("users").doc(user.uid).delete().catch(() => {});
    await firestore.collection("passwordResetOtps").where("email", "==", email).get().then(async (snap) => {
      const batch = firestore.batch();
      snap.docs.forEach((doc) => batch.delete(doc.ref));
      await batch.commit();
    });
    const rateKey = crypto.createHash("sha256").update(email).digest("hex");
    await firestore.collection("passwordResetRateLimits").doc(rateKey).delete().catch(() => {});
    await new Promise((resolve) => smtpServer.close(resolve));
  });

  it("generates an OTP, sends it only to the local SMTP sink, and stores only a hash", async function () {
    const result = await callFunction("sendEmailResetOtp", { email });
    const doc = await otpDoc(result.sessionId);
    const message = await waitForMessage();
    const otp = otpFromMessage(message);
    assert.equal(doc.email, email);
    assert.equal(doc.otpHash, crypto.createHash("sha256").update(otp).digest("hex"));
    assert.equal("otp" in doc, false);
    assert.equal(doc.used, false);
    assert.equal(doc.attempts, 0);
    this.test.sessionId = result.sessionId;
    this.test.otp = otp;
  });

  it("rejects incorrect OTPs, locks after five failures, and prevents replay", async function () {
    const sessionId = this.test.parent.tests[0].sessionId;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await assert.rejects(callFunction("verifyEmailResetOtp", { email, sessionId, otp: "000000" }));
    }
    await assert.rejects(callFunction("verifyEmailResetOtp", { email, sessionId, otp: this.test.parent.tests[0].otp }));
  });

  it("enforces resend cooldown", async function () {
    await assert.rejects(callFunction("sendEmailResetOtp", { email }), (error) => error.code === "RESOURCE_EXHAUSTED");
  });

  it("rejects expired and invalid reset sessions", async function () {
    const ref = firestore.collection("passwordResetOtps").doc("expired-session");
    await ref.set({ email, otpHash: "x", expiresAt: Timestamp.fromMillis(Date.now() - 1), used: false, verified: false, attempts: 0, maxAttempts: 5 });
    await assert.rejects(callFunction("verifyEmailResetOtp", { email, sessionId: ref.id, otp: "123456" }), (error) => error.code === "DEADLINE_EXCEEDED");
    await assert.rejects(callFunction("resetPasswordWithEmailOtp", { email, sessionId: "missing-session", newPassword: "NewPass123!" }), (error) => error.code === "PERMISSION_DENIED");
  });

  it("verifies once, resets the emulator account, and rejects session replay", async function () {
    const rateKey = crypto.createHash("sha256").update(email).digest("hex");
    await firestore.collection("passwordResetRateLimits").doc(rateKey).set({ lastSentAt: Timestamp.fromMillis(Date.now() - 61000) });
    smtpMessages = [];
    const result = await callFunction("sendEmailResetOtp", { email });
    const otp = otpFromMessage(await waitForMessage());
    await callFunction("verifyEmailResetOtp", { email, sessionId: result.sessionId, otp });
    await callFunction("resetPasswordWithEmailOtp", { email, sessionId: result.sessionId, newPassword: "NewPass123!" });
    await assert.rejects(callFunction("resetPasswordWithEmailOtp", { email, sessionId: result.sessionId, newPassword: "AnotherPass123!" }));
  });
});
