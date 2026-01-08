import React, { useCallback, useMemo, useState } from "react";
import NetworkGraph from "./NetworkGraph";
import ArtistDetailPanel from "./ArtistDetailPanel";
import { useApi } from "../hooks/useApi";

const norm = (s) => String(s || "").trim().toLowerCase();

export default function Dashboard() {
  const [selectedArtistId, setSelectedArtistId] = useState("");
  const [search, setSearch] = useState("");
  const [resetViewSignal, setResetViewSignal] = useState(0);

  const { meta, graphRes, loading, error, urls } = useApi();

  // ★重要: 関数参照を固定（これが無いと検索入力のたびにグラフが再初期化されがち）
  const onPickArtist = useCallback((id) => {
    setSelectedArtistId(id);
  }, []);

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

  return (
    <div style={{ maxWidth: 1400, margin: "20px auto", padding: "0 16px", fontFamily: "system-ui, -apple-system, Segoe UI, Roboto" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "end", gap: 16, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 40 }}>Japanese Music Visual Atlas</h1>
          <div style={{ marginTop: 6, color: "#444" }}>Wikidata → 自作API → ネットワーク</div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          {loading ? (
            <span style={{ padding: "4px 10px", borderRadius: 999, background: "#eee" }}>loading...</span>
          ) : (
            <span style={{ padding: "4px 10px", borderRadius: 999, background: "#e7ffe7" }}>ready</span>
          )}
          {error ? <span style={{ padding: "4px 10px", borderRadius: 999, background: "#ffe7e7" }}>{error}</span> : null}
        </div>
      </header>

      <div style={{ marginTop: 12, border: "1px solid #eee", borderRadius: 12, padding: 12, display: "grid", gridTemplateColumns: "1fr 520px", gap: 12, alignItems: "start" }}>
        <div style={{ display: "flex", gap: 18, flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ fontWeight: 900 }}>stats</div>
          <div style={{ color: "#444", fontSize: 13 }}>
            nodes: <b>{graphRes?.stats?.node_count ?? 0}</b> / links: <b>{graphRes?.stats?.link_count ?? 0}</b>
          </div>
          <div style={{ color: "#666", fontSize: 12 }}>
            regions: {(meta?.regions || []).length} / tags: {(meta?.tag_pool || []).length}
          </div>
          <div style={{ marginLeft: "auto", fontSize: 12, color: "#666", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
            <span><b>meta</b> {urls.meta}</span>
            <span style={{ marginLeft: 10 }}><b>graph</b> {urls.graph}</span>
          </div>
        </div>

        <div style={{ borderLeft: "1px solid #eee", paddingLeft: 12 }}>
          <div style={{ fontWeight: 900, marginBottom: 6 }}>artist search</div>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="アーティスト名で検索（例: YOASOBI）"
              style={{ width: "100%", padding: "8px 10px", borderRadius: 10, border: "1px solid #ccc" }}
            />
            <button
              type="button"
              onClick={clearSearch}
              style={{ padding: "8px 10px", borderRadius: 10, border: "1px solid #ccc", background: "#fff" }}
            >
              クリア
            </button>
          </div>

          {search.trim() && (
            <div style={{ marginTop: 8, border: "1px solid #eee", borderRadius: 10, overflow: "hidden" }}>
              {candidates.length === 0 ? (
                <div style={{ padding: 10, color: "#666", fontSize: 12 }}>一致なし</div>
              ) : (
                <ul style={{ listStyle: "none", margin: 0, padding: 0, maxHeight: 220, overflow: "auto" }}>
                  {candidates.map((a) => (
                    <li key={a.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedArtistId(a.id)}
                        style={{
                          width: "100%",
                          textAlign: "left",
                          padding: "10px 10px",
                          border: "none",
                          borderTop: "1px solid #f2f2f2",
                          background: a.id === selectedArtistId ? "#111" : "#fff",
                          color: a.id === selectedArtistId ? "#fff" : "#111",
                          cursor: "pointer"
                        }}
                      >
                        <div style={{ fontWeight: 800 }}>{a.name}</div>
                        <div style={{ fontSize: 12, opacity: 0.8 }}>
                          id: {a.id} / region: {a.region || "unknown"}
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 380px", gap: 14, alignItems: "start", marginTop: 14 }}>
        <section style={{ border: "1px solid #ddd", borderRadius: 12, padding: 12 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 22 }}>ネットワーク graph</h2>
            <div style={{ color: "#666", marginTop: 4, fontSize: 12 }}>
              青=artist / オレンジ=group（クリックで右に詳細）
              {search.trim() ? <span> / 検索ヒットを強調</span> : null}
            </div>
          </div>

          <NetworkGraph
            graph={graphRes}
            onPickArtist={onPickArtist}
            height={720}
            searchQuery={search}
            selectedArtistId={selectedArtistId}
            resetViewSignal={resetViewSignal}
          />
        </section>

        <aside>
          <ArtistDetailPanel selectedArtistId={selectedArtistId} />
        </aside>
      </div>
    </div>
  );
}
