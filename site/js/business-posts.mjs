import { requireUser } from "./firebase.mjs";
import { read, list, remove } from "./store.mjs";
import { esc, icon, clip, plainText, picture, businessPath } from "./view.mjs";
import { $, failure, whileBusy, formatStamp } from "./forms.mjs";
import { toast, confirmAction } from "./ui.mjs";
import { t, at } from "./i18n.mjs";

const root = $("[data-page]");
const id = new URLSearchParams(location.search).get("id");
const { user, admin } = await requireUser();

try {
  const business = id ? await read("businesses", id) : null;
  $(".loading", root).remove();
  if (!business || (business.ownerUID !== user.uid && !admin)) {
    root.insertAdjacentHTML("beforeend", `<div class="app-empty"><div><h2>${t("Choose a business first")}</h2><p>${t("Open your account and pick “Manage posts” next to one of your listings.")}</p><a class="btn" href="${at()}/profile">${t("Your businesses")}</a></div></div>`);
  } else {
    const write = `${at()}/create-post?id=${encodeURIComponent(id)}`;
    const posts = await list("business_posts", "businessId", id);
    $(".app-head", root).insertAdjacentHTML("beforeend", `<a class="btn" href="${write}">${icon("plus")}${t("Write a post")}</a>`);
    $("h1", root).insertAdjacentHTML("afterend", `<p class="quiet">${t("From {name}", { name: `<a href="${esc(businessPath(business))}">${esc(business.businessName)}</a>` })}</p>`);
    const empty = `<div class="app-empty"><div><h2>${t("No posts yet")}</h2><p>${t("Share a new arrival, an offer or a finished job. It shows in the community feed and on your profile.")}</p><a class="btn" href="${write}">${t("Write the first post")}</a></div></div>`;
    root.insertAdjacentHTML("beforeend", posts.length ? `<ul class="own-list">${posts.map((p) => `<li class="own${p.imageURL ? "" : " own-text"}" data-id="${esc(p.id)}">${p.imageURL ? `<div class="own-art">${picture(p.imageURL, "", { width: 160, height: 120, sizes: "160px" })}</div>` : ""}<div class="own-name"><p>${esc(clip(plainText(p.caption), 180) || t("No text"))}</p><p class="biz-meta">${esc(formatStamp(p.createdAt))}</p></div><div class="own-actions"><a class="btn btn-small btn-line" href="${write}&postId=${esc(p.id)}">${t("Edit")}</a><button type="button" class="danger" data-delete>${t("Delete")}</button></div></li>`).join("")}</ul>` : empty);
    root.addEventListener("click", async (e) => {
      const button = e.target.closest("[data-delete]");
      if (!button || !await confirmAction({ title: t("Delete this post?"), text: t("It disappears from the community feed and your profile. This can’t be undone."), action: t("Delete post") })) return;
      const item = button.closest(".own");
      try {
        await whileBusy(button, t("Deleting…"), () => remove("business_posts", item.dataset.id));
        const rest = item.parentElement;
        item.remove();
        if (!rest.children.length) rest.outerHTML = empty;
        toast(t("Post deleted."));
        $("h1", root).tabIndex = -1;
        $("h1", root).focus();
      } catch (error) { console.error(error); toast(t("Couldn’t delete the post. Check your connection and try again."), "error"); }
    });
  }
} catch (error) { console.error(error); failure(root, t("We couldn’t load these posts. Check your connection and try again.")); }
