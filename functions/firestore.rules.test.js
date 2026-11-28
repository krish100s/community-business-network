/* Requires @firebase/rules-unit-testing, firebase, and mocha in a test-only environment. */
const fs = require("fs");
const { initializeTestEnvironment, assertSucceeds, assertFails } = require("@firebase/rules-unit-testing");
const { doc, setDoc, updateDoc, deleteDoc, getDoc, getDocs, collection } = require("firebase/firestore");

describe("GrowCommunityBiz Firestore rules", function () {
  let env;
  before(async function () {
    const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8081").split(":");
    env = await initializeTestEnvironment({
      projectId: process.env.GCLOUD_PROJECT || "demo-growcommunitybiz",
      firestore: { rules: fs.readFileSync("firestore.rules", "utf8"), host, port: Number(port) }
    });
    await env.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      await setDoc(doc(db, "users/userA"), { uid: "userA", email: "a@example.com", role: "user" });
      await setDoc(doc(db, "users/userB"), { uid: "userB", email: "b@example.com", role: "user" });
      await setDoc(doc(db, "businesses/businessA"), { ownerUID: "userA", businessName: "A", category: "Retail", description: "A", businessImages: [], createdAt: new Date() });
      await setDoc(doc(db, "businesses/businessB"), { ownerUID: "userB", businessName: "B", category: "Retail", description: "B", businessImages: [], createdAt: new Date() });
      await setDoc(doc(db, "business_posts/postA"), { businessId: "businessA", ownerUID: "userA", imageURL: "https://example.com/a.jpg", caption: "A", createdAt: new Date() });
    });
  });
  after(async function () { await env.cleanup(); });

  it("allows public listings but protects users and OTPs", async function () {
    const db = env.unauthenticatedContext().firestore();
    await assertSucceeds(getDoc(doc(db, "businesses/businessA")));
    await assertSucceeds(getDocs(collection(db, "business_posts")));
    await assertFails(getDoc(doc(db, "users/userA")));
    await assertFails(getDoc(doc(db, "passwordResetOtps/session")));
    await assertFails(setDoc(doc(db, "publicStats/site"), { userCount: 999 }));
  });

  it("restricts normal users to their own profile and business", async function () {
    const db = env.authenticatedContext("userA", { email: "a@example.com" }).firestore();
    await assertSucceeds(updateDoc(doc(db, "businesses/businessA"), { description: "updated" }));
    await assertFails(updateDoc(doc(db, "businesses/businessA"), { ownerUID: "userB" }));
    await assertFails(deleteDoc(doc(db, "businesses/businessB")));
    await assertFails(updateDoc(doc(db, "users/userA"), { role: "admin" }));
    await assertFails(setDoc(doc(db, "publicStats/site"), { userCount: 999 }));
  });

  it("allows custom-claim administrators to manage all Firestore data", async function () {
    const db = env.authenticatedContext("adminUser", { admin: true }).firestore();
    await assertSucceeds(getDocs(collection(db, "users")));
    await assertSucceeds(updateDoc(doc(db, "businesses/businessB"), { description: "moderated" }));
    await assertSucceeds(deleteDoc(doc(db, "business_posts/postA")));
    await assertFails(setDoc(doc(db, "publicStats/site"), { userCount: 2 }));
  });

  it("validates administrator business and post writes", async function () {
    const db = env.authenticatedContext("adminUser", { admin: true }).firestore();
    await assertSucceeds(setDoc(doc(db, "businesses/adminBusiness"), {
      ownerUID: "userB", businessName: "Managed", category: "Retail", description: "Valid",
      businessImages: [], createdAt: new Date()
    }));
    await assertFails(updateDoc(doc(db, "businesses/adminBusiness"), { ownerUID: "userA" }));
    await assertFails(updateDoc(doc(db, "businesses/adminBusiness"), { unexpectedPrivateField: "nope" }));
    await assertSucceeds(setDoc(doc(db, "business_posts/adminPost"), {
      businessId: "businessB", ownerUID: "userB", imageURL: "https://example.com/post.jpg",
      caption: "Moderated", createdAt: new Date()
    }));
    await assertFails(updateDoc(doc(db, "business_posts/adminPost"), { ownerUID: "userA" }));
    await assertFails(updateDoc(doc(db, "business_posts/adminPost"), { unexpectedPrivateField: "nope" }));
  });
});
