// Server-rendered public pages: home, directory, business profiles, community feed, sitemap and robots.
import { listBusinesses, getBusiness, listPosts, postsFor } from "../site/data.mjs";
import { search } from "../site/search.mjs";
import { page, jsonLd, siteUrl, pageTop } from "../site/layout.mjs";
import { inLanguage } from "../site/language.mjs";
import { CATEGORIES, t, at, trade, icon, esc, safeUrl, safeEmail, digits, clip, plainText, businessPath, categoryPath, titleCase, picture, building, facade, scene, fixture, widthOf, shops, tradeBuilding, tradeStreet, tradeIcon, title, businessCard, openPlot, postCard } from "../site/js/view.mjs";

// Two shops, an unlet plot, and the rest of the row.
const EMPTY_ROW = [["Photography", "Photography", "e1"], ["Travel & Tourism", "Travel & Tourism", "e2"], null];
const PER_PAGE = 12; // divides evenly into two, three and four columns
const POSTS_PER_PAGE = 10;
const place = (b) => titleCase(b.location);
const businesses = (n) => t(n === 1 ? "{n} business" : "{n} businesses", { n: n.toLocaleString("en-IN") });
const options = (items, selected, all) => `<option value="">${all}</option>${items.map((v) => `<option${v === selected ? " selected" : ""}>${esc(v)}</option>`).join("")}`;
// Browsers that style the list show the drawing; the rest keep the text.
const tradeOptions = (selected) => `<option value="">${t("All categories")}</option>${Object.keys(CATEGORIES).map((c) => `<option value="${esc(c)}"${c === selected ? " selected" : ""}>${tradeIcon(c)}${esc(trade(c))}</option>`).join("")}`;
const places = (all) => [...new Set(all.map(place).filter(Boolean))].sort((a, b) => a.localeCompare(b));
const crumbs = (items) => jsonLd({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: siteUrl() + (path === "/" ? at() || "/" : path) })) });

const suggestions = (all) => `<datalist id="suggestions">${[...Object.keys(CATEGORIES).filter((c) => c !== "Other").map(trade), ...places(all), ...all.slice(0, 60).map((b) => b.businessName)].map((v) => `<option value="${esc(v)}">`).join("")}</datalist>`;

function searchForm(all, { q = "", category = "", location = "" } = {}) {
  const where = places(all);
  return `<form class="search" action="${at()}/businesses" role="search">
<label class="search-q"><span>${t("What are you looking for?")}</span><input type="search" name="q" value="${esc(q)}" placeholder="${t("Name, trade or service…")}" list="suggestions" autocomplete="off" enterkeyhint="search"></label>
<label><span>${t("Category")}</span><select name="category">${tradeOptions(category)}</select></label>
${where.length ? `<label><span>${t("Area")}</span><select name="location">${options(where, location, t("Anywhere"))}</select></label>` : ""}
<button class="btn" type="submit" aria-label="${t("Search")}">${icon("search")}<span>${t("Search")}</span></button>${suggestions(all)}</form>`;
}

/** The photograph as a shop window: the drawn street and the real one share a wall. */
const heroShop = () => {
  const stripes = Array.from({ length: 7 }, (_, i) => `M${40 + i * 48} 92h24l${((i - 3) * 1.2 + 0.6).toFixed(1)} 40h-25z`).join("");
  return `<figure class="hero-shop"><svg class="art" viewBox="0 0 400 146" aria-hidden="true"><path class="wall" d="M10 34h380v112H10z"/><path class="wall" d="M16 24${"q11.5-19 23 0".repeat(16)}v10H16z"/><path class="trim" d="M4 24h392v6H4zM9 30h382v8H9z"/><path d="${Array.from({ length: 47 }, (_, i) => `M${16 + i * 8} 30v8`).join("")}"/><path class="trim" d="M10 48h380v38H10z"/><path d="M10 52h380M10 82h380"/><text class="it" x="200" y="74" font-size="23" text-anchor="middle">${t("Come on in")}</text></svg>
<div class="hero-window"><img src="/images/potter-1040.webp" srcset="/images/potter-480.webp 480w, /images/potter-760.webp 760w, /images/potter-1040.webp 1040w" sizes="(min-width:900px) 28vw, 92vw" width="1040" height="1280" alt="${t("A potter’s hands raising the neck of a clay pot on the wheel")}" fetchpriority="high"></div>
<svg class="art hero-awning" viewBox="0 0 400 146" aria-hidden="true"><g class="awning"><path class="awn" d="M16 92h368l14 40H2z"/><path class="trim" d="${stripes}"/><path class="awn" d="M2 132v4${"q8.25 12 16.5 0".repeat(24)}v-4z"/></g></svg>
<svg class="art" viewBox="0 0 400 34" aria-hidden="true"><path class="wall" d="M10 0h380v34H10z"/><path class="shut" d="M30 0h340v34H30z"/><path d="M44 8h148v18H44zM208 8h148v18H208z"/></svg></figure>`;
};
const stage = (state) => {
  const { w, h, art, vars } = facade(t("Your name here"), "Interior Design", "joining", 1);
  return `<svg class="art stage stage-${state}" viewBox="0 0 ${w} ${h + 1}" style="${vars}" aria-hidden="true">${state === "plot" ? `<path class="dash" d="M20 ${h}V48h${w - 40}v${h - 48}"/><path class="trim" d="M${w / 2 - 62} ${h - 104}h124v46H${w / 2 - 62}z"/><path class="post" d="M${w / 2 - 3} ${h}v-58h6v58z"/><text class="it" x="${w / 2}" y="${h - 75}" font-size="19" text-anchor="middle">${t("Yours?")}</text>` : art}<path d="M0 ${h}h${w}"/></svg>`;
};

async function home() {
  const [all, posts] = await Promise.all([listBusinesses(), listPosts({ limit: 3 }).catch(() => [])]);
  const inside = new Map(Object.keys(CATEGORIES).map((c) => [c, all.filter((b) => (b.category in CATEGORIES ? b.category : "Other") === c)]));
  const recent = all.slice(0, 3);
  // Trades with somebody in them come first; the rest of the street follows.
  const names = Object.keys(CATEGORIES).sort((a, b) => (a === "Other") - (b === "Other") || inside.get(b).length - inside.get(a).length);
  const busiest = names.filter((c) => c !== "Other" && inside.get(c).length).slice(0, 4);
  const count = (c) => (inside.get(c).length ? businesses(inside.get(c).length) : t("Open for the first"));
  const body = `
<section class="hero"><div class="wrap hero-in"><div class="hero-copy">
<h1 class="rise"><span class="ln"><span>${t("Great businesses,")}</span></span> <span class="ln"><span>${t("<em>closer than</em>")}</span></span> <span class="ln"><span>${t("<em>you think.</em>")}</span></span></h1>
<p class="lede">${t("The local directory of independent shops, studios and professionals.")}</p>
<div class="hero-search">${searchForm(all)}${busiest.length ? `<p class="hero-owner">${t("Try {trades}", { trades: busiest.map((c) => `<a href="${categoryPath(c)}">${esc(trade(c))}</a>`).join(", ") })}</p>` : ""}</div></div>
${heroShop()}${tradeStreet("", 7)}</div></section>

<section class="section wrap" aria-labelledby="recent"><div class="section-head">${title("h2", [t("New on"), t("<em>the street.</em>")], ' id="recent"')}
<a class="text-link" href="${at()}/businesses">${t("View all businesses")} ${icon("arrow")}</a></div>
<div class="recent recent-${recent.length}">${recent.map((b, i) => businessCard(b, { lead: i === 0 })).join("")}${recent.length < 3 ? openPlot() : ""}</div></section>

<section class="walk" id="categories" aria-labelledby="index-title"><i class="walk-dusk"></i><i class="walk-night"></i>
<div class="wrap walk-in"><div class="walk-title">${title("h2", [t("Walk the street,"), t("<em>find it by trade.</em>")], ' id="index-title"')}</div>
<p class="walk-card" aria-hidden="true"><b>${t("{n} trades, one street", { n: names.length })}</b><span>${t("Stop at a shop to see who is inside.")}</span></p></div>
<ul class="walk-row">${names.map((c, i) => `<li style="--w:${widthOf(c)}"><a class="shop" href="${categoryPath(c)}" data-count="${esc(count(c))}" data-names="${esc(inside.get(c).slice(0, 3).map((b) => clip(b.businessName, 34)).join(", "))}">${tradeBuilding(c)}<span class="walk-name"><b>${esc(trade(c))}</b> <small>${count(c)}</small></span></a></li>${i % 4 === 3 ? `<li class="walk-gap" aria-hidden="true" style="--w:${i % 8 === 3 ? 44 : 92}">${fixture(i % 8 === 3 ? "lamp" : "tree")}</li>` : ""}`).join("")}
<li class="walk-plot" style="--w:260"><a href="${at()}/manage-business"><span class="plot">${icon("plus")}</span><span class="walk-name"><b>${t("This spot is open")}</b> <small>${t("List your business")}</small></span></a></li></ul>
<div class="wrap walk-foot"><div class="walk-steps" hidden><button type="button" data-walk="-1" aria-label="${t("Walk back")}">${icon("back")}</button><button type="button" data-walk="1" aria-label="${t("Walk on")}">${icon("next")}</button></div>
<details class="walk-index"><summary>${t("See every trade as a list")}</summary><ul>${names.map((c) => `<li><a href="${categoryPath(c)}">${tradeIcon(c)}<span>${esc(trade(c))}</span><small>${inside.get(c).length}</small></a></li>`).join("")}</ul></details></div></section>

<section class="section wrap" aria-labelledby="posts-title"><div class="section-head">${title("h2", [t("Around"), t("<em>the neighbourhood.</em>")], ' id="posts-title"')}<a class="text-link" href="${at()}/posts">${t("Read all posts")} ${icon("arrow")}</a></div>
${posts.length ? `<div class="stories stories-${posts.length}">${posts.map((p, i) => postCard(p, { heading: "h3", excerpt: i ? 110 : 180 })).join("")}</div>` : `<p class="lede">${t("Nothing posted yet. When a listed business shares news, it appears here.")}</p>`}</section>

<section class="how" aria-labelledby="how-title"><div class="wrap">${title("h2", [t("From empty plot"), t("<em>to open door.</em>")], ' id="how-title"')}
<ol class="steps"><li data-rise>${stage("plot")}<h3>${t("Take a spot")}</h3><p>${t("Your name, your trade, your area. A few minutes, and photos can wait.")}</p></li>
<li data-rise>${stage("plan")}<h3>${t("Make it yours")}</h3><p>${t("Say what you do and how to reach you. Your shopfront is drawn as you type.")}</p></li>
<li data-rise>${stage("open")}<h3>${t("Open the door")}</h3><p>${t("Publish, and your page is live. Calls and messages come straight to you.")}</p></li></ol></div></section>

<section class="closing"><div class="wrap">${title("h2", [t("Make your business"), t("<em>part of the</em>"), t("<em>neighbourhood.</em>")])}<div class="closing-act"><p>${t("Introduce your business to the people looking for what you do.")}</p>
<a class="btn btn-light" href="${at()}/manage-business">${t("List your business")} ${icon("arrow")}</a></div></div>
${shops([], { className: "shops-night", count: 9, seed: "night" })}</section>`;

  const base = siteUrl();
  return { html: page({
    title: t("Discover Local Businesses & Services | GrowCommunityBiz"), path: "/", body, script: "home", bodyClass: "home",
    description: t("Find local businesses, explore services and connect with independent professionals. List your business and reach customers through GrowCommunityBiz."),
    head: base && jsonLd({ "@context": "https://schema.org", "@graph": [
      { "@type": "Organization", "@id": `${base}/#org`, name: "GrowCommunityBiz", url: `${base}/`, logo: `${base}/images/apple-touch-icon.png`, email: "krishs0105@gmail.com" },
      { "@type": "WebSite", name: "GrowCommunityBiz", url: `${base}/`, inLanguage: ["en-IN", "gu-IN"], publisher: { "@id": `${base}/#org` } }] })
  }) };
}

async function directory(url) {
  const all = await listBusinesses();
  const get = (key) => (url.searchParams.get(key) || "").trim().slice(0, 100);
  const filters = { q: get("q"), category: Object.hasOwn(CATEGORIES, get("category")) ? get("category") : "", location: get("location") };
  const sort = get("sort") === "name" ? "name" : "";
  const run = ({ q, category, location }) => search(all.filter((b) => (!category || b.category === category) && (!location || place(b) === location)), q);
  const { found, close } = run(filters);
  if (sort) found.sort((a, b) => String(a.businessName).localeCompare(String(b.businessName)));
  const pages = Math.max(1, Math.ceil(found.length / PER_PAGE));
  const current = Math.min(pages, Math.max(1, parseInt(get("page"), 10) || 1));
  const shown = found.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  const link = (change) => {
    const params = new URLSearchParams(Object.entries({ ...filters, sort, page: "", ...change }).filter(([, v]) => v));
    return `${at()}/businesses${params.size ? `?${params}` : ""}`;
  };
  const active = Object.entries(filters).filter(([, v]) => v);
  const shownAs = (key, value) => (key === "category" ? trade(value) : value);

  // Ways out of a dead end, each with the number of businesses it leads to.
  const wider = active.length > 1 ? active.map(([k, v]) => [shownAs(k, v), link({ [k]: "" }), run({ ...filters, [k]: "" }).found.length]).filter(([, , n]) => n) : [];
  const busy = [...new Set(all.map((b) => b.category))].filter((c) => c in CATEGORIES && c !== filters.category).slice(0, 6);
  const listHere = `/manage-business${filters.category ? `?category=${encodeURIComponent(filters.category)}` : ""}`;
  const empty = !all.length
    ? `<div class="empty">${shops(EMPTY_ROW, { count: 5, className: "shops-small" })}<h2>${t("The street is ready")}</h2><p>${t("No businesses are listed yet. Yours can be the first.")}</p><a class="btn" href="${at()}/manage-business">${t("List your business")}</a></div>`
    : `<div class="empty">${shops([[filters.category || t("Closed"), filters.category || "Other", "none"], null, null], { count: 3, className: "shops-small" })}<h2>${filters.q ? t("Nobody here answers to “{q}”", { q: esc(clip(filters.q, 40)) }) : t("Nobody has opened here yet")}</h2>
${wider.length ? `<p>${t("There is more if you widen the search:")}</p><ul class="ways">${wider.map(([v, href, n]) => `<li><a href="${esc(href)}">${t("Without “{name}”", { name: esc(v) })} <small>${businesses(n)}</small></a></li>`).join("")}</ul>` : `<p>${t("Try another word, or look in on a trade that is open:")}</p><ul class="ways">${busy.map((c) => `<li><a href="${categoryPath(c)}">${esc(trade(c))}</a></li>`).join("")}</ul>`}
<div class="row"><a class="btn" href="${at()}/businesses">${t("Show all businesses")}</a><a class="text-link" href="${esc(listHere)}">${t("List a business here")} ${icon("arrow")}</a></div></div>`;
  const few = shown.length > 0 && found.length <= 3;
  const elsewhere = few && active.length ? all.filter((b) => !found.includes(b)).sort((a, b) => (place(b) === place(found[0])) - (place(a) === place(found[0]))).slice(0, 4) : [];

  const body = `${pageTop(filters.category ? `<h1>${esc(trade(filters.category))}</h1>` : title("h1", [t("Every business"), t("<em>on the street.</em>")]), filters.category)}<div class="wrap directory"><div class="filters"><div id="filters">${searchForm(all, filters)}</div><button class="btn btn-line filter-btn" type="button" aria-expanded="false" aria-controls="filters">${icon("filter")}${t("Trade and area")}</button></div>
<div id="results" data-count="${t("{what} found", { what: businesses(found.length) })}"><div class="results-bar"><p><strong>${businesses(found.length)}</strong>${pages > 1 ? t(", page {n} of {all}", { n: current, all: pages }) : ""}</p>
${active.length ? `<ul class="active-filters">${active.map(([k, v]) => `<li><a href="${esc(link({ [k]: "" }))}" aria-label="${t("Remove filter: {name}", { name: esc(shownAs(k, v)) })}">${esc(shownAs(k, v))}${icon("close")}</a></li>`).join("")}<li><a class="clear" href="${at()}/businesses">${t("Clear all")}</a></li></ul>` : ""}
${found.length > 1 ? `<p class="sort">${t("Sort:")} ${sort ? `<a href="${esc(link({ sort: "" }))}">${filters.q ? t("Best match") : t("Newest")}</a> <b>${t("A to Z")}</b>` : `<b>${filters.q ? t("Best match") : t("Newest")}</b> <a href="${esc(link({ sort: "name" }))}">${t("A to Z")}</a>`}</p>` : ""}</div>
${close ? `<p class="near">${t("No exact match for “{q}”. These are close.", { q: esc(filters.q) })}</p>` : ""}
${shown.length ? `<div class="grid${few ? ` grid-few few-${shown.length}` : ""}">${shown.map((b, i) => businessCard(b, { heading: "h2", lead: few, eager: i === 0 })).join("")}${few || (current === pages && shown.length % 4) ? openPlot(filters.category) : ""}</div>` : empty}
${elsewhere.length ? `<section class="elsewhere" aria-labelledby="elsewhere"><h2 id="elsewhere">${t("Elsewhere on the street")}</h2><div class="grid">${elsewhere.map((b) => businessCard(b)).join("")}</div></section>` : ""}
${pages > 1 ? `<nav class="pager" aria-label="${t("Pages")}">${current > 1 ? `<a class="btn btn-line" rel="prev" href="${esc(link({ page: current > 2 ? current - 1 : "" }))}">${t("Previous")}</a>` : ""}${current < pages ? `<a class="btn btn-line" rel="next" href="${esc(link({ page: current + 1 }))}">${t("Next page")}</a>` : ""}</nav>` : ""}</div></div>`;

  // Search, area and sort combinations are endless near-duplicates; a category earns its own indexed page once it has real depth.
  const indexable = !filters.q && !filters.location && !sort && (!filters.category || found.length >= 5);
  const path = link({ page: current > 1 ? current : "" });
  const base = siteUrl();
  return { html: page({
    title: filters.category ? t("{trade} businesses", { trade: trade(filters.category) }) : current > 1 ? t("Local Business Directory, page {n}", { n: current }) : t("Local Business Directory"),
    description: filters.category ? t("Browse local {trade} businesses and contact them directly.", { trade: trade(filters.category).toLowerCase() }) : t("Search local businesses by name, trade or area, see their work and contact them directly."),
    path, noindex: !indexable, body, script: "directory",
    head: base && indexable ? crumbs([[t("Home"), "/"], [t("Businesses"), `${at()}/businesses`]]) + (shown.length ? jsonLd({ "@context": "https://schema.org", "@type": "ItemList", itemListElement: shown.map((b, i) => ({ "@type": "ListItem", position: (current - 1) * PER_PAGE + i + 1, url: base + businessPath(b), name: b.businessName })) }) : "") : ""
  }) };
}

const SCHEMA_TYPES = { "Food & Restaurant": "FoodEstablishment", "Automobile": "AutomotiveBusiness", "Finance": "FinancialService", "Hotel & Hospitality": "LodgingBusiness", "Travel & Tourism": "TravelAgency", "Healthcare": "MedicalBusiness" };

async function profile(id, url) {
  const b = await getBusiness(id);
  if (!b) return notFound(t("This business isn’t listed any more"), t("It may have closed its profile, or the link may be incomplete."));
  const path = businessPath(b);
  if (at() + url.pathname !== path) return { status: 301, location: path };

  const [all, posts] = await Promise.all([listBusinesses().catch(() => []), postsFor(b).catch(() => [])]);
  const related = all.filter((other) => b.category !== "Other" && other.category === b.category && other.id !== b.id).slice(0, 3);
  const phone = digits(b.phone).length >= 7 ? `tel:${String(b.phone).trim().startsWith("+") ? "+" : ""}${digits(b.phone)}` : "";
  const whatsapp = digits(b.whatsapp).length >= 7 ? `https://wa.me/${digits(b.whatsapp)}` : "";
  const email = safeEmail(b.email);
  const website = safeUrl(b.website || b.websiteURL || b.websiteUrl);
  const instagram = safeUrl(b.instagram, "https://www.instagram.com/");
  const linkedin = safeUrl(b.linkedin || b.linkedIn, "https://www.linkedin.com/in/");
  const contacts = [["phone", t("Call"), phone, b.phone], ["whatsapp", t("WhatsApp"), whatsapp, t("Send a message")], ["mail", t("Email"), email && `mailto:${email}`, email], ["globe", t("Website"), website, website.replace(/^https?:\/\/(www\.)?|\/$/g, "")], ["instagram", t("Instagram"), instagram, t("See their work")], ["linkedin", t("LinkedIn"), linkedin, t("Connect")]].filter(([, , href]) => href);
  const photos = (Array.isArray(b.businessImages) ? b.businessImages : []).map((u) => safeUrl(u)).filter(Boolean).slice(0, 6);
  const name = b.businessName || t("Unnamed business");
  const logo = picture(b.logoURL, t("{name} logo", { name }), { width: 96, height: 96, sizes: "96px", className: "profile-logo", eager: true });

  const body = `<article class="profile"><div class="profile-top"><div class="wrap"><nav class="crumbs" aria-label="${t("Breadcrumb")}"><ol><li><a href="${at()}/businesses">${t("Businesses")}</a></li><li><a href="${at()}/businesses?category=${encodeURIComponent(b.category || "Other")}">${esc(trade(b.category))}</a></li><li aria-current="page">${esc(clip(name, 40))}</li></ol></nav>
<header class="profile-head">${logo}<div><h1${name.length > 28 ? ' class="long"' : ""}>${esc(name)}</h1><p class="biz-meta"><span>${esc(trade(b.category))}</span>${place(b) ? `<span>${esc(place(b))}</span>` : ""}</p></div>
<button class="btn btn-line" type="button" data-share="${esc(JSON.stringify({ id: b.id, businessName: name, category: b.category, location: place(b) }))}">${icon("share")}${t("Share")}</button></header></div></div>
<div class="wrap"><div class="gallery gallery-${photos.length}">${photos.length ? photos.map((u, i) => `<button type="button" data-photo="${i}" aria-label="${t("Open photo {n} of {all}", { n: i + 1, all: photos.length })}">${picture(u, t("{name}, photo {n}", { name, n: i + 1 }), { sizes: i ? "(min-width:900px) 30vw, 50vw" : "(min-width:900px) 62vw, 100vw", eager: !i })}</button>`).join("") : scene(name, b.category, b.id)}</div>
<div class="profile-grid"><section aria-labelledby="about-title"><h2 id="about-title">${t("About|business")}</h2>${b.description ? `<div class="prose prose-lead">${String(b.description).trim().split(/\n\s*\n/).map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("")}</div>` : `<p class="quiet">${t("{name} hasn’t written an introduction yet.", { name: esc(name) })}</p>`}</section>
<aside class="contact" aria-labelledby="contact-title"><h2 id="contact-title">${t("Get in touch")}</h2>${contacts.length ? `<ul>${contacts.map(([i, label, href, text], at) => `<li><a${at ? "" : ' class="first"'} href="${esc(href)}"${/^http/.test(href) ? ' target="_blank" rel="noopener nofollow ugc"' : ""}>${icon(i)}<span><b>${label}</b><small>${esc(text)}</small></span></a></li>`).join("")}</ul>` : `<p class="quiet">${t("No contact details added yet.")}</p>`}
${place(b) ? `<p class="contact-place"><a href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(place(b))}" target="_blank" rel="noopener">${icon("pin")}<span><b>${esc(place(b))}</b><small>${t("See the area on a map")}</small></span></a></p>` : ""}<p class="contact-owner">${t("Is this your business?")} <a href="${at()}/manage-business?id=${esc(b.id)}">${t("Update this profile")}</a></p></aside></div>
${posts.length ? `<section class="profile-posts" aria-labelledby="news-title"><h2 id="news-title">${t("Latest from {name}", { name: esc(name) })}</h2><div class="stories stories-row">${posts.slice(0, 6).map((p) => postCard(p, { attribution: false })).join("")}</div></section>` : ""}
${related.length ? `<section class="profile-related" aria-labelledby="related-title"><h2 id="related-title">${t("More in {trade}", { trade: esc(trade(b.category)) })}</h2><div class="grid">${related.map((r) => businessCard(r)).join("")}</div></section>` : ""}</div></article>
${phone || whatsapp || email ? `<div class="contact-bar">${contacts.slice(0, 2).filter(([i]) => i !== "globe").map(([i, label, href]) => `<a class="btn${i === "phone" ? "" : " btn-line"}" href="${esc(href)}">${icon(i)}${label}</a>`).join("")}</div>` : ""}
${photos.length ? `<dialog class="lightbox" aria-label="${t("Photos of {name}", { name: esc(name) })}"><button type="button" data-close aria-label="${t("Close photos")}">${icon("close")}</button><button type="button" data-step="-1" aria-label="${t("Previous photo")}">${icon("back")}</button><div class="strip">${photos.map((u, i) => `<div>${picture(u, t("{name}, photo {n}", { name, n: i + 1 }))}</div>`).join("")}</div><button type="button" data-step="1" aria-label="${t("Next photo")}">${icon("next")}</button><p aria-live="polite"></p></dialog>` : ""}`;

  const base = siteUrl();
  const image = photos[0] || safeUrl(b.logoURL);
  const share = image.replace(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)/, "$1f_jpg,q_auto,c_fill,g_auto,w_1200,h_630/");
  return { html: page({
    title: `${name}${place(b) ? `, ${place(b)}` : ""}`, path, body, script: "profile-public", image: share,
    description: clip(b.description || t("{name}. See the profile and get in touch.", { name: [name, b.category && b.category !== "Other" && trade(b.category).toLowerCase(), place(b)].filter(Boolean).join(", ") }), 155),
    head: base && crumbs([[t("Home"), "/"], [t("Businesses"), `${at()}/businesses`], [name, path]]) + jsonLd({
      "@context": "https://schema.org", "@type": SCHEMA_TYPES[b.category] || "LocalBusiness", "@id": base + path, url: website || base + path, name,
      ...(b.description && { description: clip(b.description, 500) }), ...(image && { image: photos.length ? photos : [image] }), ...(phone && { telephone: phone.slice(4) }), ...(email && { email }),
      ...(place(b) && { address: { "@type": "PostalAddress", addressLocality: place(b) } }), ...((instagram || linkedin) && { sameAs: [instagram, linkedin].filter(Boolean) })
    })
  }) };
}

async function community(url) {
  const cursor = url.searchParams.get("before") || "";
  const before = /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(cursor) ? cursor : "";
  const posts = await listPosts({ limit: POSTS_PER_PAGE + 1, before });
  const shown = posts.slice(0, POSTS_PER_PAGE);
  const body = `${pageTop(`${title("h1", [t("Around"), t("<em>the neighbourhood.</em>")])}<p class="lede">${t("News, offers and everyday stories, straight from the businesses listed here.")}</p>`)}<div class="wrap feed-page">
${shown.length ? `<div class="feed">${shown.map((p) => postCard(p)).join("")}</div>` : `<div class="empty">${shops(EMPTY_ROW, { count: 5, className: "shops-small" })}<h2>${before ? t("That’s everything") : t("Quiet on the street today")}</h2><p>${before ? t("You have reached the first post.") : t("Posts from listed businesses appear here.")}</p><a class="btn" href="${at()}${before ? "/posts" : "/businesses"}">${before ? t("Back to the latest") : t("Browse businesses")}</a></div>`}
${posts.length > POSTS_PER_PAGE ? `<nav class="pager" aria-label="${t("Older posts")}"><a class="btn btn-line" rel="next" href="${at()}/posts?before=${encodeURIComponent(shown.at(-1).createdAt)}">${t("Older posts")}</a></nav>` : ""}
<aside class="feed-cta"><p>${t("Have something to share? Posts are published from your business account.")}</p><a class="text-link" href="${at()}/profile">${t("Write a post")} ${icon("arrow")}</a></aside></div>`;
  return { html: page({ title: t("Community Posts from Local Businesses"), description: t("The latest news, offers and stories from independent local businesses."), path: "/posts", noindex: Boolean(before), body }) };
}

export function notFound(heading = t("There’s nothing at this address"), text = t("The page may have moved, or the link may have a typo.")) {
  return { status: 404, html: page({ title: t("Page not found"), noindex: true, body: `<div class="lost"><div class="wrap"><h1>${heading}</h1><p class="lede">${text}</p><div class="row"><a class="btn" href="${at()}/businesses">${t("Browse businesses")}</a><a class="text-link" href="${at() || "/"}">${t("Go to the homepage")} ${icon("arrow")}</a></div></div>${shops(EMPTY_ROW, { count: 9 })}</div>` }) };
}

async function sitemap() {
  const base = siteUrl();
  const all = await listBusinesses();
  const entries = ["", "/businesses", "/posts", "/about", ...all.map(businessPath)];
  const other = (lang, p) => `<xhtml:link rel="alternate" hreflang="${lang}" href="${esc(base + p)}"/>`;
  return { type: "application/xml", html: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${entries.flatMap((p) => [p || "/", `/gu${p}`].map((own) => `<url><loc>${esc(base + own)}</loc>${other("en", p || "/")}${other("gu", `/gu${p}`)}</url>`)).join("")}</urlset>` };
}
const robots = () => ({ type: "text/plain", html: `User-agent: *\nAllow: /\n${siteUrl() ? `\nSitemap: ${siteUrl()}/sitemap.xml\n` : ""}` });

function route(url) {
  const { pathname } = url;
  if (pathname === "/") return home();
  if (pathname === "/businesses") return directory(url);
  if (pathname === "/posts") return community(url);
  if (pathname === "/sitemap.xml") return sitemap();
  if (pathname === "/robots.txt") return robots();
  // Links shared before profiles had readable addresses.
  if (pathname === "/business-details") return profile(url.searchParams.get("id") || "", url);
  const listing = /^\/businesses\/([^/]+)$/.exec(pathname);
  return listing ? profile(listing[1].split("-").pop(), url) : notFound();
}

async function answer(url) {
  try {
    return await route(url);
  } catch (error) {
    console.error("Page render failed:", error.message);
    return { status: 503, html: page({ title: t("Temporarily unavailable"), noindex: true, body: `<div class="lost"><div class="wrap"><h1>${t("The directory didn’t load")}</h1><p class="lede">${t("We couldn’t reach the listings just now. Please try again in a moment.")}</p><a class="btn" href="">${t("Try again")}</a></div>${shops(EMPTY_ROW, { count: 9 })}</div>` }) };
  }
}

export default async function handler(req, res) {
  const url = new URL(req.url, "http://localhost");
  const gujarati = /^\/gu(\/|$)/.test(url.pathname);
  if (gujarati) url.pathname = url.pathname.slice(3) || "/";
  const { status = 200, html = "", location, type = "text/html" } = await inLanguage(gujarati ? "gu" : "en", () => answer(url));
  res.statusCode = status;
  res.setHeader("content-type", `${type}; charset=utf-8`);
  // Shared cache for a minute, then refreshed in the background: Firestore reads stay flat as traffic grows.
  res.setHeader("cache-control", status === 503 ? "no-store" : "public, max-age=0, s-maxage=60, stale-while-revalidate=300");
  if (status === 503) res.setHeader("retry-after", "30");
  if (location) res.setHeader("location", location);
  res.end(html);
}
