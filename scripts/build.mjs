// Assembles dist/: static assets plus the pages that need no data. Data-driven pages are rendered by api/page.mjs.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { page } from "../site/layout.mjs";
import { notFound } from "../api/page.mjs";
import pages from "../site/pages.mjs";
import { LANGUAGES, inLanguage } from "../site/language.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
fs.rmSync(dist, { recursive: true, force: true });
for (const dir of ["css", "js", "fonts", "images"]) fs.cpSync(path.join(root, "site", dir), path.join(dist, dir), { recursive: true });
fs.copyFileSync(path.join(root, "site", "site.webmanifest"), path.join(dist, "site.webmanifest"));

let count = 1;
for (const language of LANGUAGES) inLanguage(language, () => {
  const folder = language === "en" ? dist : path.join(dist, language);
  fs.mkdirSync(folder, { recursive: true });
  for (const [name, options] of Object.entries(pages())) { fs.writeFileSync(path.join(folder, `${name}.html`), page({ path: `/${name}`, ...options })); count++; }
});
fs.writeFileSync(path.join(dist, "404.html"), notFound().html);
console.log(`Built ${count} static pages into dist/`);
