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

    fetch(`${API_BASE}/artists/${encodeURIComponent(selectedArtistId)}`, {
      cache: "no-store",
      signal: ac.signal
    })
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
    <div
      style={{
        border: "1px solid rgba(255,255,255,0.10)",
        borderRadius: 12,
        padding: 12,
        position: "sticky",
        top: 12,
        background: "rgba(255,255,255,0.04)"
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
        <div style={{ fontSize: 16, fontWeight: 900 }}>artist detail</div>
        {selectedArtistId ? (
          <div style={{ fontSize: 12, color: "rgba(255,255,255,0.65)", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
            {selectedArtistId}
          </div>
        ) : null}
      </div>

      {!selectedArtistId && (
        <div style={{ marginTop: 10, color: "rgba(255,255,255,0.75)", fontSize: 13, lineHeight: 1.6 }}>
          グラフ上の <b>青いノード（artist）</b> をクリックすると、ここに詳細が表示されます。
        </div>
      )}

      {loading && <div style={{ marginTop: 10 }}>loading...</div>}
      {err && <div style={{ marginTop: 10, color: "#ff8ea0" }}>{err}</div>}

      {detail?.artist && (
        <div style={{ marginTop: 10 }}>
          <div style={{ fontSize: 18, fontWeight: 900 }}>{detail.artist.name}</div>

          {/* ★ここを丸ごと削除（region/active_from/tags） */}

          <div style={{ marginTop: 12, fontWeight: 800 }}>groups</div>
          <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
            {(detail.groups || []).map((g) => (
              <li key={g.id}>{g.name}</li>
            ))}
            {(detail.groups || []).length === 0 && <li>none</li>}
          </ul>

          <div style={{ marginTop: 12, fontWeight: 800 }}>related</div>
          <div style={{ fontSize: 12, color: "rgba(255,255,255,0.70)" }}>
            same_region: {(detail.related?.same_region || []).length}
            <br />
            same_tags: {(detail.related?.same_tags || []).length}
          </div>
        </div>
      )}
    </div>
  );
}
