// Shared form behaviour for account pages.
import { esc, safeUrl } from "./view.mjs";
import { t, locale } from "./i18n.mjs";

export const $ = (selector, root = document) => root.querySelector(selector);
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function fieldError(id, message = "") {
  const input = document.getElementById(id);
  const note = document.getElementById(`${id}-note`);
  if (message) input.setAttribute("aria-invalid", "true"); else input.removeAttribute("aria-invalid");
  note.classList.toggle("is-error", Boolean(message));
  note.textContent = message || note.dataset.hint || "";
}
export function formError(form, message = "") {
  const box = $(".form-error", form);
  box.textContent = message;
  box.hidden = !message;
  if (message) box.scrollIntoView({ block: "center" });
}
/** rules: { id: (value) => message | "" }. Focuses the first problem. */
export function validate(rules) {
  let first;
  for (const [id, check] of Object.entries(rules)) {
    const input = document.getElementById(id);
    const message = check(input.value.trim());
    fieldError(id, message);
    if (message) first ||= input;
  }
  first?.focus();
  return !first;
}
export function clearErrorsOnInput(form) {
  form.addEventListener("input", (e) => { if (e.target.getAttribute("aria-invalid")) fieldError(e.target.id); });
}
export async function whileBusy(button, label, work) {
  const content = [...button.childNodes];
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  button.textContent = label;
  try { return await work(); } finally {
    button.disabled = false;
    button.removeAttribute("aria-busy");
    button.replaceChildren(...content);
  }
}

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
/** Same limits the upload function enforces. Returns "" when the file is fine. */
export const imageProblem = (file) => (!TYPES.includes(file.type) ? t("{file} isn’t a JPEG, PNG, WebP or GIF.", { file: file.name }) : file.size > 10 * 1024 * 1024 ? t("{file} is larger than 10 MB.", { file: file.name }) : "");

/** Files dropped on the box behave like files picked with the dialog. */
export function dropZone(input, onFiles) {
  const box = input.closest(".drop");
  input.addEventListener("change", () => { const files = [...input.files]; input.value = ""; if (files.length) onFiles(files); });
  box.addEventListener("dragover", (e) => { e.preventDefault(); box.classList.add("over"); });
  box.addEventListener("dragleave", () => box.classList.remove("over"));
  box.addEventListener("drop", (e) => { e.preventDefault(); box.classList.remove("over"); if (e.dataTransfer.files.length) onFiles([...e.dataTransfer.files]); });
}

let dirty = false;
export const setDirty = (value) => { dirty = value; };
addEventListener("beforeunload", (e) => { if (dirty) e.preventDefault(); });

export function avatar(name, photo) {
  const src = photo?.startsWith?.("blob:") ? photo : safeUrl(photo);
  if (src) return `<img src="${esc(src)}" alt="">`;
  const words = String(name || "").trim().split(/\s+/).filter(Boolean);
  const letters = (words.length > 1 ? [words[0], words.at(-1)] : words).map((w) => [...w][0]).join("").toUpperCase();
  return `<span aria-hidden="true">${esc(letters || "?")}</span>`;
}
export const failure = (root, text) => {
  $(".loading", root)?.remove();
  root.insertAdjacentHTML("beforeend", `<div class="app-empty" role="alert"><h2>${t("This didn’t load")}</h2><p>${esc(text)}</p><a class="btn" href="">${t("Try again")}</a></div>`);
};
export const formatStamp = (stamp) => (stamp?.seconds ? new Intl.DateTimeFormat(locale(), { day: "numeric", month: "short", year: "numeric" }).format(stamp.seconds * 1000) : "");
