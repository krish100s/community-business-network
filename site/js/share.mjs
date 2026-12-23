// Sharing a business: a picture of its shopfront, drawn here from public details, and the ways to send it.
import { facade, icon, esc, titleCase, trade } from "./view.mjs";
import { toast } from "./ui.mjs";
import { t } from "./i18n.mjs";

const W = 1080, H = 1350;

/** 1080 x 1350 PNG of the shopfront with the name above it and the address below. */
export async function shopfrontPicture(b, url) {
  const { art, w, h, ground, colors: c, sign } = facade(b.businessName, b.category, b.id, 1);
  await Promise.all([document.fonts.load("350 90px Newsreader", b.businessName), document.fonts.load("500 32px Manrope", b.businessName)]).catch(() => {});
  const scale = 2.2, x = (W - w * scale) / 2, floor = 1130;
  const css = `*{vector-effect:non-scaling-stroke}svg{fill:none;stroke:#0A3D30;stroke-width:2.4;stroke-linejoin:round}.wall{fill:${c.wall}}.trim{fill:${c.trim}}.awn{fill:${c.awn}}.shut,.leaf{fill:${c.door}}.glass,.room{fill:#FFD774}.leafy{fill:#3F8A63}.pale,.slats{stroke:${c.trim}}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><style>${css}</style><g transform="translate(${x} ${floor - h * scale}) scale(${scale})">${art.replace(/<text.*?<\/text>/g, "")}</g></svg>`;
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const g = canvas.getContext("2d");
  g.fillStyle = ground; g.fillRect(0, 0, W, H);
  g.fillStyle = "#06382B"; g.fillRect(0, floor, W, H - floor);
  g.drawImage(image, 0, 0);
  g.textAlign = "center";
  g.fillStyle = c.letters;
  g.font = `460 ${sign.size * scale}px Newsreader, Georgia, serif`;
  for (const [text, y] of sign.lines) g.fillText(text, W / 2, floor - (h - y) * scale);
  // The name, as large as it fits in one or two lines.
  g.fillStyle = "#13211B";
  let size = 96, lines;
  const wrap = () => { lines = [""]; for (const word of b.businessName.split(/\s+/)) { const next = `${lines.at(-1)} ${word}`.trim(); if (g.measureText(next).width > W - 140 && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = next; } };
  do { g.font = `350 ${size}px Newsreader, Georgia, serif`; wrap(); size -= 4; } while (size > 40 && (lines.length > 2 || lines.some((l) => g.measureText(l).width > W - 140)));
  lines.slice(0, 2).forEach((l, i) => g.fillText(l, W / 2, 130 + i * size * 1.06, W - 120));
  g.font = "500 32px Manrope, sans-serif";
  g.fillText([b.category === "Other" ? "" : trade(b.category), titleCase(b.location)].filter(Boolean).join(", "), W / 2, 130 + (Math.min(lines.length, 2) - 1) * size * 1.06 + 62, W - 120);
  g.fillStyle = "#FFFFFF";
  g.font = "400 46px Newsreader, Georgia, serif"; g.fillText(t("Find us on GrowCommunityBiz"), W / 2, floor + 96);
  g.fillStyle = "#CFE0D2"; g.font = "500 27px Manrope, sans-serif"; g.fillText(url.replace(/^https?:\/\/(www\.)?/, ""), W / 2, floor + 150, W - 120);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No picture"))), "image/png"));
}

export const shareLinks = (b, url) => `<button type="button" class="btn" data-copy="${esc(url)}">${t("Copy link")}</button>
<a class="btn btn-line" href="https://wa.me/?text=${encodeURIComponent(`${b.businessName}\n${url}`)}" target="_blank" rel="noopener">${icon("whatsapp")}${t("WhatsApp")}</a>
<a class="btn btn-line" href="mailto:?subject=${encodeURIComponent(b.businessName)}&body=${encodeURIComponent(url)}">${icon("mail")}${t("Email")}</a>`;

document.addEventListener("click", async (e) => {
  const button = e.target.closest("[data-copy]");
  if (!button) return;
  try {
    await navigator.clipboard.writeText(button.dataset.copy);
    button.textContent = t("Link copied");
    setTimeout(() => { button.textContent = t("Copy link"); }, 2400);
    // Inside an open dialog the page's own message area is out of reach of a screen reader.
    button.closest("dialog")?.querySelector("[role=status]")?.replaceChildren(t("Link copied"));
  } catch { toast(t("Couldn’t copy the link. Copy it from the address bar instead."), "error"); }
});

/** Fills `box` with the picture and a link to save it. Without it, sharing the address still works. */
export async function showPicture(box, b, url) {
  try {
    const src = URL.createObjectURL(await shopfrontPicture(b, url));
    box.innerHTML = `<img src="${src}" width="${W}" height="${H}" alt="${t("Picture of the {name} shopfront with its web address", { name: esc(b.businessName) })}"><a class="text-link" href="${src}" download="${esc(b.businessName.replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").slice(0, 60) || "shopfront")}.png">${t("Save this picture")}</a>`;
  } catch (error) { console.error(error); box.hidden = true; }
}

export function openShare(b, url) {
  const dialog = Object.assign(document.createElement("dialog"), { className: "share" });
  dialog.setAttribute("aria-labelledby", "share-title");
  dialog.innerHTML = `<button type="button" class="share-x" data-close aria-label="${t("Close")}">${icon("close")}</button><div class="share-picture"></div><div class="share-ways"><h2 id="share-title">${t("Share {name}", { name: esc(b.businessName) })}</h2><p>${t("Send the page, or save the picture for a status or story.")}</p>${shareLinks(b, url)}${navigator.share ? `<button type="button" class="btn btn-line" data-more>${icon("share")}${t("More ways")}</button>` : ""}<p class="sr" role="status"></p></div>`;
  document.body.append(dialog);
  dialog.showModal();
  showPicture(dialog.querySelector(".share-picture"), b, url);
  dialog.addEventListener("click", (e) => { if (e.target === dialog || e.target.closest("[data-close]")) dialog.close(); });
  dialog.querySelector("[data-more]")?.addEventListener("click", () => navigator.share({ title: b.businessName, url }).catch(() => {}));
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
}
