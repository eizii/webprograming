import React from "react";

const Chip = ({ active, onClick, children }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        padding: "4px 8px",
        borderRadius: 8,
        border: "1px solid #ccc",
        background: active ? "#111" : "#fff",
        color: active ? "#fff" : "#111",
        cursor: "pointer",
        fontSize: 12
      }}
    >
      {children}
    </button>
  );
};

const uniq = (arr) => Array.from(new Set(arr));

export default function FilterPanel({ meta, filters, yearMin, yearMax, onChange }) {
  const regionOptions = meta?.regions?.length ? meta.regions : [];
  const tagOptions = meta?.tag_pool?.length ? meta.tag_pool : [];

  const setRangeSafe = (nextFrom, nextTo) => {
    const f = Math.max(yearMin, Math.min(yearMax, Number(nextFrom)));
    const t = Math.max(yearMin, Math.min(yearMax, Number(nextTo)));
    const from = Math.min(f, t);
    const to = Math.max(f, t);
    onChange({ ...filters, from, to });
  };

  const toggleInList = (list, value) => {
    if (list.includes(value)) return list.filter((x) => x !== value);
    return [...list, value];
  };

  // ★追加：ワンクリックで人数を増やす
  const applyAll = () => {
    onChange({
      ...filters,
      from: yearMin,
      to: yearMax,
      regions: regionOptions.length ? regionOptions : filters.regions,
      tags: [],     // ← tags を空にするのが超重要（Wikidata勢が出る）
      q: ""
    });
  };

  // ★追加：Wikidataタグだけに絞る（「増えた！」確認用）
  const applyWikidataOnly = () => {
    onChange({
      ...filters,
      from: yearMin,
      to: yearMax,
      regions: regionOptions.length ? regionOptions : filters.regions,
      tags: tagOptions.includes("wikidata") ? ["wikidata"] : [],
      q: ""
    });
  };

  const clearSearch = () => onChange({ ...filters, q: "" });
  const clearTags = () => onChange({ ...filters, tags: [] });

  const selectAllRegions = () => {
    onChange({ ...filters, regions: regionOptions.length ? regionOptions : filters.regions });
  };

  const clearRegions = () => onChange({ ...filters, regions: [] });

  return (
    <div>
      <h2 style={{ margin: 0, fontSize: 22 }}>フィルタ</h2>

      <div style={{ marginTop: 10, display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" onClick={applyAll} style={{ padding: "6px 10px", borderRadius: 10 }}>
          全件表示（500人出す）
        </button>
        <button type="button" onClick={applyWikidataOnly} style={{ padding: "6px 10px", borderRadius: 10 }}>
          Wikidataのみ
        </button>
        <button type="button" onClick={clearTags} style={{ padding: "6px 10px", borderRadius: 10 }}>
          tagsクリア
        </button>
      </div>

      <div style={{ marginTop: 14 }}>
        <div style={{ fontWeight: 700 }}>期間</div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginTop: 8 }}>
          <label>
            from{" "}
            <input
              value={filters.from}
              onChange={(e) => setRangeSafe(e.target.value, filters.to)}
              type="number"
              min={yearMin}
              max={yearMax}
              style={{ width: 120 }}
            />
          </label>
          <label>
            to{" "}
            <input
              value={filters.to}
              onChange={(e) => setRangeSafe(filters.from, e.target.value)}
              type="number"
              min={yearMin}
              max={yearMax}
              style={{ width: 120 }}
            />
          </label>
          <div style={{ color: "#666", fontSize: 12 }}>range: {yearMin} - {yearMax}</div>
        </div>
      </div>

      <div style={{ marginTop: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
          <div style={{ fontWeight: 700 }}>地域</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <button type="button" onClick={selectAllRegions}>全選択</button>
            <button type="button" onClick={clearRegions}>全解除</button>
          </div>
        </div>

        {regionOptions.length === 0 ? (
          <div style={{ color: "#666", marginTop: 6 }}>meta 未取得</div>
        ) : (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
            {regionOptions.map((r) => (
              <Chip
                key={r}
                active={filters.regions.includes(r)}
                onClick={() => onChange({ ...filters, regions: uniq(toggleInList(filters.regions, r)) })}
              >
                {r}
              </Chip>
            ))}
          </div>
        )}
      </div>

      <div style={{ marginTop: 14 }}>
        <div style={{ fontWeight: 700 }}>タグ</div>
        {tagOptions.length === 0 ? (
          <div style={{ color: "#666", marginTop: 6 }}>タグが空です</div>
        ) : (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
            {tagOptions.map((t) => (
              <Chip
                key={t}
                active={filters.tags.includes(t)}
                onClick={() => onChange({ ...filters, tags: uniq(toggleInList(filters.tags, t)) })}
              >
                {t}
              </Chip>
            ))}
          </div>
        )}

        <div style={{ marginTop: 10, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <label>
            検索{" "}
            <input
              value={filters.q}
              onChange={(e) => onChange({ ...filters, q: e.target.value })}
              placeholder="イベントタイトル検索（任意）"
              style={{ width: 260 }}
            />
          </label>
          <button type="button" onClick={clearSearch}>クリア</button>
        </div>

        <div style={{ marginTop: 8, fontSize: 12, color: "#666" }}>
          ※人数が増えないときは「tagsを空」にするのが最優先（Wikidata勢が tags=["wikidata"] だけのことが多い）
        </div>
      </div>
    </div>
  );
}
