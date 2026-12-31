// NR-243: the storefront talks ONLY to its BFF (/bff/*, same origin). It holds no API key, no
// tenant or project IDs and no session ID: the BFF adds the key, owns the visit cookie and calls
// search-api and NexaRank inside the cluster. (Before NR-242 all of that lived in this file.)
import { bffAsk, bffChat, bffClick, bffSearch } from "./bff";

export const PAGE_SIZE = 20;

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

// Sorting is done by search-api across the relevant results (NR-247). No "Best Seller": the
// catalogue has no rating counts to sort by.
export const SORT_OPTIONS = [
  { id: "relevant",    label: "Most Relevant",     icon: "✦" },
  { id: "recommended", label: "Recommended",        icon: "★" },
  { id: "price_asc",   label: "Price: Low to High", icon: "↑" },
  { id: "price_desc",  label: "Price: High to Low", icon: "↓" },
  { id: "rating",      label: "Avg. Rating",        icon: "⭐" },
];

export const SEARCH_MODES = [
  { id: "hybrid",  label: "Hybrid",  desc: "BM25 + Vector" },
  { id: "vector",  label: "Semantic", desc: "Vector only" },
  { id: "keyword", label: "Keyword", desc: "BM25 only" },
  { id: "ask",     label: "Ask AI",  desc: "RAG answer" },
];

export function fetchSearch({ q, mode, page, category, brand, minPrice, maxPrice, rewrite, facets, autoFilters = true, sort, content }) {
  return bffSearch({ q, mode, page, size: PAGE_SIZE, sort, rewrite, autoFilters, category, brand, minPrice, maxPrice, facets, content });
}

export function fetchAsk({ q, compare, autoFilters = true, sort }) {
  return bffAsk({ q, compare, autoFilters, sort });
}

// Shopping chat: the BFF relays to search-api, which searches the catalogue for each message (RAG).
export function fetchChat({ messages, screenQuery }) {
  return bffChat({ messages, screenQuery });
}

// Fire and forget: a click never blocks the UI (sent by beacon, see bff.js).
export function fetchClick({ query, productId, productTitle, position }) {
  bffClick({ query, productId, productTitle, position });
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
