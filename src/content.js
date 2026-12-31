// Copyright (c) 2026 Anup Ranjan. Licensed under Apache 2.0 (https://www.apache.org/licenses/LICENSE-2.0)

// Content zones (banners) from the BFF, which calls NexaRank inside the cluster with the
// tenant, project and internal key (NR-241). Before NR-243 the browser called NexaRank itself.
// Returns { content: {ZONE: slot}, loading }.

import { useEffect, useState } from "react";
import { bffContent } from "./bff";

export function useContent(zones, context) {
  const [state, setState] = useState({ content: {}, loading: true });
  // Depends on `key` (the zones and context by value), not on the arrays themselves, which
  // are new objects on every render and would refetch endlessly.
  const key = JSON.stringify([zones, context]);
  useEffect(() => {
    let current = true; // ignore an answer that arrives after the page changed
    setState((s) => ({ ...s, loading: true }));
    bffContent(zones, context).then((content) => { if (current) setState({ content, loading: false }); });
    return () => { current = false; };
  }, [key]);
  return state;
}
