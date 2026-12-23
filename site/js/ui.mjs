// Loaded on every page: navigation, sign-out, toasts and the confirm dialog.
import { icon, esc, shopfront, tradeBuilding } from "./view.mjs";
import { t, at } from "./i18n.mjs";

export function toast(message, type = "") {
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.innerHTML = `${icon(type === "error" ? "alert" : "check")}<span>${esc(message)}</span>`;
  document.querySelector(".toasts").append(el);
  setTimeout(() => { el.classList.add("leaving"); setTimeout(() => el.remove(), 260); }, type === "error" ? 8000 : 4500);
}

/** A toast for the next page. */
export const flash = (message) => sessionStorage.setItem("gcb-flash", message);
const waiting = sessionStorage.getItem("gcb-flash");
if (waiting) { sessionStorage.removeItem("gcb-flash"); toast(waiting); }

/** Resolves true when the person confirms. Escape and Cancel resolve false. */
export function confirmAction({ title, text, action }) {
  const dialog = document.createElement("dialog");
  dialog.className = "confirm";
  dialog.setAttribute("aria-labelledby", "confirm-title");
  dialog.innerHTML = `<form method="dialog"><h2 id="confirm-title">${esc(title)}</h2><p>${esc(text)}</p><div class="row"><button class="btn btn-line" value="" autofocus>${t("Cancel")}</button><button class="btn btn-danger" value="yes">${esc(action)}</button></div></form>`;
  document.body.append(dialog);
  dialog.showModal();
  return new Promise((resolve) => dialog.addEventListener("close", () => { resolve(dialog.returnValue === "yes"); dialog.remove(); }, { once: true }));
}

/** Presentation hint for the header only. Access is always checked by Firebase. */
export function rememberSession(session) {
  if (session) localStorage.setItem("gcb-session", JSON.stringify(session));
  else localStorage.removeItem("gcb-session");
  document.documentElement.classList.toggle("signed-in", Boolean(session));
  document.documentElement.classList.toggle("is-admin", Boolean(session?.admin));
}

const button = document.querySelector(".menu-btn");
const nav = document.getElementById("nav");
if (button) {
  const setMenu = (open) => {
    nav.classList.toggle("open", open);
    document.documentElement.classList.toggle("menu-open", open);
    button.setAttribute("aria-expanded", open);
    for (const el of document.querySelectorAll("main, footer")) el.inert = open;
  };
  button.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && nav.classList.contains("open")) { setMenu(false); button.focus(); } });
  matchMedia("(min-width: 900px)").addEventListener("change", () => setMenu(false));
}

// The language link keeps the filters and the listing you are looking at.
for (const link of document.querySelectorAll("[data-lang]")) link.addEventListener("click", () => {
  link.search = location.search;
  link.hash = location.hash;
});

document.querySelector("[data-sign-out]")?.addEventListener("click", async () => {
  try {
    if (!window.FIREBASE_CONFIG) await new Promise((resolve, reject) => {
      const script = Object.assign(document.createElement("script"), { src: "/js/firebase-config.js", onload: resolve, onerror: reject });
      document.head.append(script);
    });
    const { auth, signOut } = await import("./firebase.mjs");
    await signOut(auth);
    rememberSession(null);
    location.href = at() || "/";
  } catch { toast(t("Sign-out didn’t go through. Check your connection and try again."), "error"); }
});

// The trades menu rolls down like an awning. Hover opens it for a mouse, the button for everyone else.
const trades = document.querySelector(".trades");
if (trades) {
  const opener = document.querySelector(".trades-btn");
  const art = trades.querySelector(".trades-art");
  let timer;
  const set = (open) => { clearTimeout(timer); trades.classList.toggle("open", open); opener.setAttribute("aria-expanded", open); };
  const later = (open, ms) => (e) => { if (e.pointerType !== "mouse") return; clearTimeout(timer); timer = setTimeout(set, ms, open); };
  opener.addEventListener("click", () => set(opener.getAttribute("aria-expanded") !== "true"));
  for (const el of [opener.parentElement, trades]) { el.addEventListener("pointerenter", later(true, 90)); el.addEventListener("pointerleave", later(false, 220)); }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && trades.classList.contains("open")) { set(false); opener.focus(); } });
  // The panel sits after the bar in the page, so Tab is led into it from its button and back out again.
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Tab" || !trades.classList.contains("open")) return;
    const links = [...trades.querySelectorAll("a")];
    const from = document.activeElement;
    const to = from === opener && !e.shiftKey ? links[0]
      : from === links[0] && e.shiftKey ? opener
      : from === links.at(-1) && !e.shiftKey ? opener.closest("li").nextElementSibling.querySelector("a") : null;
    if (to) { e.preventDefault(); to.focus(); }
  });
  document.addEventListener("focusin", (e) => { if (!trades.contains(e.target) && !opener.parentElement.contains(e.target)) set(false); });
  document.addEventListener("pointerdown", (e) => { if (!e.target.closest(".top")) set(false); });
  const show = (e) => { const name = e.target.closest("li a")?.dataset.trade; if (name && name !== art.dataset.name) { art.dataset.name = name; art.innerHTML = tradeBuilding(name); } };
  trades.addEventListener("pointerover", show);
  trades.addEventListener("focusin", show);
}

// Motion. Everything is visible by default; the "motion" class on <html> is what hides things before they arrive.
window.gcbReady = true;
const arrive = new IntersectionObserver((entries) => {
  for (const [i, e] of entries.filter((entry) => entry.isIntersecting).entries()) {
    e.target.style.setProperty("--d", `${Math.min(i, 5) * 70}ms`);
    e.target.classList.add("in");
    arrive.unobserve(e.target);
  }
}, { rootMargin: "0px 0px -12% 0px" });
export const watch = (root = document) => { for (const el of root.querySelectorAll(".rise, [data-rise], .shops-night, .street")) arrive.observe(el); };
watch();

// The picture you click becomes the picture on the profile; the shop you click becomes the one at the top of its trade.
document.addEventListener("click", (e) => {
  const shop = e.target.closest("a.shop");
  if (shop && !e.metaKey && !e.ctrlKey) {
    for (const el of document.querySelectorAll(".shop .art")) el.style.viewTransitionName = "none";
    shop.querySelector(".art").style.viewTransitionName = "trade";
  }
  const media = e.target.closest(".biz-name a")?.closest(".biz").querySelector(".biz-media");
  if (!media || e.metaKey || e.ctrlKey) return;
  for (const el of document.querySelectorAll(".biz-media")) el.style.viewTransitionName = "";
  media.style.viewTransitionName = "listing";
});

// A photo that no longer loads gives way to the drawn shopfront instead of a broken frame.
const stand = (img) => {
  const biz = img.closest(".biz"), link = biz?.querySelector(".biz-name a");
  if (link && img.closest(".biz-media")) img.outerHTML = shopfront(link.textContent, biz.dataset.trade, link.pathname.split("-").pop());
  else img.closest(".post-media, .gallery button, .own-art")?.classList.add("lost-photo");
};
document.addEventListener("error", (e) => { if (e.target.tagName === "IMG") stand(e.target); }, true);
for (const img of document.images) if (img.complete && !img.naturalWidth && img.currentSrc) stand(img);

addEventListener("offline", () => toast(t("You’re offline. Anything you save now won’t go through until you’re back."), "error"));
addEventListener("online", () => toast(t("Back online.")));

// The header steps aside while reading down and returns on the way up.
const bar = document.querySelector(".top");
if (bar) {
  let last = scrollY;
  addEventListener("scroll", () => {
    const y = Math.max(0, scrollY);
    if (Math.abs(y - last) < 6) return;
    bar.classList.toggle("away", y > last && y > 240 && !bar.contains(document.activeElement) && !trades?.classList.contains("open"));
    bar.classList.toggle("off-top", y > 8);
    last = y;
  }, { passive: true });
  bar.addEventListener("focusin", () => bar.classList.remove("away"));
}

// Search suggestions, built from the same list the plain datalist offers without scripts.
const q = document.querySelector(".search input[list]");
if (q) {
  const all = [...q.list.options].map((o) => o.value);
  const box = Object.assign(document.createElement("ul"), { className: "suggest", id: "suggest", hidden: true });
  box.setAttribute("role", "listbox");
  box.setAttribute("aria-label", t("Suggestions"));
  q.removeAttribute("list");
  q.closest(".search").append(box);
  for (const [k, v] of Object.entries({ role: "combobox", "aria-autocomplete": "list", "aria-expanded": "false", "aria-controls": "suggest" })) q.setAttribute(k, v);
  const past = () => { try { return JSON.parse(localStorage.getItem("gcb-searches")) || []; } catch { return []; } };
  q.form.addEventListener("submit", () => {
    const value = q.value.trim();
    try { if (value) localStorage.setItem("gcb-searches", JSON.stringify([value, ...past().filter((v) => v.toLowerCase() !== value.toLowerCase())].slice(0, 5))); } catch { /* private window: nothing to remember */ }
  });
  let at = -1;
  const close = () => { box.hidden = true; at = -1; q.setAttribute("aria-expanded", "false"); q.removeAttribute("aria-activedescendant"); };
  const open = () => {
    const words = q.value.trim().toLowerCase();
    const starts = (v) => v.toLowerCase().split(/[\s&]+/).some((w) => w.startsWith(words)) || v.toLowerCase().startsWith(words);
    const hits = words ? [...new Set(all)].filter((v) => v.toLowerCase().includes(words) && v.toLowerCase() !== words).sort((a, b) => starts(b) - starts(a)).slice(0, 6) : past();
    if (!hits.length) return close();
    at = -1;
    box.innerHTML = hits.map((v, i) => `<li role="option" id="s${i}" aria-selected="false">${icon("search")}<span>${esc(v)}</span></li>`).join("") + (words ? "" : `<li role="option" id="s${hits.length}" aria-selected="false" data-forget>${t("Clear recent searches")}</li>`);
    box.setAttribute("aria-label", words ? t("Suggestions") : t("Recent searches"));
    box.hidden = false;
    q.setAttribute("aria-expanded", "true");
  };
  const pick = (li) => { if ("forget" in li.dataset) { localStorage.removeItem("gcb-searches"); return close(); } q.value = li.textContent; close(); q.form.requestSubmit(); };
  q.addEventListener("input", open);
  q.addEventListener("click", open);
  q.addEventListener("blur", close);
  q.addEventListener("keydown", (e) => {
    if (box.hidden) return;
    const move = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (move) {
      e.preventDefault();
      at = at < 0 && move < 0 ? box.children.length - 1 : (at + move + box.children.length) % box.children.length;
      [...box.children].forEach((li, i) => li.setAttribute("aria-selected", i === at));
      q.setAttribute("aria-activedescendant", `s${at}`);
    } else if (e.key === "Escape") { e.preventDefault(); close(); } else if (e.key === "Enter" && at >= 0) { e.preventDefault(); pick(box.children[at]); }
  });
  box.addEventListener("pointerdown", (e) => { e.preventDefault(); const li = e.target.closest("li"); if (li) pick(li); });
}

// t("More") menus on account pages: a native disclosure that also closes the way a menu should.
export const more = (label, items) => `<details class="more"><summary aria-label="${esc(label)}">${t("More")}${icon("down")}</summary><div>${items}</div></details>`;
const closeMore = (keep) => { for (const d of document.querySelectorAll(".more[open]")) if (d !== keep) d.open = false; };
document.addEventListener("pointerdown", (e) => closeMore(e.target.closest(".more")));
document.addEventListener("click", (e) => { if (e.target.closest(".more > div :is(a, button)")) closeMore(); });
document.addEventListener("focusin", (e) => closeMore(e.target.closest(".more")));
document.addEventListener("keydown", (e) => { const open = e.key === "Escape" && document.querySelector(".more[open]"); if (open) { open.open = false; open.firstElementChild.focus(); } });
