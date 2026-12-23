import { t } from "./i18n.mjs";
// The share picture is only drawn for people who ask for it.
document.querySelector("[data-share]").addEventListener("click", async (e) => {
  const b = JSON.parse(e.currentTarget.dataset.share);
  const { openShare } = await import("./share.mjs");
  openShare(b, document.querySelector("link[rel=canonical]")?.href || location.href);
});

// Photos sit in a scroll-snapping strip, so touch gets native swipe and momentum.
const box = document.querySelector(".lightbox");
if (box) {
  const strip = box.querySelector(".strip");
  const count = strip.children.length;
  const index = () => Math.round(strip.scrollLeft / strip.clientWidth);
  const go = (i, behavior) => strip.scrollTo({ left: Math.max(0, Math.min(count - 1, i)) * strip.clientWidth, behavior });
  const label = () => {
    box.querySelector("p").textContent = t("{n} of {all}", { n: index() + 1, all: count });
    for (const b of box.querySelectorAll("[data-step]")) b.disabled = index() + Number(b.dataset.step) < 0 || index() + Number(b.dataset.step) >= count;
  };
  for (const button of document.querySelectorAll("[data-photo]")) button.addEventListener("click", () => { box.showModal(); go(Number(button.dataset.photo), "instant"); label(); });
  for (const button of box.querySelectorAll("[data-step]")) { button.hidden = count < 2; button.addEventListener("click", () => go(index() + Number(button.dataset.step), "smooth")); }
  strip.addEventListener("scroll", label, { passive: true });
  box.querySelector("[data-close]").addEventListener("click", () => box.close());
  box.addEventListener("keydown", (e) => { const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (step) { e.preventDefault(); go(index() + step, "instant"); } });
}
