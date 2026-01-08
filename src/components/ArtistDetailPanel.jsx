import React, { useEffect, useState } from "react";

const API_BASE = "/api";

export default function ArtistDetailPanel({ selectedArtistId }) {
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    if (!selectedArtistId) {
      setDetail(null);
      setErr("");
      setLoading(false);
      return;
    }

    const ac = new AbortController();
    setLoading(true);
    setErr("");
    setDetail(null);

    fetch(`${API_BASE}/artists/${encodeURIComponent(selectedArtistId)}`, { cache: "no-store", signal: ac.signal })
      .then((r) => {
        if (!r.ok) throw new Error("artist fetch failed");
        return r.json();
      })
      .then((d) => {
        setDetail(d);
        setLoading(false);
      })
      .catch((e) => {
        if (e.name === "AbortError") return;
        setErr("artist detail fetch failed");
        setLoading(false);
      });

    return () => ac.abort();
  }, [selectedArtistId]);

  return (
    <div style={{ border: "1px solid #eee", borderRadius: 12, padding: 12 }}>
      <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 8 }}>artist detail</div>

      {!selectedArtistId && <div style={{ color: "#666", fontSize: 13 }}>artist ノードをクリックすると詳細が出る</div>}
      {loading && <div>loading...</div>}
      {err && <div style={{ color: "crimson" }}>{err}</div>}

      {detail?.artist && (
        <div>
          <div style={{ fontSize: 18, fontWeight: 900 }}>{detail.artist.name}</div>
          <div style={{ marginTop: 6, fontSize: 13, color: "#444" }}>
            region: {detail.artist.region} / active_from: {detail.artist.active_from}
          </div>
          <div style={{ marginTop: 6, fontSize: 13, color: "#444" }}>
            tags: {(detail.artist.tags || []).join(", ")}
          </div>

          <div style={{ marginTop: 12, fontWeight: 700 }}>groups</div>
          <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
            {(detail.groups || []).map((g) => (
              <li key={g.id}>{g.name}</li>
            ))}
            {(detail.groups || []).length === 0 && <li>none</li>}
          </ul>

          <div style={{ marginTop: 12, fontWeight: 700 }}>related</div>
          <div style={{ fontSize: 12, color: "#666" }}>
            same_region: {(detail.related?.same_region || []).length}
            <br />
            same_tags: {(detail.related?.same_tags || []).length}
          </div>
        </div>
      )}
    </div>
  );
}
