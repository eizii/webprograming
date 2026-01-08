// src/hooks/useApi.js
import { useEffect, useMemo, useState } from "react";

const API_BASE = "/api";

const buildUrl = (path, params) => {
  const sp = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v === null || v === undefined) return;
    const s = String(v).trim();
    if (s.length) sp.set(k, s);
  });
  const qs = sp.toString();
  return `${API_BASE}${path}${qs ? `?${qs}` : ""}`;
};

export function useApi() {
  const [meta, setMeta] = useState(null);
  const [graphRes, setGraphRes] = useState({
    nodes: [],
    links: [],
    stats: { node_count: 0, link_count: 0, link_by_type: {} }
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // ★ここでノード上限（重ければ下げる）
  const graphQuery = useMemo(() => {
    return { limit: 1000, includeGroups: 1 };
  }, []);

  useEffect(() => {
    const ac = new AbortController();
    setLoading(true);
    setError("");

    Promise.all([
      fetch(buildUrl("/meta", {}), { cache: "no-store", signal: ac.signal }).then((r) => {
        if (!r.ok) throw new Error("meta fetch failed");
        return r.json();
      }),
      fetch(buildUrl("/graph", graphQuery), { cache: "no-store", signal: ac.signal }).then((r) => {
        if (!r.ok) throw new Error("graph fetch failed");
        return r.json();
      })
    ])
      .then(([m, gr]) => {
        setMeta(m);
        setGraphRes(
          gr && Array.isArray(gr.nodes) && Array.isArray(gr.links)
            ? gr
            : { nodes: [], links: [], stats: { node_count: 0, link_count: 0, link_by_type: {} } }
        );
        setLoading(false);
      })
      .catch((e) => {
        if (e.name === "AbortError") return;
        setError(" /api の取得に失敗しました");
        setLoading(false);
      });

    return () => ac.abort();
  }, [graphQuery]);

  const urls = useMemo(() => {
    return {
      meta: buildUrl("/meta", {}),
      graph: buildUrl("/graph", graphQuery)
    };
  }, [graphQuery]);

  return { meta, graphRes, loading, error, urls };
}
