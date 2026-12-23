// Firebase entry point for account pages. Public pages never load this.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, connectAuthEmulator, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { rememberSession } from "./ui.mjs";
import { at } from "./i18n.mjs";

const { emulators, ...config } = window.FIREBASE_CONFIG;
export const app = initializeApp(config);
export const auth = getAuth(app);
auth.languageCode = at() ? "gu" : "en"; // the language of the password emails
export { emulators, signOut };
if (emulators) connectAuthEmulator(auth, `http://127.0.0.1:${emulators.auth}`, { disableWarnings: true });

/** Only same-site paths: "//host" and "/\host" would leave the site. */
export const nextPath = (fallback = `${at()}/profile`) => {
  const next = new URLSearchParams(location.search).get("next") || "";
  return /^\/(?![/\\])/.test(next) ? next : fallback;
};

export async function startSession(user, refresh = false) {
  const admin = (await user.getIdTokenResult(refresh)).claims.admin === true;
  rememberSession({ admin });
  return { user, admin };
}

/** Resolves with { user, admin }, or sends the visitor to sign in and never resolves. */
export async function requireUser({ refresh = false } = {}) {
  await auth.authStateReady();
  if (auth.currentUser) return startSession(auth.currentUser, refresh);
  rememberSession(null);
  location.replace(`${at()}/login?next=${encodeURIComponent(location.pathname + location.search)}`);
  return new Promise(() => {});
}
