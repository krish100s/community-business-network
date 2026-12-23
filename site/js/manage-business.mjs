import { requireUser } from "./firebase.mjs";
import { read, ref, setDoc, updateDoc, serverTimestamp, deleteField, uploadImage } from "./store.mjs";
import { CATEGORIES, esc, icon, digits, safeUrl, building, businessPath, clip, titleCase, trade } from "./view.mjs";
import { $, EMAIL, failure, validate, fieldError, formError, clearErrorsOnInput, whileBusy, imageProblem, dropZone, setDirty } from "./forms.mjs";
import { toast, flash } from "./ui.mjs";
import { t, at } from "./i18n.mjs";

const root = $("[data-page]");
const form = $("form", root);
const FIELDS = ["businessName", "category", "location", "description", "phone", "email", "whatsapp", "instagram", "linkedin"];
const MAX_PHOTOS = 6;
const { user, admin } = await requireUser();

let existing = null;
const id = new URLSearchParams(location.search).get("id");
// The id is chosen up front so the drawn shopfront in the preview is the one the listing keeps.
const target = ref("businesses", id || undefined);
let photos = []; // { url, asset? , file? } — a file has not been uploaded yet
let logo = null;
let step = 0;
let justPublished = false; // live, but some photos still have to be sent again
const steps = [...form.querySelectorAll("[data-step]")];
const submit = $("[type=submit]", form);
const next = $("[data-next]", form);
const back = $("[data-back]", form);

const optional = (check, message) => (v) => (!v || check(v) ? "" : message);
const phoneOk = (v) => digits(v).length >= 7 && digits(v).length <= 15;
const RULES = [
  { businessName: (v) => (v ? "" : t("Enter your business name.")), category: (v) => (v ? "" : t("Choose a category.")) },
  {},
  { phone: optional(phoneOk, t("Enter a full phone number.")), email: optional((v) => EMAIL.test(v), t("Enter a full address, like name@example.com.")),
    whatsapp: optional((v) => digits(v).length >= 10 && digits(v).length <= 15, t("Include the country code, for example 919876543210.")),
    instagram: optional((v) => safeUrl(v, "https://www.instagram.com/"), t("Paste a profile link, or enter an @name.")), linkedin: optional((v) => safeUrl(v, "https://www.linkedin.com/in/"), t("Paste the full profile link.")) },
  {}, {}
];
const value = (name) => form.elements[name].value.trim();

function drawPhotos() {
  $("[data-gallery]").innerHTML = photos.map((p, i) => `<li><img src="${esc(p.url)}" alt="${t("Photo {n}", { n: i + 1 })}">${i ? `<button type="button" data-first="${i}">${t("Make cover")}</button>` : `<b>${t("Cover")}</b>`}<button type="button" class="x" data-remove="${i}" aria-label="${t("Remove photo {n}", { n: i + 1 })}">${icon("close")}</button></li>`).join("");
  $("[data-logo]").innerHTML = logo ? `<img src="${esc(logo.url)}" alt="${t("Your logo")}"><button type="button" class="x" data-remove-logo aria-label="${t("Remove logo")}">${icon("close")}</button>` : "";
  drawPreview();
}
// The storefront goes up as the form is filled in: outline, then a sign, then the trade's own front, then the lights.
let drawn = "";
function drawPreview() {
  const box = $("[data-preview]"), name = value("businessName"), category = value("category");
  const street = $(".preview", root);
  const changed = drawn !== category;
  box.innerHTML = building(name || t("Your name here"), category || "Other", target.id, 1);
  if (changed && drawn !== "" && category) { street.classList.remove("raise"); void street.offsetWidth; street.classList.add("raise"); }
  if (changed && category && drawn === "" && !existing) street.classList.add("raise");
  drawn = category;
  street.dataset.stage = !name && !category ? "plan" : !category ? "named" : !existing && step === steps.length - 1 ? "ready" : "built";
  const cover = photos[0]?.url;
  $("[data-card]").innerHTML = `${cover ? `<img src="${esc(cover)}" alt="">` : ""}<div><b>${esc(name || t("Your business name"))}</b><span>${esc([category ? trade(category) : t("Category"), titleCase(value("location"))].filter(Boolean).join(", "))}</span>${value("description") ? `<p>${esc(clip(value("description"), 110))}</p>` : ""}</div>`;
}
function drawReview() {
  const label = { businessName: t("Name"), category: t("Category"), location: t("Area"), description: t("Introduction"), phone: t("Phone"), email: t("Email"), whatsapp: t("WhatsApp"), instagram: t("Instagram"), linkedin: t("LinkedIn") };
  const where = { businessName: 0, category: 0, location: 0, description: 1 };
  $(".review", form).innerHTML = [...FIELDS.map((f) => [label[f], f === "category" ? trade(value(f)) : value(f), where[f] ?? 2]), [t("Photos"), photos.length ? String(photos.length) : "", 3], [t("Logo"), logo ? t("Added") : "", 3]]
    .map(([k, v, s]) => `<div><dt>${k}</dt><dd>${v ? esc(v) : `<span class="quiet">${t("Not added")}</span>`}</dd><dd><button type="button" data-go="${s}" aria-label="${t("Change: {what}", { what: k })}">${t("Change")}</button></dd></div>`).join("");
}
function show(index, focus = true) {
  step = index;
  const editing = Boolean(existing);
  steps.forEach((el, i) => { el.hidden = editing ? i === steps.length - 1 : i !== step; });
  const last = editing || step === steps.length - 1;
  $(".step-count", form).textContent = editing ? "" : t("Step {n} of {all}: {name}", { n: step + 1, all: steps.length, name: steps[step].dataset.step });
  back.hidden = editing || step === 0;
  next.hidden = last;
  submit.hidden = !last;
  submit.textContent = editing ? t("Save changes") : t("Publish listing");
  if (!editing && last) drawReview();
  $(".step-bar", form).hidden = editing;
  $(".step-bar", form).style.setProperty("--at", step + 1);
  drawPreview();
  if (focus) { const legend = $("legend", steps[step]); legend.tabIndex = -1; legend.focus({ preventScroll: true }); scrollTo({ top: 0 }); }
}
function addPhotos(files) {
  for (const file of files) {
    const problem = imageProblem(file) || (photos.length >= MAX_PHOTOS ? t("You can add up to {n} photos.", { n: MAX_PHOTOS }) : "");
    if (problem) { toast(problem, "error"); if (photos.length >= MAX_PHOTOS) break; continue; }
    photos.push({ url: URL.createObjectURL(file), file });
  }
  setDirty(true);
  drawPhotos();
}
/** Uploads what is still local. Failed files stay in the form so saving again retries them. */
async function upload() {
  const waiting = [...photos.map((p) => [p, "business-gallery"]), ...(logo ? [[logo, "business-logo"]] : [])].filter(([p]) => p.file);
  if (!waiting.length) return 0;
  const box = $(".upload", form);
  box.hidden = false;
  let failed = 0;
  for (const [i, [item, kind]] of waiting.entries()) {
    $("span", box).textContent = t("Uploading {n} of {all}…", { n: i + 1, all: waiting.length });
    $("progress", box).value = i / waiting.length;
    try { Object.assign(item, await uploadImage(item.file, kind, target.id)); delete item.file; } catch (error) { console.error(error); failed++; }
  }
  box.hidden = true;
  return failed;
}
const media = () => {
  const ready = photos.filter((p) => !p.file);
  const savedLogo = logo && !logo.file ? logo : null;
  return {
    businessImages: ready.map((p) => p.url), businessImageAssets: ready.map((p) => p.asset).filter(Boolean),
    logoURL: savedLogo?.url || "", logoAsset: savedLogo?.asset || deleteField()
  };
};

async function save() {
  const fields = Object.fromEntries(FIELDS.map((f) => [f, value(f)]));
  const isNew = !existing;
  if (isNew) {
    // The upload function checks the owner of a stored listing, so the listing has to exist before its photos.
    await setDoc(target, { ...fields, businessImages: [], businessImageAssets: [], logoURL: "", ownerUID: user.uid, createdAt: serverTimestamp() });
    existing = { ...fields, id: target.id };
    history.replaceState(null, "", `?id=${target.id}`);
  }
  const failed = await upload();
  if (!isNew || photos.length || logo) await updateDoc(target, { ...fields, ...media() });
  if (failed) {
    justPublished ||= isNew;
    show(0, false);
    formError(form, isNew ? t("Your listing is live, but {n} of your images didn’t upload. Save again to retry, or remove what you don’t need.", { n: failed }) : t("Your changes are saved, but {n} of your images didn’t upload. Save again to retry, or remove what you don’t need.", { n: failed }));
    return;
  }
  setDirty(false);
  if (isNew || justPublished) return opened({ ...fields, id: target.id });
  flash(t("Changes saved. The public page updates within a minute."));
  location.href = `${at()}/profile`;
}

/** Published: the finished storefront with its lights on, and the first things an owner wants to do with it. */
async function opened(b) {
  const path = businessPath(b), url = location.origin + path, box = $("[data-opened]", root);
  const { shareLinks, showPicture } = await import("./share.mjs");
  box.innerHTML = `<div class="opened-shop"><span class="shop on">${building(b.businessName, b.category, b.id, 1)}</span></div>
<div class="opened-text"><p class="opened-state">${icon("check")}${t("Published. Anyone can see it now.")}</p><h2 id="opened-title">${t("{name} is open.", { name: esc(b.businessName) })}</h2>
<div class="row"><a class="btn" href="${esc(path)}">${t("See your page")}</a><a class="text-link" href="${at()}/create-post?id=${esc(b.id)}">${t("Write your first post")} ${icon("arrow")}</a></div>
<h3>${t("Tell people")}</h3><div class="opened-share">${shareLinks(b, url)}</div></div><div class="share-picture"></div>`;
  for (const el of root.querySelectorAll(".back, .app-head, .builder")) el.hidden = true;
  box.hidden = false;
  document.title = `${t("Published")} | GrowCommunityBiz`;
  scrollTo({ top: 0, behavior: "instant" });
  box.focus({ preventScroll: true });
  showPicture($(".share-picture", box), b, url);
}

const firstBadStep = () => RULES.findIndex((rules) => Object.entries(rules).some(([name, check]) => check(value(name))));
back.addEventListener("click", () => show(step - 1));
next.addEventListener("click", () => { formError(form); if (validate(RULES[step])) show(step + 1); });
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!existing && step < steps.length - 1) return next.click(); // Enter key moves on instead of publishing early
  formError(form);
  const bad = firstBadStep();
  if (bad !== -1) { show(bad, false); validate(RULES[bad]); return; }
  try { await whileBusy(submit, existing ? t("Saving…") : t("Publishing…"), save); if (existing) submit.textContent = t("Save changes"); } catch (error) {
    console.error(error);
    formError(form, t("Not saved. Nothing you typed is lost: check your connection and try again."));
  }
});
form.addEventListener("input", (e) => {
  if (e.target.type === "file") return;
  setDirty(true);
  if (["businessName", "category", "location", "description"].includes(e.target.name)) drawPreview();
});
form.addEventListener("focusout", (e) => { const check = RULES[2][e.target.name]; if (check) fieldError(e.target.id, check(e.target.value.trim())); });
form.addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  const { remove, first, go } = button.dataset;
  if (remove) photos.splice(remove, 1);
  else if (first) photos.unshift(...photos.splice(first, 1));
  else if ("removeLogo" in button.dataset) logo = null;
  else if (go) return show(Number(go));
  else return;
  setDirty(true);
  drawPhotos();
  $(remove || first ? "#gallery" : "#logo").focus();
});
clearErrorsOnInput(form);
dropZone($("#gallery"), addPhotos);
dropZone($("#logo"), ([file]) => {
  const problem = imageProblem(file);
  if (problem) return toast(problem, "error");
  logo = { url: URL.createObjectURL(file), file };
  setDirty(true);
  drawPhotos();
});

try {
  if (id) {
    const b = await read("businesses", id);
    if (!b || (b.ownerUID !== user.uid && !admin)) {
      $(".loading", root).remove();
      root.insertAdjacentHTML("beforeend", `<div class="app-empty"><div><h2>${b ? t("This listing belongs to another account") : t("This listing no longer exists")}</h2><p>${b ? t("Sign in with the account that created it to make changes.") : t("It may have been deleted.")}</p><a class="btn" href="${at()}/profile">${t("Your businesses")}</a></div></div>`);
    } else {
      existing = b;
      b.description ||= b.about;
      if (b.category && !CATEGORIES[b.category]) form.elements.category.add(new Option(b.category));
      for (const f of FIELDS) form.elements[f].value = b[f] || "";
      const assets = Array.isArray(b.businessImageAssets) ? b.businessImageAssets : [];
      // Matched by id: older saves left the two lists out of step.
      photos = (Array.isArray(b.businessImages) ? b.businessImages : []).map((u) => ({ url: safeUrl(u), asset: assets.find((a) => a?.publicId && u.includes(a.publicId)) })).filter((p) => p.url);
      const logoUrl = safeUrl(b.logoURL || b.profilePhoto);
      if (logoUrl) logo = { url: logoUrl, asset: b.logoAsset };
      $("h1", root).textContent = t("Edit your listing");
      document.title = `${t("Edit {name}", { name: b.businessName })} | GrowCommunityBiz`;
    }
  }
  if (!id || existing) {
    const wanted = new URLSearchParams(location.search).get("category");
    if (!id && Object.hasOwn(CATEGORIES, wanted || "")) form.elements.category.value = wanted;
    $(".loading", root).remove();
    $(".builder", root).hidden = false;
    drawPhotos();
    show(0, false);
  }
} catch (error) { console.error(error); failure(root, t("We couldn’t load this listing. Check your connection and try again.")); }
