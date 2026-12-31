import { USE_BFF } from "./config";
import { bffAsk, bffChat, bffClick, bffSearch } from "./bff";

export { USE_BFF };
export const API_BASE = process.env.REACT_APP_API_BASE || "http://localhost/api/v1";
export const PAGE_SIZE = 20;

// NR-86: options for nexarank-content-sdk's useNexarankContent hook — the
// Experience Manager content-zone endpoint, a separate NexaRank deployment
// from search-api's own /api/v1 (see REACT_APP_NEXARANK_CONTENT_BASE).
export const NEXARANK_CONTENT_OPTIONS = {
  baseUrl: process.env.REACT_APP_NEXARANK_CONTENT_BASE || "http://localhost/nexarank",
  tenantId: "default",
  projectId: "main",
};

// Stable per-visit session id — generated once and kept in sessionStorage so
// searches and clicks within the same tab/visit share one id (survives page
// navigation, cleared on tab close). Ties NexaRank's click-history
// personalization to a coherent visit instead of a fresh id per component mount.
const SESSION_STORAGE_KEY = "nexarank_session_id";

export function getSessionId() {
  let id = sessionStorage.getItem(SESSION_STORAGE_KEY);
  if (!id) {
    id = (typeof crypto !== "undefined" && crypto.randomUUID)
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    sessionStorage.setItem(SESSION_STORAGE_KEY, id);
  }
  return id;
}

const API_HEADERS = {
  "X-API-Key": "searchx-dev-key-2026",
  "Content-Type": "application/json",
};

export const CATEGORY_MAP = [
  { label: "All Electronics",          display: "Electronics",       emoji: "📱", color: "#1a1a2e" },
  { label: "Amazon Home",              display: "Home & Kitchen",    emoji: "🏠", color: "#1e3a2f" },
  { label: "Home & Kitchen",           display: "Home & Kitchen",    emoji: "🏠", color: "#1e3a2f" },
  { label: "Automotive",               display: "Automotive",        emoji: "🚗", color: "#2a1a0e" },
  { label: "Tools & Home Improvement", display: "Tools & DIY",       emoji: "🔧", color: "#1a2a1a" },
  { label: "Sports & Outdoors",        display: "Sports & Outdoors", emoji: "⚽", color: "#0e2233" },
  { label: "Health & Personal Care",   display: "Health & Beauty",   emoji: "💊", color: "#2a1a2a" },
  { label: "Office Products",          display: "Office Products",   emoji: "🗂️", color: "#1a1a1a" },
  { label: "Toys & Games",             display: "Toys & Games",      emoji: "🧸", color: "#2a1e0a" },
  { label: "AMAZON FASHION",           display: "Fashion",           emoji: "👕", color: "#2a0a1a" },
  { label: "Industrial & Scientific",  display: "Industrial",        emoji: "⚗️", color: "#0a1a2a" },
];

const ALL_SORT_OPTIONS = [
  { id: "relevant",    label: "Most Relevant",     icon: "✦" },
  { id: "recommended", label: "Recommended",        icon: "★" },
  { id: "bestseller",  label: "Best Seller",        icon: "🔥" },
  { id: "price_asc",   label: "Price: Low to High", icon: "↑" },
  { id: "price_desc",  label: "Price: High to Low", icon: "↓" },
  { id: "rating",      label: "Avg. Rating",        icon: "⭐" },
];
// NR-242: on the BFF path, sorting is done by search-api across the relevant results (NR-247),
// and "Best Seller" isn't offered: the catalogue has no rating counts to sort by.
export const SORT_OPTIONS = USE_BFF ? ALL_SORT_OPTIONS.filter((s) => s.id !== "bestseller") : ALL_SORT_OPTIONS;
// Direct path: the browser re-orders the 20 results on screen (old behaviour).
export const SORTS_IN_BROWSER = !USE_BFF;

export const SEARCH_MODES = [
  { id: "hybrid",  label: "Hybrid",  desc: "BM25 + Vector" },
  { id: "vector",  label: "Semantic", desc: "Vector only" },
  { id: "keyword", label: "Keyword", desc: "BM25 only" },
  { id: "ask",     label: "Ask AI",  desc: "RAG answer" },
];

export async function fetchAsk({ q, mode, category, compare, autoFilters = true, sort }) {
  if (USE_BFF) return bffAsk({ q, compare, autoFilters, sort });
  const params = new URLSearchParams({ q, mode: mode || "hybrid" });
  if (category) params.set("category", category);
  if (compare) params.set("compare", "true");
  if (!autoFilters) params.set("autoFilters", "false");
  const res = await fetch(`${API_BASE}/ask?${params}`, { headers: API_HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// NR-218: shopping chat runs on search-api — each message triggers a catalog
// search and the answer is generated from those products (RAG). The browser
// never talks to the LLM directly.
export async function fetchChat({ messages, screenQuery }) {
  if (USE_BFF) return bffChat({ messages, screenQuery });
  const res = await fetch(`${API_BASE}/chat`, {
    method: "POST",
    headers: API_HEADERS,
    body: JSON.stringify({ messages, sessionId: getSessionId(), screenQuery: screenQuery || "" }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export function getCategoryEmoji(category) {
  if (!category) return "📦";
  if (category.includes("Electronic") || category.includes("Camera") || category.includes("Cell")) return "📱";
  if (category.includes("Tool") || category.includes("Industrial")) return "🔧";
  if (category.includes("Sport")) return "⚽";
  if (category.includes("Health")) return "💊";
  if (category.includes("Toy")) return "🧸";
  if (category.includes("Fashion") || category.includes("Clothing")) return "👕";
  if (category.includes("Home") || category.includes("Kitchen") || category.includes("Appliance")) return "🏠";
  if (category.includes("Auto") || category.includes("Car")) return "🚗";
  if (category.includes("Office")) return "🗂️";
  return "📦";
}

export function sortResults(hits, sortId) {
  if (!hits?.length) return hits;
  const sorted = [...hits];
  switch (sortId) {
    case "price_asc":    return sorted.sort((a, b) => (a.price || 999) - (b.price || 999));
    case "price_desc":   return sorted.sort((a, b) => (b.price || 0) - (a.price || 0));
    case "rating":       return sorted.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    case "bestseller":   return sorted.sort((a, b) => (b.ratingCount || 0) - (a.ratingCount || 0));
    case "recommended":  return sorted.sort((a, b) => {
      const sA = (a.score || 0) * 0.6 + (a.rating || 0) * 0.4;
      const sB = (b.score || 0) * 0.6 + (b.rating || 0) * 0.4;
      return sB - sA;
    });
    default: return sorted;
  }
}

export async function fetchSearch({ q, mode, page, category, brand, minPrice, maxPrice, rewrite, facets, autoFilters = true, sort, content }) {
  if (USE_BFF) {
    return bffSearch({ q, mode, page, size: PAGE_SIZE, sort, rewrite, autoFilters,
      category, brand, minPrice, maxPrice, facets, content });
  }
  const params = new URLSearchParams({ q, mode, size: PAGE_SIZE, page, sessionId: getSessionId() });
  if (category) params.set("category", category);
  if (brand) params.set("brand", brand);
  if (minPrice) params.set("minPrice", minPrice);
  if (maxPrice) params.set("maxPrice", maxPrice);
  if (rewrite) params.set("rewrite", "true");
  // NR-209: search-api applies filters NexaRank extracted from the query text
  // ("under $100") unless the shopper removed them.
  if (!autoFilters) params.set("autoFilters", "false");
  // NR-36: any facet beyond the dedicated brand/category/price ones above
  // (e.g. a facet imported via "Fetch Fields from Engine") — forwarded as
  // facet_<field>=<value>, matching search-api's SearchController parsing.
  if (facets) {
    for (const [field, value] of Object.entries(facets)) {
      if (value) params.set(`facet_${field}`, value);
    }
  }
  const res = await fetch(`${API_BASE}/search?${params}`, { headers: API_HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function fetchClick({ sessionId, query, productId, productTitle, position }) {
  // BFF path: the visit cookie is the session; the sessionStorage ID is the old path's only.
  if (USE_BFF) { bffClick({ query, productId, productTitle, position }); return; }
  try {
    await fetch(`${API_BASE}/click`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, query, productId, productTitle, position }),
    });
  } catch (e) {
    // fire and forget — don't block the UI on click tracking failures
    console.debug("Click tracking failed:", e.message);
  }
}
