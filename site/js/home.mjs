import { t } from "./i18n.mjs";
// Walking the street: ordinary horizontal scrolling, with a caption that follows the shop you stop at.
const row = document.querySelector(".walk-row");
const card = document.querySelector(".walk-card");
const idle = card.innerHTML;
const steps = document.querySelector(".walk-steps");
const shops = [...row.querySelectorAll(".shop")];
let chosen = null;

function choose(shop) {
  if (shop === chosen) return;
  chosen?.classList.remove("on");
  chosen = shop;
  shop?.classList.add("on");
  row.classList.toggle("choosing", Boolean(shop));
  if (!shop) { card.innerHTML = idle; return; }
  const [name, detail] = [document.createElement("b"), document.createElement("span")];
  name.textContent = shop.querySelector("b").textContent;
  detail.textContent = shop.dataset.names ? `${shop.dataset.count}: ${shop.dataset.names}` : t("Nobody has opened here yet. The first spot is free.");
  card.replaceChildren(name, detail);
}
row.addEventListener("pointerover", (e) => { if (e.pointerType === "mouse") choose(e.target.closest(".shop")); });
row.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") choose(null); });
row.addEventListener("focusin", (e) => { if (e.target.matches(":focus-visible")) choose(e.target.closest(".shop")); });
row.addEventListener("focusout", () => choose(null));
document.addEventListener("keydown", (e) => { if (e.key === "Escape") choose(null); });

const [back, on] = steps.children;
const edges = () => {
  steps.hidden = row.scrollWidth <= row.clientWidth + 1;
  back.disabled = row.scrollLeft < 4;
  on.disabled = row.scrollLeft > row.scrollWidth - row.clientWidth - 4;
};
steps.addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (button) row.scrollBy({ left: button.dataset.walk * row.clientWidth * 0.7, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
});
// On a touch screen there is no pointing at a shop, so the one nearest the middle speaks.
const touch = matchMedia("(hover: none)");
let ticking = false;
row.addEventListener("scroll", () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    edges();
    if (!touch.matches) return;
    const middle = innerWidth / 2;
    choose(shops.find((s) => { const r = s.getBoundingClientRect(); return r.left <= middle && r.right >= middle; }) || chosen);
  });
}, { passive: true });
addEventListener("resize", edges);
edges();
