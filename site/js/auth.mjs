import { signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { auth, nextPath, startSession } from "./firebase.mjs";
import { $, EMAIL, validate, formError, clearErrorsOnInput, whileBusy } from "./forms.mjs";
import { t, at } from "./i18n.mjs";

const MESSAGES = {
  "auth/invalid-email": t("That email address doesn’t look right."),
  "auth/user-not-found": t("The email or password is incorrect."),
  "auth/wrong-password": t("The email or password is incorrect."),
  "auth/invalid-credential": t("The email or password is incorrect."),
  "auth/user-disabled": t("This account has been disabled. Email krishs0105@gmail.com if you think that’s a mistake."),
  "auth/too-many-requests": t("Too many attempts. Wait a few minutes, then try again."),
  "auth/email-already-in-use": t("An account with this email already exists. Sign in instead."),
  "auth/weak-password": t("Use at least 6 characters."),
  "auth/network-request-failed": t("No connection. Check your internet and try again.")
};
const form = $("form[data-auth]");
const mode = form.dataset.auth;
const button = $("[type=submit]", form);
const val = (id) => $(`#${id}`, form).value;
const email = (v) => (!v ? t("Enter your email address.") : EMAIL.test(v) ? "" : t("Enter a full address, like name@example.com."));

for (const link of document.querySelectorAll("[data-keep-next]")) if (location.search) link.search = location.search;
for (const reveal of form.querySelectorAll("[data-reveal]")) reveal.addEventListener("click", () => {
  const input = document.getElementById(reveal.dataset.reveal);
  const show = input.type === "password";
  input.type = show ? "text" : "password";
  reveal.textContent = show ? t("Hide") : t("Show");
  reveal.setAttribute("aria-pressed", show);
});
clearErrorsOnInput(form);

const enter = async (user) => { await startSession(user); location.replace(nextPath()); };
const actions = {
  login: { rules: { email, password: (v) => (v ? "" : t("Enter your password.")) }, busy: t("Signing in…"),
    run: async () => enter((await signInWithEmailAndPassword(auth, val("email").trim(), val("password"))).user) },
  signup: { rules: { fullname: (v) => (v ? "" : t("Enter your name.")), email, password: (v) => (v.length < 6 ? t("Use at least 6 characters.") : "") }, busy: t("Creating your account…"),
    run: async () => {
      const { user } = await createUserWithEmailAndPassword(auth, val("email").trim(), val("password"));
      const { ref, setDoc, serverTimestamp } = await import("./store.mjs");
      // The rules compare this address with the sign-in token, which Firebase lower-cases. The account page recreates the record if this write fails.
      await setDoc(ref("users", user.uid), { fullname: val("fullname").trim(), email: user.email, uid: user.uid, createdAt: serverTimestamp() }).catch(() => {});
      await enter(user);
    } },
  forgot: { rules: { email }, busy: t("Sending…"),
    run: async () => {
      const address = val("email").trim();
      const send = (settings) => sendPasswordResetEmail(auth, address, settings);
      try {
        await send({ url: `${location.origin}${at()}/reset-password` }).catch((error) => {
          if (/continue-uri/.test(error.code)) return send();
          throw error;
        });
      } catch (error) { if (error.code !== "auth/user-not-found") throw error; }
      const done = $(".auth-done");
      $("[data-email]", done).textContent = address;
      form.hidden = true;
      done.hidden = false;
      done.focus();
    } }
};

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  formError(form);
  const { rules, busy, run } = actions[mode];
  if (!validate(rules)) return;
  try { await whileBusy(button, busy, run); } catch (error) {
    console.error(error.code || error);
    formError(form, MESSAGES[error.code] || t("That didn’t go through. Try again in a moment."));
  }
});

if (mode !== "forgot") { await auth.authStateReady(); if (auth.currentUser && !button.disabled) enter(auth.currentUser); }
