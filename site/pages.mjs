// Pages that need no server data. Account pages fill themselves in after sign-in.
import { pageTop, mark } from "./layout.mjs";
import { t, at, trade } from "./js/view.mjs";
import { CATEGORIES, icon, esc, title, shops } from "./js/view.mjs";

const field = ({ id, label, type = "text", hint = "", attrs = "", optional = false, control = "" }) => `<div class="field"><label for="${id}">${label}${optional ? ` <span>${t("Optional")}</span>` : ""}</label>
${control || `<input id="${id}" name="${id}" type="${type}" ${attrs} aria-describedby="${id}-note">`}<p class="note" id="${id}-note" data-hint="${esc(hint)}">${hint}</p></div>`;
const password = (id, label, autocomplete, hint = "") => field({ id, label, hint, control: `<div class="password"><input id="${id}" name="${id}" type="password" autocomplete="${autocomplete}" required aria-describedby="${id}-note"><button type="button" data-reveal="${id}" aria-pressed="false">${t("Show")}</button></div>` });
const email = (hint = "") => field({ id: "email", label: t("Email address"), type: "email", hint, attrs: 'autocomplete="email" inputmode="email" spellcheck="false" autocapitalize="none" required' });

const auth = ({ title, intro, body }) => `<div class="auth"><div class="auth-side"><a class="brand" href="${at() || "/"}" translate="no" aria-label="${t("GrowCommunityBiz home")}">${mark}<span>GrowCommunity<i>Biz</i></span></a><p class="auth-line">${intro}</p>${shops([], { className: "shops-night", count: 6, seed: "door" })}</div>
<div class="auth-main"><div class="auth-box"><h1>${title}</h1>${body}</div></div></div>`;
const formError = `<p class="form-error" role="alert" hidden></p>`;
const appHead = (title, note = "") => `<header class="app-head"><div><h1>${title}</h1>${note}</div></header>`;
const back = () => `<a class="back" href="${at()}/profile">${icon("back")}${t("Your account")}</a>`;
const loading = (label) => `<div class="loading" role="status"><span class="sr">${label}</span><i></i><i></i><i></i></div>`;
const social = () => field({ id: "whatsapp", label: t("WhatsApp number"), type: "tel", optional: true, hint: t("Start with the country code, for example 919876543210."), attrs: 'inputmode="tel" autocomplete="off" maxlength="20"' })
  + field({ id: "instagram", label: t("Instagram"), optional: true, hint: t("Profile link or @name."), attrs: 'autocomplete="off" spellcheck="false" autocapitalize="none" maxlength="200"' })
  + field({ id: "linkedin", label: t("LinkedIn"), optional: true, hint: t("Paste the full profile link."), attrs: 'autocomplete="off" spellcheck="false" autocapitalize="none" inputmode="url" maxlength="200"' });
const drop = (id, label, text, multiple = "") => `<div class="drop"><input type="file" id="${id}" accept="image/jpeg,image/png,image/webp,image/gif" ${multiple} aria-describedby="${id}-note"><label for="${id}">${icon("plus")}<b>${label}</b></label><p class="note" id="${id}-note">${text}</p></div>`;

const person = (img, name, role, text, linkedin, mail) => `<article data-rise><img src="/images/${img}-800.webp" srcset="/images/${img}-400.webp 400w, /images/${img}-800.webp 800w" sizes="(min-width:900px) 20vw, 120px" width="800" height="1000" loading="lazy" alt="${t("Portrait of {name}", { name })}"><h3>${name}</h3><p class="role">${role}</p><p>${text}</p><p class="row"><a class="text-link" href="${linkedin}" rel="noopener">${t("LinkedIn")} ${icon("arrow")}</a><a class="text-link" href="mailto:${mail}">${t("Email")}</a></p></article>`;

// A function, because each language builds its own copy.
export default () => ({
  about: {
    title: t("About"), description: t("GrowCommunityBiz is a directory that helps people find local businesses, and gives small businesses a proper page of their own."),
    body: `${pageTop(`${title("h1", [t("Every neighbourhood"), t("has businesses"), t("<em>worth knowing.</em>")])}`)}<div class="wrap">
<section class="about-lead"><p class="about-say">${t("Many small businesses do excellent work that almost nobody outside their own street can find.")}</p>
<div class="prose about-more"><p>${t("GrowCommunityBiz gives each of them a proper page: what they do, where they are, what their work looks like, and how to reach them. No website to build and nothing to pay.")}</p>
<p>${t("For everyone else it is a simple way to look around locally. Search by trade or area, open a profile, and call or message the person who runs it.")}</p></div>
<figure class="about-wide"><img src="/images/market-1400.webp" srcset="/images/market-700.webp 700w, /images/market-1400.webp 1400w" sizes="(min-width:900px) 60vw, 100vw" width="1400" height="933" alt="${t("A row of jewellery shops with Gujarati signboards on a street in Manek Chowk, Ahmedabad")}"><figcaption>${t("Manek Chowk, Ahmedabad. Jewellers by day, a food market by night.")}</figcaption></figure>
<figure class="about-tall"><img src="/images/hero-900.webp" srcset="/images/hero-600.webp 600w, /images/hero-900.webp 900w" sizes="(min-width:900px) 28vw, 100vw" width="900" height="1120" loading="lazy" alt="${t("A shopkeeper at work in a small brassware shop, polished pots hanging above the open front")}"><figcaption>${t("A brassware shop in Jodhpur.")}</figcaption></figure></section></div>
<section class="about-band"><img src="/images/workshop-1024.webp" srcset="/images/workshop-640.webp 640w, /images/workshop-1024.webp 1024w" sizes="(min-width:900px) 36vw, 100vw" width="1024" height="680" loading="lazy" alt="${t("A joiner’s workbench under a window, tools hung on either side")}"><div class="about-why">${title("h2", [t("Why local"), t("<em>matters.</em>")])}<div class="audiences"><div><h3>${t("If you’re looking")}</h3><p>${t("You deal with the person who does the work. Contact details are on every profile, so your call or message goes straight to them, not through us.")}</p><a class="text-link" href="${at()}/businesses">${t("Browse businesses")} ${icon("arrow")}</a></div>
<div><h3>${t("If you run a business")}</h3><p>${t("Shops, studios, tutors, clinics, consultants: if you serve people locally, you belong here. Create a listing, add photos, and post news when you have some.")}</p><a class="text-link" href="${at()}/manage-business">${t("List your business")} ${icon("arrow")}</a></div></div></div></section>
<section class="wrap section" id="people">${title("h2", [t("The people"), t("<em>behind it.</em>")])}<div class="people">
${person("devang", "Devang Soni", t("Founder and Business Strategy Lead"), t("An entrepreneur who works on digital tools for local businesses and sets the direction of the platform."), "https://www.linkedin.com/in/devangsoni", "devang@smartfabsystems.com")}
${person("krish", "Krish Soni", t("Project Coordinator"), t("Plans, builds and coordinates the platform, and makes sure it is useful to the businesses on it."), "https://www.linkedin.com/in/krish-soni-6b408a320", "krishs0105@gmail.com")}</div></section>
<section class="wrap credits" id="credits"><h2>${t("Photo credits")}</h2><p>${t("These photographs set the scene. They do not show businesses listed on GrowCommunityBiz.")}</p><ul>
<li><a href="https://commons.wikimedia.org/w/index.php?curid=21480780">Brassware shop, Jodhpur</a> by Selmer van Alten, <a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>. Resized and cropped.</li>
<li><a href="https://commons.wikimedia.org/w/index.php?curid=17903264">Manek Chowk, Zaveri Bazaar</a> by Aviral Mediratta, <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>. Resized.</li>
<li><a href="https://commons.wikimedia.org/w/index.php?curid=187570524">Potter at the wheel</a> by Rayhanphotos, <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Resized.</li>
<li><a href="https://www.rawpixel.com/image/5939289/the-carpenters-workshed">The carpenter’s workshed</a>, rawpixel, <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>.</li></ul></section>`
  },

  login: { title: t("Sign in"), noindex: true, app: true, bare: true, script: "auth",
    body: auth({ title: t("Sign in"), intro: t("Your shopfront is where you left it."), body: `<form data-auth="login" novalidate>${formError}${email()}${password("password", t("Password"), "current-password")}<p class="field-link"><a href="${at()}/forgot-password">${t("Forgot your password?")}</a></p><button class="btn" type="submit">${t("Sign in")}</button></form><p class="auth-alt">${t("New here?")} <a data-keep-next href="${at()}/signup">${t("Create an account")}</a></p>` }) },
  signup: { title: t("Create an account"), noindex: true, app: true, bare: true, script: "auth",
    body: auth({ title: t("Create your account"), intro: t("One account, as many businesses as you run."), body: `<form data-auth="signup" novalidate>${formError}${field({ id: "fullname", label: t("Full name"), attrs: 'autocomplete="name" required maxlength="120"' })}${email()}${password("password", t("Password"), "new-password", t("At least 6 characters."))}<button class="btn" type="submit">${t("Create account")}</button></form><p class="auth-alt">${t("Already have an account?")} <a data-keep-next href="${at()}/login">${t("Sign in")}</a></p>` }) },
  "forgot-password": { title: t("Reset your password"), noindex: true, app: true, bare: true, script: "auth",
    body: auth({ title: t("Reset your password"), intro: t("It happens. We’ll email you a link."), body: `<form data-auth="forgot" novalidate>${formError}${email(t("Use the address you signed up with."))}<button class="btn" type="submit">${t("Send reset link")}</button></form>
<div class="auth-done" tabindex="-1" hidden><h2>${t("Check your inbox")}</h2><p>${t("If an account exists for {email}, a reset link is on its way. It can take a few minutes, and sometimes lands in spam.", { email: "<b data-email></b>" })}</p></div><p class="auth-alt"><a href="${at()}/login">${t("Back to sign in")}</a></p>` }) },
  "reset-password": { title: t("Password updated"), noindex: true, app: true, bare: true,
    body: auth({ title: t("Password updated"), intro: t("New key, same door."), body: `<p class="lede">${t("You can now sign in with your new password.")}</p><a class="btn" href="${at()}/login">${t("Sign in")}</a>` }) },

  profile: { title: t("Your account"), noindex: true, app: true, script: "account",
    body: `<div class="wrap app" data-page="profile">${loading(t("Loading your account…"))}</div>` },
  "edit-profile": { title: t("Edit your details"), noindex: true, app: true, script: "account",
    body: `<div class="wrap app" data-page="edit-profile">${back()}${appHead(t("Your details"))}${loading(t("Loading your details…"))}<form class="form" novalidate hidden>${formError}
<fieldset><legend>${t("About you")}</legend><div class="photo-field"><div class="avatar" data-avatar></div>${drop("photo", t("Choose a photo"), t("JPEG, PNG, WebP or GIF, up to 10&nbsp;MB."))}</div>
${field({ id: "fullname", label: t("Full name"), attrs: 'autocomplete="name" required maxlength="120"' })}${field({ id: "businessname", label: t("Business name"), optional: true, attrs: 'autocomplete="organization" maxlength="150"' })}
${field({ id: "phone", label: t("Phone"), type: "tel", optional: true, attrs: 'autocomplete="tel" maxlength="30"' })}${field({ id: "location", label: t("Area"), optional: true, hint: t("For example: Vavol, Gandhinagar."), attrs: 'maxlength="120"' })}
${field({ id: "about", label: t("About you"), optional: true, control: '<textarea id="about" name="about" rows="5" maxlength="2000" aria-describedby="about-note"></textarea>' })}</fieldset>
<fieldset><legend>${t("Where to find you")}</legend>${social()}</fieldset><div class="form-end"><button class="btn" type="submit">${t("Save changes")}</button><a class="btn btn-line" href="${at()}/profile">${t("Cancel")}</a></div></form></div>` },

  "manage-business": { title: t("List your business"), noindex: true, app: true, script: "manage-business",
    body: `<div class="wrap app" data-page="manage-business">${back()}${appHead(t("List your business"))}${loading(t("Loading…"))}
<div class="builder" hidden><form class="form" novalidate>${formError}<div class="step-head"><p class="step-count" role="status"></p><ol class="step-bar" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></ol></div>
<fieldset data-step="${t("The basics")}"><legend>${t("The basics")}</legend>${field({ id: "businessName", label: t("Business name"), hint: t("As it appears on your sign."), attrs: 'autocomplete="organization" required maxlength="150"' })}
${field({ id: "category", label: t("Category"), hint: t("People browse by category, so choose the closest match."), control: `<select id="category" name="category" required aria-describedby="category-note"><option value="">${t("Choose a category")}</option>${Object.keys(CATEGORIES).map((c) => `<option value="${esc(c)}">${esc(trade(c))}</option>`).join("")}</select>` })}
${field({ id: "location", label: t("Area"), optional: true, hint: t("Neighbourhood and city, for example: Sargasan, Gandhinagar."), attrs: 'maxlength="120"' })}</fieldset>
<fieldset data-step="${t("What you do")}"><legend>${t("What you do")}</legend>${field({ id: "description", label: t("Introduce your business"), optional: true, hint: t("What do you make or do, who is it for, and what are you known for? Leave a blank line between paragraphs."), control: '<textarea id="description" name="description" rows="9" maxlength="5000" aria-describedby="description-note"></textarea>' })}</fieldset>
<fieldset data-step="${t("Contact")}"><legend>${t("How people reach you")}</legend><p class="fieldset-note">${t("Everything here is shown publicly on your profile. Leave out anything you’d rather not share.")}</p>${field({ id: "phone", label: t("Phone"), type: "tel", optional: true, attrs: 'autocomplete="tel" inputmode="tel" maxlength="30"' })}${field({ id: "email", label: t("Email"), type: "email", optional: true, attrs: 'autocomplete="email" spellcheck="false" autocapitalize="none" maxlength="200"' })}${social()}</fieldset>
<fieldset data-step="${t("Photos")}"><legend>${t("Photos")}</legend><p class="fieldset-note">${t("Your shopfront, your work, your team at it. No photos yet? Your drawn shopfront stands in until you have some.")}</p>${drop("gallery", t("Add photos"), t("Up to 6, each JPEG, PNG, WebP or GIF under 10&nbsp;MB. The first is your cover."), "multiple")}<ul class="thumbs" data-gallery></ul>
<div class="logo-field"><div class="logo-preview" data-logo></div>${drop("logo", t("Choose a logo"), t("Optional. Square works best."))}</div></fieldset>
<fieldset data-step="${t("Review")}"><legend>${t("Check and publish")}</legend><p class="fieldset-note" data-publish-note>${t("Your profile goes live as soon as you publish. You can change it whenever you like.")}</p><dl class="review"></dl></fieldset>
<p class="upload" role="status" hidden><span></span><progress max="1" value="0"></progress></p>
<div class="form-end"><button class="btn btn-line" type="button" data-back>${t("Back")}</button><button class="btn" type="button" data-next>${t("Continue")}</button><button class="btn" type="submit">${t("Publish listing")}</button></div></form>
<aside class="preview" aria-hidden="true"><div class="preview-street" data-preview></div><div class="preview-card" data-card></div></aside></div>
<section class="opened" data-opened tabindex="-1" aria-labelledby="opened-title" hidden></section></div>` },

  "create-post": { title: t("Write a post"), noindex: true, app: true, script: "posts-editor",
    head: `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/quill@1.3.7/dist/quill.snow.css" integrity="sha384-cPa8kzsYWhqpAfWOLWYIw3V0BhPi/m3lrd8tBTPxr2NrYCHRVZ7xy1cEoRGOM/03" crossorigin="anonymous"><script defer src="https://cdn.jsdelivr.net/npm/quill@1.3.7/dist/quill.min.js" integrity="sha384-QUJ+ckWz1M+a7w0UfG1sEn4pPrbQwSxGm/1TIPyioqXBrwuT9l4f9gdHWLDLbVWI" crossorigin="anonymous"></script>`,
    body: `<div class="wrap app app-narrow" data-page="create-post">${back()}${appHead(t("Write a post"), '<p class="quiet" data-for></p>')}${loading(t("Loading…"))}<form class="form" novalidate hidden>${formError}
<div class="field"><span class="field-label">${t("Photo")}</span><div class="post-photo" data-photo hidden></div>${drop("image", t("Choose a photo"), t("JPEG, PNG, WebP or GIF, up to 10&nbsp;MB."))}</div>
<div class="field"><span class="field-label" id="caption-label">${t("What’s new?")}</span><div class="editor"><div id="caption"></div></div><p class="note" id="caption-note" role="status">${t("Up to {n} characters.", { n: 500 })}</p></div>
<div class="form-end"><button class="btn" type="submit">${t("Publish post")}</button><a class="btn btn-line" href="${at()}/profile">${t("Cancel")}</a></div></form></div>` },
  "business-posts": { title: t("Manage posts"), noindex: true, app: true, script: "business-posts",
    body: `<div class="wrap app" data-page="business-posts">${back()}${appHead(t("Posts"))}${loading(t("Loading posts…"))}</div>` },

  admin: { title: t("Admin"), noindex: true, app: true, script: "admin",
    body: `<div class="wrap app" data-page="admin">${appHead(t("Admin"))}${loading(t("Checking access…"))}<div data-admin hidden><div class="admin-bar"><div class="tabs" role="tablist" aria-label="${t("Records")}">${[["businesses", t("Businesses")], ["posts", t("Posts")], ["users", t("Users")]].map(([id, label], i) => `<button role="tab" id="tab-${id}" data-tab="${id}" aria-controls="panel" aria-selected="${!i}"${i ? ' tabindex="-1"' : ""}>${t(label)} <span></span></button>`).join("")}</div>
<div class="admin-tools"><label class="field admin-trade"><span class="sr">${t("Category")}</span><select id="admin-trade"><option value="">${t("All categories")}</option>${Object.keys(CATEGORIES).map((c) => `<option value="${esc(c)}">${esc(trade(c))}</option>`).join("")}</select></label><label class="admin-search"><span class="sr">${t("Filter this list")}</span>${icon("search")}<input type="search" placeholder="${t("Filter this list…")}" autocomplete="off"></label></div></div><p class="admin-count" role="status"></p><div id="panel" role="tabpanel" aria-labelledby="tab-businesses" tabindex="0"></div></div></div>` }
});
