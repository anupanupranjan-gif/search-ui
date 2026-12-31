// Copyright (c) 2026 Anup Ranjan. Licensed under Apache 2.0 (https://www.apache.org/licenses/LICENSE-2.0)

// NR-242: which backend the storefront reads pages from.
//   false → today's path: search-api through Kong (and NexaRank content from the browser)
//   true  → the BFF: one GraphQL endpoint on this site, /bff/graphql
//
// Decided ONCE, at page load, in this order (first one set wins):
//   1. ?bff=on / ?bff=off in the URL — remembered in localStorage, so a tester or a canary
//      user stays on the chosen path while browsing; ?bff=default forgets it.
//   2. window.__SEARCHX_CONFIG__.useBff from /config.js — per environment, no rebuild.
//   3. REACT_APP_USE_BFF at build time — the default baked into this image.
// Never switched mid-visit: half a page from one backend and half from the other would be
// impossible to debug.

const OVERRIDE_KEY = "searchx_use_bff";

function fromUrl() {
  try {
    const v = new URLSearchParams(window.location.search).get("bff");
    if (v === "on" || v === "off") localStorage.setItem(OVERRIDE_KEY, v);
    else if (v === "default") localStorage.removeItem(OVERRIDE_KEY);
    const saved = localStorage.getItem(OVERRIDE_KEY);
    return saved === "on" ? true : saved === "off" ? false : undefined;
  } catch {
    return undefined; // storage blocked (private mode, cookies off): ignore the override
  }
}

function fromRuntimeConfig() {
  const v = window.__SEARCHX_CONFIG__?.useBff;
  return typeof v === "boolean" ? v : undefined;
}

function decide() {
  const url = fromUrl();
  if (url !== undefined) return { useBff: url, source: "url override" };
  const runtime = fromRuntimeConfig();
  if (runtime !== undefined) return { useBff: runtime, source: "/config.js" };
  return { useBff: process.env.REACT_APP_USE_BFF === "true", source: "build default" };
}

const decision = decide();
export const USE_BFF = decision.useBff;
export const BFF_BASE = process.env.REACT_APP_BFF_BASE || "/bff";

// Visible in the console and to tests: which path this visit uses, and why.
window.__SEARCHX_PATH__ = { backend: USE_BFF ? "bff" : "direct", source: decision.source };
console.info(`[searchx] backend: ${USE_BFF ? "BFF" : "direct"} (${decision.source})`);
