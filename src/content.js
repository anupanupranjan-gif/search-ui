// Copyright (c) 2026 Anup Ranjan. Licensed under Apache 2.0 (https://www.apache.org/licenses/LICENSE-2.0)

// NR-242: content zones (banners) from the BFF or, on the old path, straight from NexaRank
// through the content SDK. Same return shape either way: { content: {ZONE: slot}, loading }.

import { useEffect, useState } from "react";
import { useNexarankContent } from "nexarank-content-sdk/react";
import { USE_BFF } from "./config";
import { bffContent } from "./bff";
import { NEXARANK_CONTENT_OPTIONS } from "./api";

function useBffContent(zones, context) {
  const [state, setState] = useState({ content: {}, loading: true });
  const key = JSON.stringify([zones, context]);
  useEffect(() => {
    let current = true; // ignore an answer that arrives after the page changed
    setState((s) => ({ ...s, loading: true }));
    bffContent(zones, context).then((content) => { if (current) setState({ content, loading: false }); });
    return () => { current = false; };
    // Depends on `key` (the zones and context by value), not on the arrays themselves, which
    // are new objects on every render and would refetch endlessly.
  }, [key]);
  return state;
}

function useSdkContent(zones, context) {
  return useNexarankContent(zones, context, NEXARANK_CONTENT_OPTIONS);
}

// Chosen once at load: hooks must be called the same way on every render, so the choice
// can't be an `if` inside a component.
export const useContent = USE_BFF ? useBffContent : useSdkContent;
