import React, { useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";

export default function NetworkGraph({ nodes, links, query, queryRaw }) {
  const wrapRef = useRef(null);
  const svgRef = useRef(null);

  // D3オブジェクト保持（再生成を避ける）
  const simRef = useRef(null);
  const zoomRef = useRef(null);
  const gRef = useRef(null);
  const nodeSelRef = useRef(null);
  const linkSelRef = useRef(null);
  const labelSelRef = useRef(null);

  const [size, setSize] = useState({ w: 800, h: 600 });

  // サイズ監視
  useEffect(() => {
    if (!wrapRef.current) return;

    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      setSize({ w: Math.max(320, rect.width), h: Math.max(240, rect.height) });
    });

    ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, []);

  // データ整形：source/targetをidに揃える（D3が参照を差し替えるためコピー）
  const graph = useMemo(() => {
    const ns = (Array.isArray(nodes) ? nodes : []).map((d) => ({
      ...d,
      id: String(d.id),
      name: String(d.name ?? d.label ?? d.id ?? "")
    }));

    const idSet = new Set(ns.map((d) => d.id));

    const ls = (Array.isArray(links) ? links : [])
      .map((d) => {
        const s = typeof d.source === "object" ? d.source?.id : d.source;
        const t = typeof d.target === "object" ? d.target?.id : d.target;
        return {
          ...d,
          source: String(s),
          target: String(t),
          value: Number.isFinite(d.value) ? d.value : 1
        };
      })
      .filter((d) => idSet.has(d.source) && idSet.has(d.target));

    return { nodes: ns, links: ls };
  }, [nodes, links]);

  // 初期化（SVG, zoom, group）— 1回だけ
  useEffect(() => {
    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    svg
      .attr("viewBox", `0 0 ${size.w} ${size.h}`)
      .style("background", "transparent");

    const g = svg.append("g");
    gRef.current = g;

    const zoom = d3
      .zoom()
      .scaleExtent([0.15, 4])
      .on("zoom", (event) => {
        g.attr("transform", event.transform);
      });

    svg.call(zoom);
    zoomRef.current = zoom;

    return () => {
      svg.on(".zoom", null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // viewBox更新（領域を広く・リサイズ対応）
  useEffect(() => {
    const svg = d3.select(svgRef.current);
    svg.attr("viewBox", `0 0 ${size.w} ${size.h}`);

    // 中心力も更新
    if (simRef.current) {
      simRef.current.force("center", d3.forceCenter(size.w / 2, size.h / 2));
      simRef.current.alpha(0.2).restart();
    }
  }, [size.w, size.h]);

  // グラフ構築（nodes/linksが変わったときだけ）
  useEffect(() => {
    const { nodes: ns, links: ls } = graph;
    const g = gRef.current;
    if (!g) return;

    // 既存削除
    g.selectAll("*").remove();

    // リンク
    const link = g
      .append("g")
      .attr("stroke", "rgba(255,255,255,0.16)")
      .attr("stroke-width", 1)
      .selectAll("line")
      .data(ls, (d) => `${d.source}__${d.target}`)
      .join("line")
      .attr("stroke-opacity", 0.5);

    // ノード
    const node = g
      .append("g")
      .selectAll("circle")
      .data(ns, (d) => d.id)
      .join("circle")
      .attr("r", (d) => {
        const v = Number.isFinite(d.size) ? d.size : 4;
        return Math.max(3, Math.min(12, v));
      })
      .attr("fill", "rgba(120,180,255,0.9)")
      .attr("stroke", "rgba(255,255,255,0.35)")
      .attr("stroke-width", 1)
      .style("cursor", "grab");

    // ラベル（名前を表示）
    const label = g
      .append("g")
      .selectAll("text")
      .data(ns, (d) => d.id)
      .join("text")
      .text((d) => d.name)
      .attr("font-size", 11)
      .attr("fill", "rgba(255,255,255,0.85)")
      .attr("paint-order", "stroke")
      .attr("stroke", "rgba(0,0,0,0.45)")
      .attr("stroke-width", 3)
      .attr("pointer-events", "none"); // ラベルでドラッグ阻害しない

    // drag
    const drag = d3
      .drag()
      .on("start", (event, d) => {
        if (!event.active && simRef.current) simRef.current.alphaTarget(0.25).restart();
        d.fx = d.x;
        d.fy = d.y;
      })
      .on("drag", (event, d) => {
        d.fx = event.x;
        d.fy = event.y;
      })
      .on("end", (event, d) => {
        if (!event.active && simRef.current) simRef.current.alphaTarget(0);
        d.fx = null;
        d.fy = null;
      });

    node.call(drag);

    // simulation（ここはデータ変更時のみ作る）
    const sim = d3
      .forceSimulation(ns)
      .force(
        "link",
        d3
          .forceLink(ls)
          .id((d) => d.id)
          .distance(35)
          .strength(0.35)
      )
      .force("charge", d3.forceManyBody().strength(-90))
      .force("collide", d3.forceCollide().radius(10))
      .force("center", d3.forceCenter(size.w / 2, size.h / 2));

    sim.on("tick", () => {
      link
        .attr("x1", (d) => d.source.x)
        .attr("y1", (d) => d.source.y)
        .attr("x2", (d) => d.target.x)
        .attr("y2", (d) => d.target.y);

      node.attr("cx", (d) => d.x).attr("cy", (d) => d.y);

      // ラベル位置：ノード右上に少しずらす
      label.attr("x", (d) => d.x + 8).attr("y", (d) => d.y - 8);
    });

    simRef.current = sim;
    nodeSelRef.current = node;
    linkSelRef.current = link;
    labelSelRef.current = label;

    // 初期ズーム：全体が見えるように軽く引く
    resetZoom(false);

    return () => {
      sim.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graph, size.w, size.h]);

  // 検索：データを作り直さず「見た目だけ」更新（暴れない）
  useEffect(() => {
    const q = (query || "").trim().toLowerCase();

    const node = nodeSelRef.current;
    const link = linkSelRef.current;
    const label = labelSelRef.current;

    if (!node || !link || !label) return;

    if (!q) {
      node.attr("opacity", 1).attr("stroke-width", 1);
      label.attr("opacity", 1).attr("font-weight", 400);
      link.attr("opacity", 0.5);
      return;
    }

    const hit = new Set();
    graph.nodes.forEach((d) => {
      if (String(d.name).toLowerCase().includes(q)) hit.add(d.id);
    });

    node
      .attr("opacity", (d) => (hit.has(d.id) ? 1 : 0.15))
      .attr("stroke-width", (d) => (hit.has(d.id) ? 2.5 : 1));

    label
      .attr("opacity", (d) => (hit.has(d.id) ? 1 : 0.15))
      .attr("font-weight", (d) => (hit.has(d.id) ? 800 : 400));

    link.attr("opacity", (d) => {
      const s = typeof d.source === "object" ? d.source.id : d.source;
      const t = typeof d.target === "object" ? d.target.id : d.target;
      return hit.has(String(s)) || hit.has(String(t)) ? 0.65 : 0.05;
    });
  }, [query, graph.nodes]);

  const resetZoom = (animate = true) => {
    const svg = d3.select(svgRef.current);
    if (!zoomRef.current) return;

    const t = d3.zoomIdentity;

    if (animate) {
      svg
        .transition()
        .duration(220)
        .call(zoomRef.current.transform, t);
    } else {
      svg.call(zoomRef.current.transform, t);
    }
  };

  // Appの「クリア」ボタンだけだとズーム解除されない問題をここで対処
  // queryRaw が空になったら、ズームも戻す（意図：ユーザーがクリアした）
  useEffect(() => {
    if (queryRaw === "") resetZoom(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryRaw]);

  return (
    <div ref={wrapRef} style={styles.wrap}>
      <div style={styles.hint}>
        ドラッグ: ノード移動 / ホイール: ズーム / 背景ドラッグ: 移動
      </div>
      <svg ref={svgRef} style={styles.svg} />
    </div>
  );
}

const styles = {
  wrap: {
    position: "relative",
    flex: 1,
    minWidth: 0,
    minHeight: 0
  },
  svg: {
    width: "100%",
    height: "100%",
    display: "block"
  },
  hint: {
    position: "absolute",
    left: 10,
    bottom: 10,
    fontSize: 12,
    opacity: 0.75,
    padding: "6px 8px",
    borderRadius: 10,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.06)",
    pointerEvents: "none"
  }
};
