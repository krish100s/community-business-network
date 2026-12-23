import { requireUser } from "./firebase.mjs";
import { read, list, ref, setDoc, updateDoc, serverTimestamp, removeBusiness, uploadImage } from "./store.mjs";
import { esc, icon, digits, safeUrl, businessPath, picture, shopfront, shops, titleCase, trade } from "./view.mjs";
import { $, avatar, failure, formatStamp, validate, formError, clearErrorsOnInput, whileBusy, imageProblem, dropZone, setDirty } from "./forms.mjs";
import { toast, flash, confirmAction, more } from "./ui.mjs";
import { t, at, locale } from "./i18n.mjs";

const root = $("[data-page]");
const { user, admin } = await requireUser();

async function account() {
  const saved = await read("users", user.uid);
  if (saved) return saved;
  const created = { fullname: user.displayName || "", email: user.email, uid: user.uid };
  await setDoc(ref("users", user.uid), { ...created, createdAt: serverTimestamp() });
  return created;
}

const pages = {
  async profile() {
    const [me, businesses] = await Promise.all([account(), list("businesses", "ownerUID", user.uid)]);
    const links = [[t("WhatsApp"), digits(me.whatsapp) && `https://wa.me/${digits(me.whatsapp)}`], [t("Instagram"), safeUrl(me.instagram, "https://www.instagram.com/")], [t("LinkedIn"), safeUrl(me.linkedin, "https://www.linkedin.com/in/")]].filter(([, href]) => href);
    const facts = [[t("Email"), me.email], [t("Business name"), me.businessname], [t("Phone"), me.phone], [t("Area"), me.location]].filter(([, v]) => v);
    // What a listing is still missing, taken from the record itself.
    const missing = (b) => [[!b.businessImages?.length, t("photos")], [!b.description, t("an introduction")], [!(b.phone || b.whatsapp || b.email), t("a way to reach you")]].filter(([gap]) => gap).map(([, what]) => what);
    const row = (b) => `<li class="own" data-id="${esc(b.id)}"><a class="own-art" href="${esc(businessPath(b))}" tabindex="-1" aria-hidden="true">${picture(b.businessImages?.[0] || b.logoURL, "", { width: 160, height: 120, sizes: "160px" }) || shopfront(b.businessName, b.category, b.id)}</a>
<div class="own-name"><h3><a href="${esc(businessPath(b))}">${esc(b.businessName || t("Unnamed business"))}</a></h3><p class="biz-meta"><span>${esc(trade(b.category))}</span>${b.location ? `<span>${esc(titleCase(b.location))}</span>` : ""}</p>
<p class="own-state"><b>${b.createdAt?.seconds ? t("Public since {date}", { date: esc(formatStamp(b.createdAt)) }) : t("Public")}</b>${missing(b).length ? `<a href="${at()}/manage-business?id=${esc(b.id)}">${t("Add {what}", { what: new Intl.ListFormat(locale()).format(missing(b)) })}</a>` : ""}</p></div>
<div class="own-actions"><a class="btn btn-small btn-line" href="${at()}/manage-business?id=${esc(b.id)}">${t("Edit listing")}</a><a href="${at()}/create-post?id=${esc(b.id)}">${t("Write a post")}</a>${more(t("More for {name}", { name: b.businessName }), `<a href="${esc(businessPath(b))}">${t("View public page")}</a><a href="${at()}/business-posts?id=${esc(b.id)}">${t("Manage posts")}</a><button type="button" data-share>${t("Share")}</button><button type="button" class="danger" data-delete>${t("Delete listing")}</button>`)}</div></li>`;
    root.innerHTML = `<header class="app-head me"><div class="avatar">${avatar(me.fullname, me.profilePhoto)}</div><div><h1>${esc(me.fullname || t("Your account"))}</h1><p class="quiet">${esc(me.email)}</p></div><div class="row">${admin ? `<a class="btn btn-line btn-small" href="${at()}/admin">${t("Admin")}</a>` : ""}<a class="btn btn-line btn-small" href="${at()}/edit-profile">${t("Edit your details")}</a></div>${shops([...businesses.slice(0, 8).map((b) => [b.businessName, b.category, b.id]), null], { count: Math.min(businesses.length, 8) + 1 })}</header>
<section aria-labelledby="own-title"><div class="app-bar"><h2 id="own-title">${businesses.length === 1 ? t("Your business") : t("Your businesses")}</h2>${businesses.length ? `<a class="btn btn-small" href="${at()}/manage-business">${icon("plus")}${t("Add a business")}</a>` : ""}</div>
${businesses.length ? `<ul class="own-list">${businesses.map(row).join("")}</ul>` : `<div class="app-empty"><div class="app-empty-art">${shopfront(t("Your name here"), "Other", "plot")}</div><div><h3>${t("Nothing listed yet")}</h3><p>${t("Add your shop, studio or service. It goes live as soon as you publish, and you can change it any time.")}</p><a class="btn" href="${at()}/manage-business">${t("List your business")}</a></div></div>`}</section>
<section class="me-facts" aria-labelledby="me-title"><h2 id="me-title">${t("Your details")}</h2><p class="quiet">${t("Only you and the site’s admins can see these.")}</p>${me.about ? `<p class="me-about">${esc(me.about)}</p>` : ""}<dl class="review">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}${links.map(([k, href]) => `<div><dt>${k}</dt><dd><a href="${esc(href)}" target="_blank" rel="noopener">${esc(href.replace(/^https?:\/\/(www\.)?|\/$/g, ""))}</a></dd></div>`).join("")}</dl></section>`;

    root.addEventListener("click", async (e) => {
      const item = e.target.closest(".own");
      if (e.target.closest("[data-share]")) {
        const b = businesses.find((one) => one.id === item.dataset.id);
        const { openShare } = await import("./share.mjs");
        return openShare(b, location.origin + businessPath(b));
      }
      if (!e.target.closest("[data-delete]")) return;
      const button = $("summary", item);
      const name = $("h3", item).textContent;
      if (!await confirmAction({ title: t("Delete {name}?", { name }), text: t("The listing and all of its posts are removed for good. This can’t be undone."), action: t("Delete listing") })) return;
      try {
        await whileBusy(button, t("Deleting…"), () => removeBusiness(item.dataset.id));
        flash(t("{name} was deleted.", { name }));
        location.reload();
      } catch (error) { console.error(error); toast(t("Couldn’t delete {name}. Check your connection and try again.", { name }), "error"); }
    });
  },

  async "edit-profile"() {
    const me = await account();
    const form = $("form", root);
    const FIELDS = ["fullname", "businessname", "phone", "location", "about", "whatsapp", "instagram", "linkedin"];
    for (const id of FIELDS) form.elements[id].value = me[id] || "";
    const face = $("[data-avatar]", root);
    let photo;
    face.innerHTML = avatar(me.fullname, me.profilePhoto);
    $(".loading", root).remove();
    form.hidden = false;
    clearErrorsOnInput(form);
    form.addEventListener("input", () => setDirty(true));
    dropZone($("#photo"), ([file]) => {
      const problem = imageProblem(file);
      if (problem) return toast(problem, "error");
      photo = file;
      face.innerHTML = avatar("", URL.createObjectURL(file));
      setDirty(true);
    });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      formError(form);
      if (!validate({ fullname: (v) => (v ? "" : t("Enter your name.")) })) return;
      try {
        await whileBusy($("[type=submit]", form), t("Saving…"), async () => {
          const data = Object.fromEntries(FIELDS.map((id) => [id, form.elements[id].value.trim()]));
          if (photo) { const { url, asset } = await uploadImage(photo, "profile"); data.profilePhoto = url; data.profilePhotoAsset = asset; }
          await updateDoc(ref("users", user.uid), data);
        });
        setDirty(false);
        flash(t("Your details are saved."));
        location.href = `${at()}/profile`;
      } catch (error) { console.error(error); formError(form, photo ? t("Not saved. The photo may not have uploaded: try again, or choose a different one.") : t("Not saved. Check your connection and try again.")); }
    });
  }
};

try { await pages[root.dataset.page](); } catch (error) { console.error(error); failure(root, t("We couldn’t load your account. Check your connection and try again.")); }
