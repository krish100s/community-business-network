// Rendering helpers shared by the server (api/page.mjs, scripts/build.mjs) and the browser.
// Everything that comes from Firestore is untrusted: it goes through esc(), safeUrl() or richText().

export * from "./street.mjs";
import { building, shopfront, widthOf, fixture } from "./street.mjs";
import { t, at, locale } from "./i18n.mjs";
export { t, at };

// name -> object drawn in the shop window (24x24 line art)
export const CATEGORIES = {
  "Education": "M4 6c3-1.5 5.5-1 8 1 2.5-2 5-2.5 8-1v12c-3-1.5-5.5-1-8 1-2.5-2-5-2.5-8-1zM12 7v12",
  "Technology": "M5 6h14v9H5zM3 18h18M10 18l.5-3M14 18l-.5-3",
  "Food & Restaurant": "M5 10h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 11h2a2 2 0 0 1 0 5h-2.5M8.5 7c-1-1.5 1-2 0-3.5M12.5 7c-1-1.5 1-2 0-3.5",
  "Architecture": "M12 4v3M10 9a2 2 0 1 0 4 0 2 2 0 0 0-4 0M11 11 6 20M13 11l5 9M8.5 16h7",
  "Interior Design": "M8 4h8l3 8H5zM12 12v8M8 20h8",
  "Construction": "M4 20V9h16v11M4 13h16M4 17h16M9 9v4M15 9v4M12 13v4M7 17v3M17 17v3",
  "Graphic Design": "M12 3l5 9-3 5h-4l-3-5zM12 3v8M8 20h8M12 11.2a1 1 0 1 0 0 2 1 1 0 0 0 0-2",
  "Photography": "M4 8h4l1.5-2.5h5L16 8h4v11H4zM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7",
  "Digital Marketing": "M4 10v4h3l9 5V5l-9 5zM7 14l1.5 5H11l-1.2-3.6M19 9.5c1 1.5 1 3.5 0 5",
  "Healthcare": "M9.5 5h5v4.5H19v5h-4.5V19h-5v-4.5H5v-5h4.5z",
  "Finance": "M5 7c0-3 14-3 14 0s-14 3-14 0M5 7v5c0 3 14 3 14 0V7M5 12v5c0 3 14 3 14 0v-5",
  "Automobile": "M4 16v-4l2.5-5h11l2.5 5v4zM4 12h16M7 16v2.5M17 16v2.5M7 14h2M15 14h2",
  "Event Management": "M12 4a4.5 5.5 0 0 1 0 11 4.5 5.5 0 0 1 0-11M12 15c-2 2 2 3 0 5.5M11 16h2",
  "Travel & Tourism": "M5 8h14v11H5zM9 8V5h6v3M9 8v11M15 8v11",
  "Hotel & Hospitality": "M4 19v-9M4 16h16v3M20 16v-3H4M6.5 13v-2.5H11V13",
  "Consultancy": "M4 5h11v8H9l-3 3v-3H4zM18 9h2v8h-2v3l-3-3h-4",
  "Other": "M5 9h14l-1 10H6zM9 9c0-6 6-6 6 0"
};

/** A category as people read it. What is stored, linked and compared stays in English. */
export const trade = (c) => (c in CATEGORIES ? t(c) : c || t("Other"));

const ICONS = {
  arrow: "M7 17 17 7M8.5 7H17v8.5", search: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M15.5 15.5 20.5 20.5",
  menu: "M4 8h16M4 16h16", close: "M6 6l12 12M18 6 6 18", back: "M19 12H5M11 6l-6 6 6 6", next: "M5 12h14M13 6l6 6-6 6",
  phone: "M6 4h3.5l1.5 4-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4 1.5V18a2 2 0 0 1-2 2A14 14 0 0 1 4 6a2 2 0 0 1 2-2z",
  whatsapp: "M4 20l1.2-4A8 8 0 1 1 8.2 18.9zM9 8.5c-.5 3 3 6.8 6.3 6.5l.7-1.8-2-1-1 .9a5 5 0 0 1-2.3-2.3l.9-1-.9-2z",
  mail: "M4 6h16v12H4zM4 7l8 6 8-6", pin: "M12 21c4.5-5 7-8 7-11a7 7 0 1 0-14 0c0 3 2.5 6 7 11zM12 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5",
  globe: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M4 12h16M12 4c-5 5-5 11 0 16M12 4c5 5 5 11 0 16",
  instagram: "M8 4h8a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7M16.5 7.5h.01",
  linkedin: "M4.5 4.5h15v15h-15zM8.5 11v5M8.5 8h.01M12 16v-5M12 13c0-2.5 4-2.5 4 0v3",
  github: "M9 20v-3c-4 1-4-2-6-2M15 21v-3.5c0-1 .1-1.5-.5-2 2.5-.3 5-1.3 5-5.5a4 4 0 0 0-1.1-3c.1-.4.5-1.5-.1-3 0 0-1-.3-3.3 1.2a11 11 0 0 0-6 0C6.7 2.7 5.7 3 5.7 3c-.6 1.5-.2 2.6-.1 3A4 4 0 0 0 4.5 9c0 4.2 2.5 5.2 5 5.5-.6.5-.6 1-.5 2V21",
  share: "M12 15V4M8 7.5 12 4l4 3.5M5 12v8h14v-8", check: "M5 12.5l4.5 4.5L19 7.5", alert: "M12 4 3 20h18zM12 10v5M12 17.5h.01",
  eye: "M2.5 12C6 6.5 18 6.5 21.5 12 18 17.5 6 17.5 2.5 12zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5", plus: "M12 5v14M5 12h14",
  down: "M6 9l6 6 6-6",
  filter: "M4 7h16M7 12h10M10 17h4"
};
export const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;

export const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Absolute http(s) URL or "". `base` turns a bare handle ("@name") into a profile URL. */
export function safeUrl(value, base = "") {
  let text = String(value ?? "").trim();
  if (!text) return "";
  if (base && /^@?[\w.-]+$/.test(text) && !/\.(com|in|org|net)$/i.test(text)) text = base + text.replace(/^@/, "");
  else if (!/^[a-z][a-z\d+.-]*:/i.test(text)) text = `https://${text}`;
  try {
    const url = new URL(text);
    return /^https?:$/.test(url.protocol) && url.hostname.includes(".") ? url.href : "";
  } catch { return ""; }
}
export const safeEmail = (value) => (/^[^\s@<>"'?&]+@[^\s@<>"'?&]+\.[^\s@<>"'?&]+$/.test(String(value ?? "").trim()) ? String(value).trim() : "");
export const digits = (value) => String(value ?? "").replace(/\D/g, "");

const ALLOWED = { p: "p", br: "br", strong: "strong", b: "strong", em: "em", i: "em", u: "u", ul: "ul", ol: "ol", li: "li", blockquote: "blockquote", pre: "pre", h1: "h3", h2: "h3", a: "a" };
/** Same allowlist, with headings left as the editor wrote them, so a saved post can be opened again. */
export const EDITOR_TAGS = { ...ALLOWED, h1: "h1", h2: "h2" };
const decode = (text) => text.replace(/&(?:#(\d+)|#x([\da-f]+)|(amp|lt|gt|quot|apos|nbsp));/gi, (m, d, h, n) =>
  n ? { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " }[n.toLowerCase()] : String.fromCodePoint(Math.min(Number(d || parseInt(h, 16)) || 32, 0x10ffff)));

/** Post captions are stored as editor HTML. Rebuilds them from an allowlist: no attribute but a checked href survives. */
export function richText(html, tags = ALLOWED) {
  const open = [];
  let out = "";
  const source = String(html ?? "").replace(/<(script|style)\b[\s\S]*?(<\/\1\s*>|$)/gi, "").replace(/<!--[\s\S]*?(-->|$)/g, "");
  for (const part of source.split(/(<\/?[a-z][^>]*>)/i)) {
    const tag = /^<(\/?)([a-z][a-z\d]*)\b([^>]*)>$/i.exec(part);
    if (!tag) { out += esc(decode(part)); continue; }
    const name = tags[tag[2].toLowerCase()];
    if (!name) continue;
    if (name === "br") { if (!tag[1]) out += "<br>"; continue; }
    if (tag[1]) {
      const at = open.lastIndexOf(name);
      while (at !== -1 && open.length > at) out += `</${open.pop()}>`;
      continue;
    }
    if (name === "a") {
      const href = safeUrl(decode(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag[3])?.slice(1).find(Boolean) || ""));
      if (!href) continue;
      out += `<a href="${esc(href)}" rel="nofollow ugc noopener" target="_blank">`;
    } else out += `<${name}>`;
    open.push(name);
  }
  while (open.length) out += `</${open.pop()}>`;
  return out;
}
export const plainText = (html) => decode(richText(html).replace(/([^\s.!?:;,…>])(?=<\/(p|li|h\d|blockquote)>)/g, "$1.").replace(/<(br|\/p|\/li|\/h\d|\/blockquote|\/pre)>/g, " ").replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
export function clip(text, max) {
  const value = String(text ?? "").replace(/\s+/g, " ").trim();
  return value.length <= max ? value : `${value.slice(0, max).replace(/\s+\S*$/, "")}…`;
}

export const slugify = (name) => String(name ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z\d]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-$/, "");
/** The slug is cosmetic; the trailing Firestore id identifies the listing. */
export const businessPath = (b) => `${at()}/businesses/${[slugify(b.businessName), encodeURIComponent(b.id)].filter(Boolean).join("-")}`;

export const formatDate = (iso) => (iso ? new Intl.DateTimeFormat(locale(), { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(iso)) : "");
export const titleCase = (text) => String(text ?? "").trim().replace(/(^|[\s,/-])(\p{Ll})/gu, (m, a, b) => a + b.toUpperCase());

/** Cloudinary images get resized variants; any other host is used as stored. */
export function picture(url, alt, { sizes = "100vw", width = 1200, height = 900, eager = false, className = "" } = {}) {
  const src = safeUrl(url);
  if (!src) return "";
  const m = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/.exec(src);
  const at = (w) => `${m[1]}f_auto,q_auto,c_limit,w_${w}/${m[2]}`;
  const set = m ? ` srcset="${[400, 800, 1200, 1600].map((w) => `${esc(at(w))} ${w}w`).join(", ")}" sizes="${sizes}"` : "";
  return `<img${className ? ` class="${className}"` : ""} src="${esc(m ? at(800) : src)}"${set} alt="${esc(alt)}" width="${width}" height="${height}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
}

const TRADES = Object.keys(CATEGORIES).filter((c) => c !== "Other");
/** A trade's own building. It is the same one in the street, the menu and at the top of its directory page. */
const FLOORS = [1, 1, 0, 2, 1, 0, 2, 1, 1, 0, 2, 0, 1, 1, 2, 1, 0];
export const tradeBuilding = (c) => building(trade(c), c, c, FLOORS[Object.keys(CATEGORIES).indexOf(c)] ?? 1);
export const categoryPath = (c) => `${at()}/businesses?category=${encodeURIComponent(c)}`;
const between = (i, every) => (i % every === every - 1 ? fixture(i % (2 * every) === every - 1 ? "lamp" : "tree") : "");
/** A street of trades: every shop opens that trade in the directory. The chosen one comes first, lit. */
export const tradeStreet = (current = "", count = 9) => `<nav class="shops" aria-label="${t("Browse by trade")}">${[...new Set([...(current in CATEGORIES ? [current] : []), ...TRADES])].slice(0, count).map((c, i) => `<a class="shop" href="${categoryPath(c)}"${c === current ? ' aria-current="page"' : ""} style="--i:${i};--w:${widthOf(c)}" aria-label="${esc(trade(c))}">${tradeBuilding(c)}</a>${between(i, 4)}`).join("")}</nav>`;
/** A decorative row. `signs` are [name, category, seed]; trades fill the rest. An empty entry leaves a vacant plot. */
export function shops(signs = [], { className = "", count = 9, seed = "row" } = {}) {
  const fill = TRADES.slice(0, count).map((c, i) => [c, c, `${seed}${i}`]);
  return `<div class="shops ${className}" aria-hidden="true">${[...signs, ...fill].slice(0, count).map((s, i) => `<span class="shop${s ? "" : " vacant"}" style="--i:${i};--w:${s ? widthOf(s[1]) : 220}">${s ? building(s[0] in CATEGORIES ? trade(s[0]) : s[0], s[1], s[2], [1, 0, 2, 0, 1, 2, 0, 1, 2][i % 9]) : ""}</span>${s ? between(i, 3) : ""}`).join("")}</div>`;
}

export const tradeIcon = (c) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${CATEGORIES[c] || CATEGORIES.Other}"/></svg>`;
export function cover(b, options) {
  const photo = picture(b.businessImages?.[0], t("{name} in photographs", { name: b.businessName || t("Business") }), options);
  if (photo) return photo;
  const logo = picture(b.logoURL, t("{name} logo", { name: b.businessName || t("Business") }), { ...options, className: "is-logo" });
  return logo || shopfront(b.businessName, b.category, b.id);
}

export function businessCard(b, { heading = "h3", lead = false, eager = false } = {}) {
  const place = titleCase(b.location);
  return `<article class="biz${lead ? " biz-lead" : ""}" data-trade="${esc(b.category)}" data-rise>
<div class="biz-media">${cover(b, { sizes: lead ? "(min-width:900px) 46vw, 100vw" : "(min-width:1100px) 24vw, (min-width:640px) 46vw, 150px", eager })}</div>
<div class="biz-body"><${heading} class="biz-name"><a href="${esc(businessPath(b))}">${esc(b.businessName || t("Unnamed business"))}</a></${heading}>
<p class="biz-meta"><span>${esc(trade(b.category))}</span>${place ? `<span>${esc(place)}</span>` : ""}</p>
${lead && b.description ? `<p class="biz-text">${esc(clip(b.description, 120))}</p>` : ""}</div></article>`;
}

/** Headline whose parts slide up from behind their own baseline when they come into view. */
export const title = (tag, parts, attrs = "") => `<${tag} class="rise"${attrs}>${parts.map((p) => `<span class="ln"><span>${p}</span></span>`).join(" ")}</${tag}>`;

/** An empty plot, never an invented listing: the invitation that keeps a short page company. */
export const openPlot = (c = "") => `<article class="biz biz-open" data-rise><div class="biz-media">${shopfront(t("Your name here"), c || "Other", "plot")}</div>
<div class="biz-body"><h2 class="biz-name"><a href="${at()}/manage-business${c ? `?category=${encodeURIComponent(c)}` : ""}">${t("This spot is open")}</a></h2><p class="biz-text">${c ? t("Run {a} {trade} business nearby? Listing is free and takes a few minutes.", { a: /^[AEIO]/.test(c) ? "an" : "a", trade: esc(trade(c).toLowerCase()) }) : t("Shop, studio or service? Listing is free and takes a few minutes.")}</p></div></article>`;

export function postCard(post, { heading = "h2", excerpt = 0, attribution = true } = {}) {
  const b = post.business;
  const plain = plainText(post.caption);
  const text = excerpt ? `<p>${esc(clip(plain, excerpt))}</p>` : richText(post.caption);
  const name = b?.businessName || t("A local business");
  const image = picture(post.imageURL, t("Posted by {name}", { name }), { sizes: "(min-width:900px) 40vw, 100vw" });
  // One or two plain sentences are set as an announcement; anything longer reads as an article.
  const short = plain.length <= 120 && !/<(h\d|ul|ol|pre|blockquote)/.test(text);
  return `<article class="post${image ? "" : " post-text"}${short ? " post-short" : ""}" data-rise id="post-${esc(post.id)}">${image ? `<div class="post-media"><div class="drift">${image}</div></div>` : ""}
<div class="post-body">${attribution ? `<${heading} class="post-by">${b ? `<a href="${esc(businessPath(b))}">${building(name, b.category, b.id, 1)}<span>${esc(name)}</span></a>` : `<span>${esc(name)}</span>`}</${heading}>` : ""}
<time datetime="${esc(post.createdAt || "")}">${esc(formatDate(post.createdAt))}</time><div class="prose">${text}</div></div></article>`;
}
