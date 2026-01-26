import React, { useCallback, useMemo, useState } from "react";
import NetworkGraph from "./NetworkGraph.jsx";
import ArtistDetailPanel from "./ArtistDetailPanel.jsx";
import { useApi } from "../hooks/useApi.js";

const norm = (s) => String(s || "").trim().toLowerCase();

export default function Dashboard() {
  const [selectedArtistId, setSelectedArtistId] = useState("");
  const [search, setSearch] = useState("");
  const [resetViewSignal, setResetViewSignal] = useState(0);

  const [focusSignal, setFocusSignal] = useState(0);
  const [autoFocus, setAutoFocus] = useState(true);

  const { meta, graphRes, loading, error, urls } = useApi();

  const onPickArtist = useCallback(
    (id) => {
      setSelectedArtistId(id);
      if (autoFocus) setFocusSignal((n) => n + 1);
    },
    [autoFocus]
  );

  const candidates = useMemo(() => {
    const q = norm(search);
    if (!q) return [];
    const artists = (graphRes?.nodes || []).filter((n) => n.kind === "artist");
    const hits = artists.filter((a) => norm(a.name).includes(q));
    hits.sort((a, b) => norm(a.name).localeCompare(norm(b.name)));
    return hits.slice(0, 20);
  }, [graphRes, search]);

  const clearSearch = () => {
    setSearch("");
    setSelectedArtistId("");
    setResetViewSignal((n) => n + 1);
  };

  const focusToSelected = () => {
    if (!selectedArtistId) return;
    setFocusSignal((n) => n + 1);
  };

  return (
    <div
      style={{
        maxWidth: 1400,
        margin: "20px auto",
        padding: "0 16px",
        fontFamily: "system-ui, -apple-system, Segoe UI, Roboto",
        color: "#e8eefc"
      }}
    >
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "end", gap: 16, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 34 }}>日本の音楽ネットワーク</h1>
          {/* ★サブタイトル削除 */}
        </div>

        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          {loading ? (
            <span style={{ padding: "4px 10px", borderRadius: 999, background: "rgba(255,255,255,0.08)" }}>loading...</span>
          ) : (
            <span style={{ padding: "4px 10px", borderRadius: 999, background: "rgba(0,255,120,0.12)" }}>ready</span>
          )}
          {error ? <span style={{ padding: "4px 10px", borderRadius: 999, background: "rgba(255,0,0,0.10)" }}>{error}</span> : null}
        </div>
      </header>

      <div
        style={{
          marginTop: 12,
          border: "1px solid rgba(255,255,255,0.10)",
          borderRadius: 12,
          padding: 12,
          display: "grid",
          gridTemplateColumns: "1fr 560px",
          gap: 12,
          alignItems: "start",
          background: "rgba(255,255,255,0.03)"
        }}
      >
        <div style={{ display: "flex", gap: 18, flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ fontWeight: 900 }}>stats</div>
          <div style={{ color: "rgba(255,255,255,0.85)", fontSize: 13 }}>
            nodes: <b>{graphRes?.stats?.node_count ?? 0}</b> / links: <b>{graphRes?.stats?.link_count ?? 0}</b>
          </div>
          <div style={{ color: "rgba(255,255,255,0.65)", fontSize: 12 }}>
            regions: {(meta?.regions || []).length} / tags: {(meta?.tag_pool || []).length}
          </div>

          <div style={{ marginLeft: "auto", fontSize: 12, color: "rgba(255,255,255,0.55)", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
            <span>
              <b>meta</b> {urls.meta}
            </span>
            <span style={{ marginLeft: 10 }}>
              <b>graph</b> {urls.graph}
            </span>
          </div>
        </div>

        <div style={{ borderLeft: "1px solid rgba(255,255,255,0.10)", paddingLeft: 12 }}>
          <div style={{ fontWeight: 900, marginBottom: 6 }}>artist search</div>

          <div style={{ display: "flex", gap: 8 }}>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="アーティスト名で検索"
              style={{
                width: "100%",
                padding: "8px 10px",
                borderRadius: 10,
                border: "1px solid rgba(255,255,255,0.14)",
                background: "rgba(255,255,255,0.06)",
                color: "#e8eefc",
                outline: "none"
              }}
            />
            <button
              type="button"
              onClick={clearSearch}
              style={{
                padding: "8px 10px",
                borderRadius: 10,
                border: "1px solid rgba(255,255,255,0.14)",
                background: "rgba(255,255,255,0.06)",
                color: "#e8eefc",
                cursor: "pointer"
              }}
            >
              クリア
            </button>
          </div>

          <div style={{ marginTop: 8, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 12, color: "rgba(255,255,255,0.80)" }}>
              <input type="checkbox" checked={autoFocus} onChange={(e) => setAutoFocus(e.target.checked)} />
              自動でノードへ移動
            </label>

            <button
              type="button"
              onClick={focusToSelected}
              disabled={!selectedArtistId}
              style={{
                padding: "6px 10px",
                borderRadius: 10,
                border: "1px solid rgba(255,255,255,0.14)",
                background: selectedArtistId ? "rgba(255,255,255,0.90)" : "rgba(255,255,255,0.08)",
                color: selectedArtistId ? "#111" : "rgba(255,255,255,0.45)",
                cursor: selectedArtistId ? "pointer" : "not-allowed"
              }}
            >
              選択中ノードへ移動
            </button>

            <button
              type="button"
              onClick={() => setResetViewSignal((n) => n + 1)}
              style={{
                padding: "6px 10px",
                borderRadius: 10,
                border: "1px solid rgba(255,255,255,0.14)",
                background: "rgba(255,255,255,0.06)",
                color: "#e8eefc",
                cursor: "pointer"
              }}
            >
              ズームリセット
            </button>
          </div>

          {search.trim() && (
            <div style={{ marginTop: 8, border: "1px solid rgba(255,255,255,0.10)", borderRadius: 10, overflow: "hidden" }}>
              {candidates.length === 0 ? (
                <div style={{ padding: 10, color: "rgba(255,255,255,0.65)", fontSize: 12 }}>一致なし</div>
              ) : (
                <ul style={{ listStyle: "none", margin: 0, padding: 0, maxHeight: 240, overflow: "auto" }}>
                  {candidates.map((a) => (
                    <li key={a.id} style={{ borderTop: "1px solid rgba(255,255,255,0.08)" }}>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 8, padding: 10 }}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedArtistId(a.id);
                            if (autoFocus) setFocusSignal((n) => n + 1);
                          }}
                          style={{
                            textAlign: "left",
                            border: "none",
                            background: "transparent",
                            cursor: "pointer",
                            padding: 0,
                            color: "#e8eefc"
                          }}
                        >
                          <div style={{ fontWeight: 800 }}>{a.name}</div>
                          <div style={{ fontSize: 12, opacity: 0.8 }}>
                            id: {a.id} / region: {a.region || "unknown"}
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedArtistId(a.id);
                            setFocusSignal((n) => n + 1);
                          }}
                          style={{
                            padding: "6px 10px",
                            borderRadius: 10,
                            border: "1px solid rgba(255,255,255,0.14)",
                            background: "rgba(255,255,255,0.06)",
                            color: "#e8eefc",
                            cursor: "pointer",
                            height: 34,
                            alignSelf: "center"
                          }}
                        >
                          移動
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 380px", gap: 14, alignItems: "start", marginTop: 14 }}>
        <section style={{ border: "1px solid rgba(255,255,255,0.10)", borderRadius: 12, padding: 12, background: "rgba(255,255,255,0.03)" }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20 }}>ネットワーク graph</h2>
            <div style={{ color: "rgba(255,255,255,0.70)", marginTop: 4, fontSize: 12 }}>
              青=artist / オレンジ=group（クリックで右に詳細）
              {search.trim() ? <span> / 検索ヒットを強調</span> : null}
            </div>
          </div>

          <NetworkGraph
            graph={graphRes}
            onPickArtist={onPickArtist}
            height={760}
            searchQuery={search}
            selectedArtistId={selectedArtistId}
            resetViewSignal={resetViewSignal}
            focusNodeId={selectedArtistId}
            focusSignal={focusSignal}
          />
        </section>

        <aside>
          <ArtistDetailPanel selectedArtistId={selectedArtistId} />
        </aside>
      </div>
    </div>
  );
}
