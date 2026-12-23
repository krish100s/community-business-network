// Makes one account an admin on the local emulators: node scripts/make-admin.mjs you@example.com
// Creates the account with the password "sample-pass" if it is not there yet. Never touches a real project.
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";

const email = String(process.argv[2] || "").trim().toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Give an email address.");
process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:18181";
process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:19199";
initializeApp({ projectId: "demo-growcommunitybiz" });
const auth = getAuth();
const user = await auth.getUserByEmail(email).catch(() => auth.createUser({ email, password: "sample-pass" }));
await auth.setCustomUserClaims(user.uid, { admin: true });
const record = getFirestore().doc(`users/${user.uid}`);
const saved = (await record.get()).data();
await record.set({ uid: user.uid, email, role: "admin", ...(!saved && { fullname: email.split("@")[0], createdAt: Timestamp.now() }) }, { merge: true });
console.log(`${email} is an admin on the local site.`);
