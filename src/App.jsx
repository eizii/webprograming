import React, { useEffect, useMemo, useState } from "react";
import NetworkGraph from "./components/NetworkGraph.jsx";
import useDebouncedValue from "./hooks/useDebouncedValue.js";

export default function App() {
  // ここだけ自分のAPIに合わせてOK（例: Netlify Function）
  // 返り値は { nodes: [{id,name,...}], links:[{source,target,value?}] } を想定
  const DATA_URL = "/.netlify/functions/api/graph?limit=10000&includeGroups=1";

  const [data, setData] = useState({ nodes: [], links: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 180);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      setLoading(true);
      setError("");

      try {
        const res = await fetch(DATA_URL);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const json = await res.json();

        // フィルタは一切しない：来た全件をそのまま使う
        const nodes = Array.isArray(json.nodes) ? json.nodes : [];
        const links = Array.isArray(json.links) ? json.links : [];

        if (!cancelled) {
          setData({ nodes, links });
        }
      } catch (e) {
        if (!cancelled) setError(String(e?.message || e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    run();
    return () => {
      cancelled = true;
    };
  }, []);

  const stats = useMemo(() => {
    return {
      nodes: data.nodes.length,
      links: data.links.length
    };
  }, [data]);

  const onClear = () => {
    setQuery("");
    // ズーム解除は Graph 側の clear でやる（Appは query だけ戻す）
    // Graphへは key を変えて再生成…はしない（暴れる原因）
  };

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div style={styles.titleRow}>
          <div style={styles.title}>日本の音楽ネットワーク</div>
          <div style={styles.meta}>
            nodes: {stats.nodes} / links: {stats.links}
          </div>
        </div>

        <div style={styles.controls}>
          <input
            style={styles.input}
            placeholder="アーティスト名で検索（部分一致）"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button style={styles.button} onClick={onClear}>
            クリア
          </button>
        </div>

        {loading && <div style={styles.info}>読み込み中…</div>}
        {error && <div style={styles.error}>Error: {error}</div>}
      </header>

      {/* 表示領域を広げる：残り全部をグラフに */}
      <main style={styles.main}>
        <NetworkGraph
          nodes={data.nodes}
          links={data.links}
          query={debouncedQuery}
          queryRaw={query}
        />
      </main>
    </div>
  );
}

const styles = {
page: {
  height: "100%",   // ← 100vh をやめる
  width: "100%",
  display: "flex",
  flexDirection: "column",
  background: "#0b0f19",
  color: "#e8eefc"
}
,
  header: {
    padding: "12px 14px",
    borderBottom: "1px solid rgba(255,255,255,0.08)"
  },
  titleRow: {
    display: "flex",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 12
  },
  title: {
    fontSize: 18,
    fontWeight: 700
  },
  meta: {
    fontSize: 12,
    opacity: 0.8
  },
  controls: {
    marginTop: 10,
    display: "flex",
    gap: 10,
    alignItems: "center"
  },
  input: {
    flex: 1,
    minWidth: 220,
    padding: "10px 12px",
    borderRadius: 10,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(255,255,255,0.06)",
    color: "#e8eefc",
    outline: "none"
  },
  button: {
    padding: "10px 12px",
    borderRadius: 10,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(255,255,255,0.10)",
    color: "#e8eefc",
    cursor: "pointer",
    whiteSpace: "nowrap"
  },
  info: {
    marginTop: 10,
    fontSize: 12,
    opacity: 0.85
  },
  error: {
    marginTop: 10,
    fontSize: 12,
    color: "#ff8ea0"
  },
main: {
  flex: 1,
  minHeight: 0,
  minWidth: 0,
  display: "flex"
}
};
