import { CATEGORIES, at, categoryPath, esc, icon, t, trade, tradeBuilding, tradeIcon, tradeStreet } from "./js/view.mjs";

const SITE = "GrowCommunityBiz";
/** Set SITE_URL for a custom domain; on Vercel the production domain is picked up automatically. */
export const siteUrl = () => (process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) || "").replace(/\/$/, "");
export const jsonLd = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;

export const mark = `<svg class="mark" viewBox="0 0 32 32" aria-hidden="true"><path d="M3 29V13l7-6 7 6v16M17 29V4h12v25M1 29h30M8 29v-8h4v8M21 9h4M21 14h4M21 19h4"/></svg>`;


/** Opening of an inner page. The directory passes its trade ("" for all) and gets the street under the headline. */
export const pageTop = (inner, chosen) => `<header class="page-top${chosen === undefined ? "" : " directory-top"}"><div class="wrap">${inner}${chosen === undefined ? "" : tradeStreet(chosen, 7)}</div></header>`;

const NAV = [["/businesses", "Discover"], ["/posts", "Community"], ["/about", "About"]];
/** The same page in the other language, named in that language. ui.mjs adds the current filters to the link. */
const languageLink = (path) => (at() ? `<a class="lang" href="${path}" lang="en" hreflang="en" data-lang>English</a>` : `<a class="lang" href="/gu${path === "/" ? "" : path}" lang="gu" hreflang="gu" data-lang>ગુજરાતી</a>`);

const header = (path) => {
  const current = (href) => (path === href ? ' aria-current="page"' : "");
  return `<a class="skip" href="#main">${t("Skip to content")}</a>
<header class="top"><div class="wrap top-in">
<a class="brand" href="${at() || "/"}" aria-label="${t("GrowCommunityBiz home")}" translate="no">${mark}<span>GrowCommunity<i>Biz</i></span></a>
${languageLink(path || "/")}
<button class="menu-btn" type="button" aria-expanded="false" aria-controls="nav">${icon("menu")}${icon("close")}<span class="sr">${t("Menu")}</span></button>
<nav id="nav" class="nav" aria-label="${t("Main")}"><ul>${NAV.map(([href, label]) => `<li><a href="${at()}${href}"${current(href)}>${t(label)}</a>${href === "/businesses" ? `<button class="trades-btn" type="button" aria-expanded="false" aria-controls="trades" aria-label="${t("Trades")}">${icon("down")}</button>` : ""}</li>`).join("")}</ul>
<ul class="nav-account"><li class="if-out"><a href="${at()}/login"${current("/login")}>${t("Sign in")}</a></li><li class="if-admin"><a href="${at()}/admin"${current("/admin")}>${t("Admin")}</a></li><li class="if-in"><a href="${at()}/profile"${current("/profile")}>${t("Your account")}</a></li><li class="if-in"><button type="button" data-sign-out>${t("Sign out")}</button></li>
<li><a class="btn btn-small" href="${at()}/manage-business">${t("List your business")} ${icon("arrow")}</a></li></ul></nav></div>
<div class="trades" id="trades"><div class="trades-in"><div class="wrap"><div><p class="trades-lead">${t("What are you after?")}</p><a class="text-link" href="${at()}/businesses">${t("See every business")} ${icon("arrow")}</a></div>
<ul>${Object.keys(CATEGORIES).map((c) => `<li><a href="${categoryPath(c)}" data-trade="${esc(c)}">${tradeIcon(c)}<span>${esc(trade(c))}</span></a></li>`).join("")}</ul>
<div class="trades-art">${tradeBuilding("Food & Restaurant")}</div></div></div></div></header>`;
};

const footer = () => `<footer class="foot"><div class="wrap">
<div class="foot-grid"><div class="foot-about"><p class="foot-lede">${t("A directory of local businesses, and the people behind them.")}</p>
<a class="text-link" href="mailto:krishs0105@gmail.com">krishs0105@gmail.com</a></div>
<nav aria-label="${t("Discover")}"><h2>${t("Discover")}</h2><ul><li><a href="${at()}/businesses">${t("All businesses")}</a></li><li><a href="${at() || "/"}#categories">${t("Categories")}</a></li><li><a href="${at()}/businesses?sort=name">${t("A to Z")}</a></li></ul></nav>
<nav aria-label="${t("Community")}"><h2>${t("Community")}</h2><ul><li><a href="${at()}/posts">${t("Latest posts")}</a></li><li><a href="${at()}/about">${t("About")}</a></li><li><a href="${at()}/about#people">${t("The people")}</a></li></ul></nav>
<nav aria-label="${t("Your account")}"><h2>${t("Your account")}</h2><ul><li><a href="${at()}/manage-business">${t("List your business")}</a></li><li class="if-out"><a href="${at()}/login">${t("Sign in")}</a></li><li class="if-out"><a href="${at()}/signup">${t("Create an account")}</a></li><li class="if-in"><a href="${at()}/profile">${t("Your account")}</a></li></ul></nav></div>
<div class="foot-cq"><p class="foot-mark" aria-hidden="true" translate="no">GrowCommunity<i>Biz</i></p></div></div>
<div class="foot-base"><div class="wrap"><p>${t("© 2026 GrowCommunityBiz. All rights reserved.")}</p><p>${t("Designed and developed by {name}", { name: '<a href="https://www.linkedin.com/in/krish-soni-6b408a320" rel="noopener">Krish Soni</a>' })}</p><p><a href="${at()}/about#credits">${t("Photo credits")}</a></p>
<ul><li><a href="https://www.linkedin.com/in/krish-soni-6b408a320" rel="noopener" aria-label="${t("LinkedIn")}">${icon("linkedin")}</a></li><li><a href="https://github.com/krish100s" rel="noopener" aria-label="GitHub">${icon("github")}</a></li></ul></div></div></footer>`;

/**
 * Full HTML document. `path` is the canonical path; `noindex` keeps thin, filtered and private pages out of search.
 * `app` pages load the Firebase config; public pages never do.
 */
export function page({ title, description = "", path: address, body, head = "", script = "", noindex = false, app = false, image = "", bare = false, bodyClass = "" }) {
  const base = siteUrl();
  // Callers pass the address with or without its language; from here on `path` is the English one.
  const path = address && (address.replace(/^\/gu(?=\/|$)/, "") || "/");
  const inEnglish = base + path, inGujarati = `${base}/gu${path === "/" ? "" : path}`;
  const own = at() ? inGujarati : inEnglish;
  const fullTitle = title.includes(SITE) ? title : `${title} | ${SITE}`;
  const share = image || (base ? `${base}/images/share.jpg` : "");
  return `<!DOCTYPE html>
<html lang="${at() ? "gu" : "en-IN"}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(fullTitle)}</title>
${description ? `<meta name="description" content="${esc(description)}">` : ""}
${noindex ? '<meta name="robots" content="noindex, follow">' : base && path ? `<link rel="canonical" href="${esc(own)}"><link rel="alternate" hreflang="en" href="${esc(inEnglish)}"><link rel="alternate" hreflang="gu" href="${esc(inGujarati)}"><link rel="alternate" hreflang="x-default" href="${esc(inEnglish)}">` : ""}
<meta property="og:site_name" content="${SITE}"><meta property="og:type" content="website"><meta property="og:title" content="${esc(fullTitle)}">
${description ? `<meta property="og:description" content="${esc(description)}">` : ""}${base && path ? `<meta property="og:url" content="${esc(own)}"><meta property="og:locale" content="${at() ? "gu_IN" : "en_IN"}">` : ""}${share ? `<meta property="og:image" content="${esc(share)}">` : ""}
<meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#0C5C45">
<link rel="icon" href="/images/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/images/apple-touch-icon.png"><link rel="manifest" href="/site.webmanifest">
${(at() ? ["noto-serif-gujarati", "noto-sans-gujarati"] : ["newsreader", "manrope"]).map((font) => `<link rel="preload" href="/fonts/${font}.woff2" as="font" type="font/woff2" crossorigin>`).join("")}
<link rel="stylesheet" href="/css/site.css">${app ? '<link rel="stylesheet" href="/css/app.css">' : ""}
<script>document.documentElement.classList.add("js");try{var d=document.documentElement,s=JSON.parse(localStorage.getItem("gcb-session"));if(s){d.classList.add("signed-in");if(s.admin)d.classList.add("is-admin")}d.classList.add("motion");setTimeout(function(){window.gcbReady||d.classList.remove("motion")},3000);if(!localStorage.getItem("gcb-seen")){d.classList.add("first-visit");localStorage.setItem("gcb-seen","1")}}catch(e){}</script>
<script>addEventListener("pagereveal",function(e){if(!e.viewTransition||!window.navigation||!navigation.activation||!navigation.activation.from)return;e.viewTransition.ready.catch(function(){});var from=new URL(navigation.activation.from.url).pathname;if(!/^(\\/gu)?\\/businesses\\/./.test(from))return;var a=document.querySelector('.biz-name a[href="'+from+'"]');if(!a)return;var m=a.closest(".biz").querySelector(".biz-media");m.style.viewTransitionName="listing";e.viewTransition.finished.then(function(){m.style.viewTransitionName=""})})</script>
${head}
</head>
<body${bodyClass || app ? ` class="${bodyClass || "is-app"}"` : ""}>
${bare ? `<a class="skip" href="#main">${t("Skip to content")}</a><nav class="lang-nav" aria-label="${t("Language")}">${languageLink(path)}</nav>` : header(path)}
<main id="main" tabindex="-1">${body}</main>
${bare ? "" : footer()}
<div class="toasts" role="status" aria-live="polite"></div>
${app ? '<script src="/js/firebase-config.js"></script>' : ""}<script type="module" src="/js/ui.mjs"></script>${script ? `<script type="module" src="/js/${script}.mjs"></script>` : ""}
</body>
</html>`;
}
