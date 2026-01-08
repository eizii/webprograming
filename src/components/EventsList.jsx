import React, { useMemo } from "react";

const groupByYear = (events) => {
  const m = new Map();
  events.forEach((e) => {
    if (!m.has(e.year)) m.set(e.year, []);
    m.get(e.year).push(e);
  });
  const years = Array.from(m.keys()).sort((a, b) => a - b);
  return years.map((y) => ({ year: y, items: m.get(y) }));
};

export default function EventsList({ events, selectedEventId, onSelect }) {
  const grouped = useMemo(() => groupByYear(events || []), [events]);

  if (!events || events.length === 0) {
    return <div style={{ color: "#666", marginTop: 8 }}>条件に一致するイベントがありません</div>;
  }

  return (
    <div style={{ display: "grid", gap: 12, marginTop: 10 }}>
      {grouped.map((g) => (
        <div key={g.year} style={{ border: "1px solid #eee", borderRadius: 12, padding: 12 }}>
          <div style={{ fontSize: 18, fontWeight: 800 }}>{g.year}</div>
          <ul style={{ margin: "8px 0 0", paddingLeft: 18 }}>
            {g.items.map((e) => {
              const active = e.id === selectedEventId;
              return (
                <li key={e.id} style={{ margin: "6px 0" }}>
                  <button
                    type="button"
                    onClick={() => onSelect(e)}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      border: "1px solid #ddd",
                      borderRadius: 10,
                      padding: 10,
                      background: active ? "#111" : "#fff",
                      color: active ? "#fff" : "#111",
                      cursor: "pointer"
                    }}
                  >
                    <div style={{ fontWeight: 750 }}>
                      <span style={{ display: "inline-block", minWidth: 70, opacity: 0.85 }}>
                        {e.region}
                      </span>
                      {e.title}
                    </div>
                    <div style={{ fontSize: 12, opacity: 0.85, marginTop: 2 }}>
                      tags: {(e.tags || []).join(", ")}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
