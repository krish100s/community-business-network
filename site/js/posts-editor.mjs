/* global Quill */
import { requireUser } from "./firebase.mjs";
import { read, ref, setDoc, updateDoc, serverTimestamp, uploadImage } from "./store.mjs";
import { esc, icon, safeUrl, richText, EDITOR_TAGS } from "./view.mjs";
import { $, failure, formError, whileBusy, imageProblem, dropZone, setDirty } from "./forms.mjs";
import { toast, flash } from "./ui.mjs";
import { t, at } from "./i18n.mjs";

const root = $("[data-page]");
const form = $("form", root);
const note = $("#caption-note");
const submit = $("[type=submit]", form);
const params = new URLSearchParams(location.search);
const businessId = params.get("id");
const postId = params.get("postId");
const { user, admin } = await requireUser();
let image = null; // { url, asset?, file? }
let limit = 500;

function drawImage() {
  const box = $("[data-photo]", form);
  box.hidden = !image;
  $(".drop", form).hidden = Boolean(image);
  box.innerHTML = image ? `<img src="${esc(image.url)}" alt="${t("Photo for this post")}"><button type="button" class="x" aria-label="${t("Remove photo")}">${icon("close")}</button>` : "";
}

try {
  const [business, post] = await Promise.all([businessId ? read("businesses", businessId) : null, postId ? read("business_posts", postId) : null]);
  const allowed = business && (business.ownerUID === user.uid || admin) && (!postId || post?.businessId === businessId);
  $(".loading", root).remove();
  if (!allowed) {
    root.insertAdjacentHTML("beforeend", `<div class="app-empty"><div><h2>${t("Choose a business first")}</h2><p>${t("Posts are written from one of your listings. Open your account and pick “Write a post” next to it.")}</p><a class="btn" href="${at()}/profile">${t("Your businesses")}</a></div></div>`);
  } else {
    $("[data-for]", root).textContent = postId ? t("For {name}.", { name: business.businessName }) : t("It appears in the community feed and on the profile of {name}.", { name: business.businessName });
    if (postId) { $("h1", root).textContent = t("Edit post"); submit.textContent = t("Save changes"); document.title = `${t("Edit post")} | GrowCommunityBiz`; }
    form.hidden = false;
    const quill = new Quill("#caption", { theme: "snow", placeholder: t("A new arrival, an offer, a job you’re proud of…"), modules: { toolbar: [["bold", "italic", "underline"], [{ header: 1 }, { header: 2 }], [{ list: "ordered" }, { list: "bullet" }], ["blockquote", "code-block", "link"], ["clean"]] } });
    const names = { "ql-bold": t("Bold"), "ql-italic": t("Italic"), "ql-underline": t("Underline"), "ql-blockquote": t("Quote"), "ql-code-block": t("Code"), "ql-link": t("Link"), "ql-clean": t("Clear formatting") };
    for (const b of root.querySelectorAll(".ql-toolbar button")) b.setAttribute("aria-label", names[b.classList[0]] || (b.classList.contains("ql-header") ? (b.value === "1" ? t("Large heading") : t("Small heading")) : b.value === "ordered" ? t("Numbered list") : t("Bulleted list")));
    for (const [k, v] of Object.entries({ role: "textbox", "aria-multiline": "true", "aria-labelledby": "caption-label", "aria-describedby": "caption-note" })) quill.root.setAttribute(k, v);
    const length = () => quill.getText().trim().length;
    const count = () => { const n = length(); note.textContent = n > limit ? t("{n} characters over the limit.", { n: n - limit }) : n > limit - 60 ? t("{n} characters left.", { n: limit - n }) : t("Up to {n} characters.", { n: limit }); note.classList.toggle("is-error", n > limit); };
    if (post) {
      quill.clipboard.dangerouslyPasteHTML(richText(post.caption, EDITOR_TAGS));
      limit = Math.max(limit, length()); // older posts were not held to 500
      const url = safeUrl(post.imageURL);
      if (url) image = { url, asset: post.imageAsset };
    }
    drawImage();
    count();
    quill.on("text-change", () => { setDirty(true); count(); });
    dropZone($("#image"), ([file]) => {
      const problem = imageProblem(file);
      if (problem) return toast(problem, "error");
      image = { url: URL.createObjectURL(file), file };
      setDirty(true);
      drawImage();
    });
    $("[data-photo]", form).addEventListener("click", (e) => { if (!e.target.closest("button")) return; image = null; setDirty(true); drawImage(); $("#image").focus(); });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const caption = richText(quill.root.innerHTML, EDITOR_TAGS);
      const problem = !image && !postId ? t("Add a photo to publish this post.") : !length() ? t("Write something to go with the photo.") : length() > limit ? t("Shorten the text to {n} characters.", { n: limit }) : caption.length > 5000 ? t("There’s too much formatting in this post. Simplify it and try again.") : "";
      formError(form, problem);
      if (problem) return;
      try {
        await whileBusy(submit, postId ? t("Saving…") : t("Publishing…"), async () => {
          if (image?.file) { Object.assign(image, await uploadImage(image.file, "post", businessId)); delete image.file; }
          const data = { caption, imageURL: image?.url || "", ...(image?.asset && { imageAsset: image.asset }) };
          if (postId) await updateDoc(ref("business_posts", postId), data);
          else await setDoc(ref("business_posts"), { ...data, businessId, ownerUID: user.uid, createdAt: serverTimestamp() });
        });
        setDirty(false);
        flash(postId ? t("Post saved.") : t("Post published. It reaches the community feed within a minute."));
        location.href = `${at()}/business-posts?id=${encodeURIComponent(businessId)}`;
      } catch (error) {
        console.error(error);
        formError(form, image?.file ? t("The photo didn’t upload, so nothing was published. Try again, or choose another photo.") : t("Not saved. Your text is still here: check your connection and try again."));
      }
    });
  }
} catch (error) { console.error(error); failure(root, t("We couldn’t open the editor. Check your connection and try again.")); }
