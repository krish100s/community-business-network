// Firestore, callable functions and image uploads. The Lite SDK is enough: every read here is one-shot.
import { getFirestore, connectFirestoreEmulator, collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, query, where, serverTimestamp, deleteField } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-lite.js";
import { app, emulators } from "./firebase.mjs";

const db = getFirestore(app);
if (emulators) connectFirestoreEmulator(db, "127.0.0.1", emulators.firestore);
export { updateDoc, setDoc, serverTimestamp, deleteField };

export const ref = (name, id) => (id ? doc(db, name, id) : doc(collection(db, name)));
export async function read(name, id) {
  const snapshot = await getDoc(ref(name, id));
  return snapshot.exists() ? { ...snapshot.data(), id: snapshot.id } : null;
}
export async function list(name, field, value) {
  const source = collection(db, name);
  const snapshot = await getDocs(field ? query(source, where(field, "==", value)) : source);
  return snapshot.docs.map((d) => ({ ...d.data(), id: d.id })).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
}
export const remove = (name, id) => deleteDoc(ref(name, id));
/** Posts go first: once the listing is gone nobody could manage them. */
export async function removeBusiness(id) {
  await Promise.all((await list("business_posts", "businessId", id)).map((post) => remove("business_posts", post.id)));
  await remove("businesses", id);
}

export async function call(name, data = {}) {
  const { getFunctions, connectFunctionsEmulator, httpsCallable } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-functions.js");
  const functions = getFunctions(app);
  if (emulators) connectFunctionsEmulator(functions, "127.0.0.1", emulators.functions);
  return (await httpsCallable(functions, name)(data)).data;
}

/** Signed upload straight to Cloudinary. The function checks who owns `businessId`. */
export async function uploadImage(file, category, businessId = "") {
  const signed = await call("createCloudinaryUploadSignature", { category, businessId, contentType: file.type, size: file.size });
  const body = new FormData();
  body.append("file", file);
  body.append("api_key", signed.apiKey);
  body.append("folder", signed.folder);
  body.append("public_id", signed.publicId);
  body.append("timestamp", String(signed.timestamp));
  body.append("signature", signed.signature);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(signed.cloudName)}/${signed.resourceType}/upload`, { method: "POST", body });
  const result = await response.json().catch(() => ({}));
  // Cloudinary returns the id with its folder in front.
  if (!response.ok || !result.secure_url || !String(result.public_id).endsWith(signed.publicId)) throw new Error("Image upload failed.");
  return { url: result.secure_url, asset: { publicId: result.public_id, resourceType: result.resource_type || signed.resourceType } };
}
