import { requireUser } from "./firebase.mjs";
import { list, remove, removeBusiness, call } from "./store.mjs";
import { esc, icon, clip, plainText, businessPath, titleCase, trade as tradeName } from "./view.mjs";
import { $, failure, whileBusy, formatStamp } from "./forms.mjs";
import { toast, confirmAction, more } from "./ui.mjs";
import { t, at } from "./i18n.mjs";

const root = $("[data-page]");
const panel = $("#panel");
const search = $(".admin-search input");
const trade = $("#admin-trade");
const count = $(".admin-count");
const tabs = [...root.querySelectorAll("[role=tab]")];
const data = { businesses: [], posts: [], users: [] };
let active = "businesses";
const PER_PAGE = 25;
let shown = PER_PAGE;
const order = {}; // tab -> [column, direction]; untouched tabs keep newest first
// A fresh token, so a role removed a moment ago does not linger. The rules and functions check again on every call.
const { user, admin } = await requireUser({ refresh: true });
const nameOf = (id) => data.businesses.find((b) => b.id === id)?.businessName;

// `sort` gives each column the value it sorts by.
const VIEWS = {
  businesses: { heads: [t("Business"), t("Category"), t("Area"), t("Listed")], sort: [(b) => b.businessName, (b) => b.category, (b) => titleCase(b.location), (b) => b.createdAt?.seconds || 0], text: (b) => `${b.businessName} ${b.category} ${tradeName(b.category)} ${b.location} ${b.ownerUID}`,
    cells: (b) => [`<a href="${esc(businessPath(b))}">${esc(b.businessName || t("Unnamed business"))}</a>`, esc(tradeName(b.category)), esc(titleCase(b.location)), esc(formatStamp(b.createdAt))],
    actions: (b) => `<a href="${at()}/manage-business?id=${esc(b.id)}">${t("Edit")}</a>${more(t("More for {name}", { name: b.businessName }), `<a href="${esc(businessPath(b))}">${t("View public page")}</a><a href="${at()}/business-posts?id=${esc(b.id)}">${t("Manage posts")}</a><button type="button" class="danger" data-delete="${esc(b.id)}">${t("Delete listing")}</button>`)}` },
  posts: { heads: [t("Post"), t("Business"), t("Published")], sort: [(p) => plainText(p.caption), (p) => nameOf(p.businessId), (p) => p.createdAt?.seconds || 0], text: (p) => `${nameOf(p.businessId)} ${plainText(p.caption)}`,
    cells: (p) => [esc(clip(plainText(p.caption), 110) || t("No text")), esc(nameOf(p.businessId) || t("Listing removed")), esc(formatStamp(p.createdAt))],
    actions: (p) => `${nameOf(p.businessId) ? `<a href="${at()}/create-post?id=${esc(p.businessId)}&postId=${esc(p.id)}">${t("Edit")}</a>` : ""}<button type="button" class="danger" data-delete="${esc(p.id)}">${t("Delete")}</button>` },
  users: { heads: [t("Name"), t("Email"), t("Role")], sort: [(u) => u.fullname, (u) => u.email, (u) => (u.role === "admin" ? 0 : 1)], text: (u) => `${u.fullname} ${u.email} ${u.businessname} ${u.role}`,
    cells: (u) => [`${esc(u.fullname || t("No name"))}${u.businessname ? `<small>${esc(u.businessname)}</small>` : ""}`, esc(u.email), u.role === "admin" ? `<b>${t("Admin")}</b>` : t("Member")],
    actions: (u) => `<button type="button"${u.role === "admin" ? ' class="danger"' : ""} data-role="${esc(u.id)}">${u.role === "admin" ? t("Remove admin") : t("Make admin")}</button>` }
};

function draw() {
  const { heads, text, cells, actions, sort } = VIEWS[active];
  const words = search.value.trim().toLowerCase();
  const rows = data[active].filter((r) => text(r).toLowerCase().includes(words) && (active !== "businesses" || !trade.value || r.category === trade.value));
  const [column, direction] = order[active] || [];
  if (direction) rows.sort((a, b) => { const [x, y] = [sort[column](a) ?? "", sort[column](b) ?? ""]; return direction * (typeof x === "number" ? x - y : String(x).localeCompare(String(y))); });
  for (const tab of tabs) $("span", tab).textContent = data[tab.dataset.tab].length;
  trade.parentElement.hidden = active !== "businesses";
  const head = (h, i) => `<th scope="col"${column === i ? ` aria-sort="${direction > 0 ? "ascending" : "descending"}"` : ""}><button type="button" data-sort="${i}">${h}${icon("down")}</button></th>`;
  const page = rows.slice(0, shown);
  count.textContent = rows.length === data[active].length ? "" : t("{n} of {all} shown", { n: rows.length, all: data[active].length });
  panel.innerHTML = rows.length
    ? `<table class="table table-${active}"><caption class="sr">${$(".tabs [aria-selected=true]", root).firstChild.textContent.trim()}</caption><thead><tr>${heads.map(head).join("")}<th scope="col"><span class="sr">${t("Actions")}</span></th></tr></thead><tbody>${page.map((r) => `<tr>${cells(r).map((c, i) => `<td data-label="${heads[i]}">${c || `<span class="quiet">${t("Not set")}</span>`}</td>`).join("")}<td class="own-actions">${actions(r)}</td></tr>`).join("")}</tbody></table>
${rows.length > shown ? `<p class="table-more"><button type="button" class="btn btn-line btn-small" data-more>${t("Show {n} more", { n: Math.min(PER_PAGE, rows.length - shown) })}</button> <span class="quiet">${t("{n} of {all}", { n: page.length, all: rows.length })}</span></p>` : ""}`
    : `<div class="table-empty"><p>${words || trade.value ? t("Nothing here matches that filter.") : t("Nothing here yet.")}</p>${words || trade.value ? `<button type="button" class="btn btn-line btn-small" data-clear>${t("Clear filter")}</button>` : ""}</div>`;
}
function select(tab, focus) {
  active = tab.dataset.tab;
  shown = PER_PAGE;
  for (const one of tabs) { one.setAttribute("aria-selected", one === tab); one.tabIndex = one === tab ? 0 : -1; }
  panel.setAttribute("aria-labelledby", tab.id);
  if (focus) tab.focus();
  draw();
}

$("[role=tablist]", root).addEventListener("click", (e) => { const tab = e.target.closest("[role=tab]"); if (tab) select(tab); });
$("[role=tablist]", root).addEventListener("keydown", (e) => {
  const move = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (move) select(tabs[(tabs.findIndex((one) => one.dataset.tab === active) + move + tabs.length) % tabs.length], true);
});
for (const el of [search, trade]) el.addEventListener("input", () => { shown = PER_PAGE; draw(); });
panel.addEventListener("click", async (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  if (button.dataset.sort) {
    const i = Number(button.dataset.sort), [column, direction] = order[active] || [];
    order[active] = [i, column === i ? -direction : 1];
    draw();
    return $(`[data-sort="${i}"]`, panel).focus();
  }
  if ("more" in button.dataset) { const from = shown; shown += PER_PAGE; draw(); return panel.querySelectorAll("tbody tr")[from].querySelector("a, button").focus(); }
  if ("clear" in button.dataset) { search.value = trade.value = ""; draw(); return search.focus(); }
  const id = button.dataset.delete || button.dataset.role;
  const record = data[active].find((r) => r.id === id);
  try {
    if (button.dataset.role) {
      const enabled = record.role !== "admin";
      const who = record.fullname || record.email;
      if (!await confirmAction({ title: enabled ? t("Make {name} an admin?", { name: who }) : t("Remove {name} as admin?", { name: who }), text: enabled ? t("Admins can edit and delete every listing and post, and change other people’s roles.") : id === user.uid ? t("You will lose access to this page. They keep their account and their own listings.") : t("They keep their account and their own listings."), action: enabled ? t("Make admin") : t("Remove admin") })) return;
      await whileBusy(button, t("Saving…"), () => call("setUserAdminRole", { uid: id, enabled }));
      record.role = enabled ? "admin" : "user";
      toast(enabled ? t("Admin role granted.") : t("Admin role removed."));
    } else {
      const isPost = active === "posts";
      if (!await confirmAction({ title: isPost ? t("Delete this post?") : t("Delete {name}?", { name: record.businessName || t("Unnamed business") }), text: isPost ? t("This can’t be undone.") : t("The listing and all of its posts are removed for good. This can’t be undone."), action: isPost ? t("Delete post") : t("Delete listing") })) return;
      await whileBusy(button.closest(".more")?.firstElementChild || button, t("Deleting…"), () => (isPost ? remove("business_posts", id) : removeBusiness(id)));
      data[active] = data[active].filter((r) => r.id !== id);
      if (!isPost) data.posts = data.posts.filter((p) => p.businessId !== id);
      toast(isPost ? t("Post deleted.") : t("Listing deleted."));
    }
    draw();
    panel.focus();
  } catch (error) {
    console.error(error);
    toast(error.code === "functions/failed-precondition" ? t("The last admin can’t be removed.") : t("That didn’t go through. Try again."), "error");
  }
});

if (!admin) {
  $(".loading", root).remove();
  root.insertAdjacentHTML("beforeend", `<div class="app-empty"><div><h2>${t("This page is for admins")}</h2><p>${t("Your account doesn’t have admin access.")}</p><a class="btn" href="${at()}/profile">${t("Your account")}</a></div></div>`);
} else {
  try {
    const [businesses, posts, people] = await Promise.all([list("businesses"), list("business_posts"), call("listAdminUsers")]);
    Object.assign(data, { businesses, posts, users: people.users || [] });
    $(".loading", root).remove();
    $("[data-admin]", root).hidden = false;
    draw();
  } catch (error) { console.error(error); failure(root, t("We couldn’t load the records. Check your connection and try again.")); }
}
