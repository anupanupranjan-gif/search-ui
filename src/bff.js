// Copyright (c) 2026 Anup Ranjan. Licensed under Apache 2.0 (https://www.apache.org/licenses/LICENSE-2.0)

// NR-242: the storefront's BFF client (used only when USE_BFF is on).
// Each function returns the SAME shape as the direct search-api call it replaces, so the
// screens don't know which backend answered. That adapter is what makes the flag safe: the
// switch lives in one place (api.js), not in every component.

import { BFF_BASE } from "./config";

// Card fields only. No description (1.3 KB each; the pop-up asks for it) and no productVector.
const CARD = "id title brand price rating ratingCount category relevance semanticMatch";
const UNDERSTOOD = "understood { original rewritten recoveredWith autoFiltersRelaxed appliedFilters { field label value } }";

const MODES = { hybrid: "HYBRID", vector: "SEMANTIC", keyword: "KEYWORD" };
const SORTS = { relevant: "RELEVANCE", recommended: "RECOMMENDED", price_asc: "PRICE_ASC", price_desc: "PRICE_DESC", rating: "RATING" };

export class BffError extends Error {
  constructor(message, code) { super(message); this.code = code; }
}

/**
 * One GraphQL request. Returns `data` even when some fields failed (partial result: GraphQL
 * answers HTTP 200 with an `errors` list); throws only when there is nothing to show.
 */
// NR-243: no session ID from JavaScript any more. The BFF keeps the visit in an HttpOnly cookie
// that the browser sends by itself (same origin), for searches, chat and clicks alike.
export async function gql(query, variables) {
  const res = await fetch(`${BFF_BASE}/graphql`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ query, variables }),
  });
  if (res.status === 429) throw new BffError("Too many searches — please wait a moment and try again.", "RATE_LIMITED");
  let body;
  try { body = await res.json(); } catch { throw new BffError(`HTTP ${res.status}`, "BAD_RESPONSE"); }
  const errors = body.errors ?? [];
  if (errors.length) console.warn("[searchx] BFF partial result:", errors.map((e) => `${e.extensions?.code ?? "?"} at ${(e.path ?? []).join(".")}`).join(", "));
  if (!body.data) {
    const first = errors[0];
    throw new BffError(first?.message ?? `HTTP ${res.status}`, first?.extensions?.code);
  }
  return { data: body.data, errors };
}

const num = (v) => {
  if (v === "" || v == null) return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};

/** The UI's filter state → GraphQL SearchFilters (dedicated fields + any other facet). */
function toFilters({ brand, category, minPrice, maxPrice, facets }) {
  const f = {};
  if (brand) f.brand = brand;
  if (category) f.category = category;
  if (num(minPrice) !== undefined) f.minPrice = num(minPrice);
  if (num(maxPrice) !== undefined) f.maxPrice = num(maxPrice);
  const other = [];
  for (const [field, value] of Object.entries(facets ?? {})) {
    if (value === "" || value == null) continue;
    if (field === "minRating") { if (num(value) !== undefined) f.minRating = num(value); }
    else if (["brand", "category", "minPrice", "maxPrice"].includes(field)) f[field] = field.endsWith("Price") ? num(value) : value;
    else other.push({ field, value: String(value) });
  }
  if (other.length) f.other = other;
  return Object.keys(f).length ? f : undefined;
}

/** GraphQL Product → the hit shape the cards use (search-api's field names). */
const toHit = (p) => ({
  productId: p.id, title: p.title, brand: p.brand, price: p.price, rating: p.rating,
  ratingCount: p.ratingCount, category: p.category, score: p.relevance, semanticMatch: p.semanticMatch,
  ...(p.description !== undefined ? { description: p.description } : {}),
});

/** GraphQL facets (a list) → search-api's facet map, keyed by field. */
function toFacetMap(facets) {
  const map = {};
  for (const f of facets ?? []) {
    if (f.values) {
      map[f.field] = { fieldName: f.field, displayLabel: f.label, facetType: "TERMS", showCount: true,
        buckets: f.values.map((v) => ({ value: v.value, label: v.label, count: v.count })) };
    } else if (f.ranges) {
      map[f.field] = { fieldName: f.field, displayLabel: f.label, facetType: "RANGE", showCount: f.ranges.some((r) => r.count != null),
        buckets: f.ranges.map((r) => ({ from: r.from, to: r.to, count: r.count })) };
    }
  }
  return map;
}

const SLOT = `zone headline subheadline imageUrl ctaText ctaLink backgroundColor textColor message
    promoItems { imageUrl headline ctaLink }`;

const SEARCH_FIELDS = `search(query: $q, first: $first, page: $page, mode: $mode, sort: $sort, filters: $filters,
         autoFilters: $autoFilters, rewrite: $rewrite) {
    total tookMs redirect
    ${UNDERSTOOD}
    products { ${CARD} }
    facets { field label
      ... on TermsFacet { values { value label count } }
      ... on RangeFacet { ranges { from to count } } }
  }`;
const SEARCH_VARS = `$q: String!, $first: Int, $page: Int, $mode: SearchMode, $sort: SortOrder,
                     $filters: SearchFilters, $autoFilters: Boolean, $rewrite: Boolean`;

const SEARCH_QUERY = `query Search(${SEARCH_VARS}) {
  ${SEARCH_FIELDS}
}`;

// NR-242 exercise: results AND banners in ONE request. Two root fields resolve in parallel in the
// BFF; `content` is nullable, so a failed banner comes back as null + an error while `search`
// still arrives (partial result), and the page shows its results without the banner.
const SEARCH_WITH_CONTENT_QUERY = `query SearchWithContent(${SEARCH_VARS}, $zones: [ContentZone!]!, $contentPage: PageContext!) {
  ${SEARCH_FIELDS}
  content(zones: $zones, page: $contentPage) { ${SLOT} }
}`;

/** Same result shape as api.js fetchSearch on the direct path. */
export async function bffSearch({ q, mode, page, size, sort, rewrite, autoFilters = true, content, ...filterState }) {
  const vars = {
    q, first: size, page: Number(page) || 0, mode: MODES[mode] ?? "HYBRID", sort: SORTS[sort] ?? "RELEVANCE",
    filters: toFilters(filterState), autoFilters, rewrite: !!rewrite,
  };
  // content = { zones, page } asks for banners in the same request (exercise).
  if (content) Object.assign(vars, { zones: content.zones, contentPage: content.page });
  const { data } = await gql(content ? SEARCH_WITH_CONTENT_QUERY : SEARCH_QUERY, vars);
  const s = data.search;
  const u = s.understood;
  return {
    total: s.total, tookMs: s.tookMs, hits: s.products.map(toHit), facets: toFacetMap(s.facets),
    rewrittenQuery: u.rewritten, originalQuery: u.rewritten ? u.original : null,
    recovered: !!u.recoveredWith, recoveredQuery: u.recoveredWith,
    appliedFilters: u.appliedFilters.length ? u.appliedFilters : null, // chips, already labelled
    autoFiltersRelaxed: u.autoFiltersRelaxed,
    redirectUrl: s.redirect, // the BFF only returns same-site paths or allow-listed hosts
    // Only when banners were requested: zone → slot; {} when there's no rule; null when content failed.
    ...(content ? { content: data.content ? Object.fromEntries(data.content.map((c) => [c.zone, c])) : null } : {}),
  };
}

const ASK_QUERY = `query Ask($q: String!, $autoFilters: Boolean, $compare: Boolean, $sort: SortOrder) {
  search(query: $q, first: 10, autoFilters: $autoFilters, sort: $sort) {
    total tookMs
    ${UNDERSTOOD}
    products { ${CARD} }
    askAi(compare: $compare) { text productIds cached }
  }
}`;

/**
 * Same shape as api.js fetchAsk. One search, and the answer is about exactly those products
 * (the old /ask searched a second time). If only the AI fails, products still show.
 */
export async function bffAsk({ q, compare = false, autoFilters = true, sort }) {
  // Sorted like the cards on screen, so the answer is about the products the shopper sees.
  const { data, errors } = await gql(ASK_QUERY, { q, autoFilters, compare, sort: SORTS[sort] ?? "RELEVANCE" });
  const s = data.search;
  const aiError = errors.find((e) => e.path?.includes("askAi"));
  return {
    answer: s.askAi?.text ?? aiUnavailableText(aiError?.extensions?.code),
    answerOk: !!s.askAi,
    mode: compare ? "compare" : "answer",
    products: s.products.map(toHit), total: s.total, tookMs: s.tookMs,
    appliedFilters: s.understood.appliedFilters.length ? s.understood.appliedFilters : null,
    autoFiltersRelaxed: s.understood.autoFiltersRelaxed,
  };
}

function aiUnavailableText(code) {
  if (code === "AI_RATE_LIMITED") return "You've asked a lot of questions in a short time — the AI answer will be back in a minute. Matching products are below.";
  if (code === "AI_TIMEOUT") return "The AI answer took too long this time. Matching products are below.";
  return "The AI answer isn't available right now. Matching products are below.";
}

/** The pop-up's long text, fetched only when a product is opened. */
export async function bffProductDescription(id) {
  const { data } = await gql(`query Product($id: ID!) { product(id: $id) { description } }`, { id });
  return data.product?.description ?? null;
}

const CONTENT_QUERY = `query Content($zones: [ContentZone!]!, $page: PageContext!) {
  content(zones: $zones, page: $page) { ${SLOT} }
}`;

/** Content zones as a map by zone, like the content SDK. A failed or empty call → {} (no banner). */
export async function bffContent(zones, context = {}) {
  const page = { pageType: context.pageType || "search" };
  if (context.category) page.category = context.category;
  if (context.query) page.query = context.query;
  try {
    const { data } = await gql(CONTENT_QUERY, { zones, page });
    return Object.fromEntries((data.content ?? []).map((slot) => [slot.zone, slot]));
  } catch (e) {
    console.warn("[searchx] content unavailable:", e.message);
    return {};
  }
}

/**
 * NR-243: a result click. navigator.sendBeacon queues the request in the browser and sends it
 * even if the shopper is already leaving the page (a plain fetch would often be cancelled).
 * It can't set headers, so the body goes as text/plain; the BFF accepts that. The visit cookie
 * travels with it like with any same-origin request.
 */
export function bffClick({ query, productId, productTitle, position }) {
  const body = JSON.stringify({ query, productId, productTitle: (productTitle || "").slice(0, 300), position });
  if (navigator.sendBeacon?.(`${BFF_BASE}/click`, body)) return;
  // No beacon support, or the browser refused to queue it: best effort, never awaited.
  fetch(`${BFF_BASE}/click`, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true, credentials: "same-origin" })
    .catch((e) => console.debug("Click tracking failed:", e.message));
}

/** NR-243: one shopping-chat turn through the BFF (it adds the key and the visit). Same shape as before. */
export async function bffChat({ messages, screenQuery }) {
  const res = await fetch(`${BFF_BASE}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    // The BFF accepts the last 12 messages; older ones add nothing to a short shopping chat.
    body: JSON.stringify({ messages: messages.slice(-12), screenQuery: screenQuery || "" }),
  });
  if (res.status === 429) throw new BffError("You've sent a lot of messages in a short time — please wait a minute.", "AI_RATE_LIMITED");
  if (!res.ok) throw new BffError(`HTTP ${res.status}`, "UPSTREAM_ERROR");
  return res.json();
}
