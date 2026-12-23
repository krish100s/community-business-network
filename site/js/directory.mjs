// Filters are plain links and a GET form. This swaps results in place and keeps the address bar in step.
const form = document.querySelector(".search");
const filterButton = document.querySelector(".filter-btn");
import { watch } from "./ui.mjs";
import { at } from "./i18n.mjs";
let request;
// Lives outside the part that gets replaced, so screen readers hear every new count.
const status = Object.assign(document.createElement("p"), { className: "sr" });
status.setAttribute("role", "status");
form.after(status);

async function load(url, { push = false, scroll = false } = {}) {
  request?.abort();
  request = new AbortController();
  const results = document.getElementById("results");
  results.setAttribute("aria-busy", "true");
  try {
    const response = await fetch(url, { signal: request.signal });
    if (!response.ok) throw new Error(response.status);
    const next = new DOMParser().parseFromString(await response.text(), "text/html");
    results.replaceWith(next.getElementById("results"));
    watch(document.getElementById("results"));
    const [head, nextHead] = [document.querySelector(".page-top"), next.querySelector(".page-top")];
    if (head.textContent !== nextHead.textContent || head.querySelector("[aria-current]")?.href !== nextHead.querySelector("[aria-current]")?.href) {
      nextHead.classList.add("still"); // the street is already standing; no need to build it again
      head.replaceWith(nextHead);
      nextHead.querySelector("h1").classList.add("in");
    }
    status.textContent = document.getElementById("results").dataset.count;
    document.title = next.title;
    const params = new URL(url, location).searchParams;
    for (const field of form.querySelectorAll("[name]")) if (field !== document.activeElement) field.value = params.get(field.name) || "";
    if (push) history.pushState(null, "", url); else history.replaceState(null, "", url);
    if (scroll) { scrollTo({ top: 0 }); document.getElementById("main").focus({ preventScroll: true }); }
  } catch (error) {
    if (error.name !== "AbortError") location.href = url;
  }
}
const formUrl = () => {
  const params = new URLSearchParams([...new FormData(form)].filter(([, v]) => v.trim()));
  if (new URLSearchParams(location.search).get("sort")) params.set("sort", "name");
  return `${at()}/businesses${params.size ? `?${params}` : ""}`;
};

let timer;
form.addEventListener("input", (e) => {
  clearTimeout(timer);
  if (e.target.name === "q") timer = setTimeout(() => load(formUrl()), 300);
});
form.addEventListener("change", (e) => { if (e.target.name !== "q") load(formUrl(), { push: true }); });
form.addEventListener("submit", (e) => {
  e.preventDefault();
  clearTimeout(timer);
  load(formUrl(), { push: true });
  if (filterButton.offsetParent) toggle(false);
});
document.addEventListener("click", (e) => {
  const link = e.target.closest("#results .results-bar a, #results .pager a, #results .empty a[href*='/businesses'], .directory-top a.shop");
  if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  e.preventDefault();
  load(link.href, { push: true, scroll: Boolean(link.closest(".pager")) });
});
addEventListener("popstate", () => load(location.href));

const toggle = (open) => {
  document.getElementById("filters").classList.toggle("open", open);
  if (open) form.elements.category.focus();
  filterButton.setAttribute("aria-expanded", open);
};
filterButton.addEventListener("click", () => toggle(filterButton.getAttribute("aria-expanded") !== "true"));
