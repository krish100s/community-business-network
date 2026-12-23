// Read-only access to the public collections over the Firestore REST API.
// Requests are unauthenticated, so firestore.rules decide what a visitor can see: no admin credentials are involved.
const emulator = process.env.FIRESTORE_EMULATOR_HOST;
const documents = `${emulator ? `http://${emulator}` : "https://firestore.googleapis.com"}/v1/projects/${process.env.FIREBASE_PROJECT_ID}/databases/(default)/documents`;

const value = (v) => {
  const [type, raw] = Object.entries(v)[0];
  if (type === "arrayValue") return (raw.values || []).map(value);
  if (type === "mapValue") return fields(raw.fields);
  if (type === "integerValue") return Number(raw);
  return type === "nullValue" ? null : raw;
};
const fields = (map = {}) => Object.fromEntries(Object.entries(map).map(([key, v]) => [key, value(v)]));
const record = (doc) => ({ ...fields(doc.fields), id: doc.name.split("/").pop() });

async function request(path, body) {
  const response = await fetch(documents + path, {
    method: body ? "POST" : "GET",
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(8000)
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Firestore responded ${response.status}`);
  return response.json();
}

const PUBLIC_FIELDS = ["businessName", "category", "location", "description", "logoURL", "businessImages", "createdAt"];
let cache = { at: 0, promise: null };

/**
 * Every listing, newest first, without contact details.
 * shortcut: search runs over this in-memory list, refreshed at most once a minute; move to a search index past a few thousand listings.
 */
export function listBusinesses() {
  if (cache.promise && Date.now() - cache.at < (emulator ? 0 : 60_000)) return cache.promise;
  const load = async () => {
    const all = [];
    let token = "";
    do {
      const mask = PUBLIC_FIELDS.map((f) => `&mask.fieldPaths=${f}`).join("");
      const result = await request(`/businesses?pageSize=300${mask}${token && `&pageToken=${encodeURIComponent(token)}`}`);
      all.push(...(result?.documents || []).map(record));
      token = result?.nextPageToken || "";
    } while (token);
    return all.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  };
  const promise = load();
  cache = { at: Date.now(), promise };
  promise.catch(() => { cache = { at: 0, promise: null }; });
  return promise;
}

export async function getBusiness(id) {
  if (!/^[\w-]{1,128}$/.test(id)) return null;
  const doc = await request(`/businesses/${id}`);
  return doc ? record(doc) : null;
}

async function query(structuredQuery) {
  const rows = await request(":runQuery", { structuredQuery: { from: [{ collectionId: "business_posts" }], ...structuredQuery } });
  return (rows || []).filter((row) => row.document).map((row) => record(row.document));
}

/** Newest posts first. `before` is the createdAt of the last post already shown. */
export async function listPosts({ limit, before }) {
  const posts = await query({
    orderBy: [{ field: { fieldPath: "createdAt" }, direction: "DESCENDING" }],
    limit,
    ...(before && { startAt: { values: [{ timestampValue: before }], before: false } })
  });
  const byId = new Map((await listBusinesses()).map((b) => [b.id, b]));
  return posts.map((post) => ({ ...post, business: byId.get(post.businessId) }));
}

/** Sorted here so the query needs no composite index. */
export async function postsFor(business) {
  const posts = await query({ where: { fieldFilter: { field: { fieldPath: "businessId" }, op: "EQUAL", value: { stringValue: business.id } } }, limit: 60 });
  return posts.map((post) => ({ ...post, business })).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}
