import React, { useEffect, useMemo, useRef } from "react";
import * as d3 from "d3";

const norm = (s) => String(s || "").trim().toLowerCase();

export default function NetworkGraph({
  graph,
  onPickArtist,
  height = 520,
  searchQuery = "",
  selectedArtistId = "",
  resetViewSignal = 0,
  focusNodeId = "",
  focusSignal = 0
}) {
  const wrapRef = useRef(null);
  const svgRef = useRef(null);

  // click handler ref（初期化useEffectを安定させる）
  const pickRef = useRef(onPickArtist);
  useEffect(() => {
    pickRef.current = onPickArtist;
  }, [onPickArtist]);

  const d3StateRef = useRef({
    svg: null,
    root: null,
    zoom: null,
    sim: null,
    nodes: [],
    nodeSel: null,
    labelSel: null,
    linkSel: null
  });

  const hitSet = useMemo(() => {
    const q = norm(searchQuery);
    if (!q) return new Set();
    const set = new Set();
    (graph?.nodes || [])
      .filter((n) => n.kind === "artist")
      .forEach((n) => {
        if (norm(n.name).includes(q)) set.add(n.id);
      });
    return set;
  }, [graph, searchQuery]);

  // ① 初期化（graphが変わった時だけ）
  useEffect(() => {
    const wrapEl = wrapRef.current;
    const svgEl = svgRef.current;
    if (!wrapEl || !svgEl) return;

    const width = wrapEl.clientWidth || 900;

    const svg = d3.select(svgEl);
    svg.selectAll("*").remove();
    svg.attr("viewBox", `0 0 ${width} ${height}`);

    const root = svg.append("g");

    const zoom = d3.zoom().on("zoom", (ev) => {
      root.attr("transform", ev.transform);
    });

    svg.call(zoom);

    const nodes = (graph?.nodes || []).map((d) => ({ ...d }));
    const links = (graph?.links || []).map((d) => ({ ...d }));

    const linkSel = root
      .append("g")
      .selectAll("line")
      .data(links)
      .join("line")
      .attr("stroke", "rgba(255,255,255,0.6)")
      .attr("stroke-opacity", 0.14)
      .attr("stroke-width", 1);

    const nodeSel = root
      .append("g")
      .selectAll("circle")
      .data(nodes)
      .join("circle")
      .attr("r", (d) => (d.kind === "group" ? 7 : 5))
      .attr("fill", (d) => (d.kind === "group" ? "#ff7a00" : "#2a6fdb"))
      .attr("stroke", "#0b0f19")
      .attr("stroke-width", 0.6)
      .style("cursor", "pointer");

    const labelSel = root
      .append("g")
      .selectAll("text")
      .data(nodes)
      .join("text")
      .text((d) => d.name || d.id)
      .attr("font-size", 10)
      .attr("dx", 8)
      .attr("dy", 3)
      .attr("fill", "rgba(255,255,255,0.85)")
      .attr("opacity", 0.82)
      .style("pointer-events", "none");

    const sim = d3
      .forceSimulation(nodes)
      .force("link", d3.forceLink(links).id((d) => d.id).distance(60).strength(0.8))
      .force("charge", d3.forceManyBody().strength(-140))
      .force("center", d3.forceCenter(width / 2, height / 2))
      .force("collide", d3.forceCollide().radius((d) => (d.kind === "group" ? 12 : 10)));

    nodeSel.call(
      d3
        .drag()
        .on("start", (ev, d) => {
          if (!ev.active) sim.alphaTarget(0.3).restart();
          d.fx = d.x;
          d.fy = d.y;
        })
        .on("drag", (ev, d) => {
          d.fx = ev.x;
          d.fy = ev.y;
        })
        .on("end", (ev, d) => {
          if (!ev.active) sim.alphaTarget(0);
          d.fx = null;
          d.fy = null;
        })
    );

    nodeSel.on("click", (_, d) => {
      if (d.kind === "artist") pickRef.current?.(d.id);
    });

    sim.on("tick", () => {
      linkSel
        .attr("x1", (d) => d.source.x)
        .attr("y1", (d) => d.source.y)
        .attr("x2", (d) => d.target.x)
        .attr("y2", (d) => d.target.y);

      nodeSel.attr("cx", (d) => d.x).attr("cy", (d) => d.y);
      labelSel.attr("x", (d) => d.x).attr("y", (d) => d.y);
    });

    d3StateRef.current = { svg, root, zoom, sim, nodes, nodeSel, labelSel, linkSel };

    svg.call(zoom.transform, d3.zoomIdentity);

    return () => {
      sim.stop();
    };
  }, [graph, height]);

  // ② 強調（検索/選択）
  useEffect(() => {
    const st = d3StateRef.current;
    if (!st.nodeSel || !st.labelSel || !st.linkSel) return;

    const hasHits = hitSet.size > 0;
    const hasSelected = !!selectedArtistId;

    st.nodeSel
      .attr("opacity", (d) => {
        if (hasSelected) {
          if (d.id === selectedArtistId) return 1;
          return d.kind === "group" ? 0.25 : 0.12;
        }
        if (hasHits) {
          if (d.kind !== "artist") return 0.25;
          return hitSet.has(d.id) ? 1 : 0.10;
        }
        return 1;
      })
      .attr("stroke-width", (d) => {
        if (d.id === selectedArtistId) return 2.6;
        if (hitSet.has(d.id)) return 2.0;
        return 0.6;
      });

    st.labelSel.attr("opacity", (d) => {
      if (hasSelected) {
        if (d.id === selectedArtistId) return 0.98;
        return d.kind === "group" ? 0.15 : 0.06;
      }
      if (hasHits) {
        if (d.kind !== "artist") return 0.12;
        return hitSet.has(d.id) ? 0.95 : 0.06;
      }
      return 0.82;
    });

    st.linkSel.attr("stroke-opacity", () => {
      if (hasSelected || hasHits) return 0.10;
      return 0.14;
    });
  }, [hitSet, selectedArtistId]);

  // ③ ズームリセット
  useEffect(() => {
    const st = d3StateRef.current;
    if (!st.svg || !st.zoom) return;
    st.svg
      .transition()
      .duration(250)
      .call(st.zoom.transform, d3.zoomIdentity);
  }, [resetViewSignal]);

  // ④ 指定ノードへ移動（ズーム＆センタリング）
  useEffect(() => {
    const st = d3StateRef.current;
    if (!st.svg || !st.zoom) return;
    if (!focusNodeId) return;

    const width = wrapRef.current?.clientWidth || 900;
    const target = (st.nodes || []).find((n) => n.id === focusNodeId);
    if (!target || !Number.isFinite(target.x) || !Number.isFinite(target.y)) return;

    const k = 1.8;
    const tx = width / 2 - target.x * k;
    const ty = height / 2 - target.y * k;

    st.svg
      .transition()
      .duration(350)
      .call(st.zoom.transform, d3.zoomIdentity.translate(tx, ty).scale(k));
  }, [focusSignal, focusNodeId, height]);

  return (
    <div>
      <div ref={wrapRef} style={{ border: "1px solid rgba(255,255,255,0.10)", borderRadius: 12, overflow: "hidden", marginTop: 8, background: "rgba(0,0,0,0.12)" }}>
        <svg ref={svgRef} style={{ width: "100%", height, display: "block" }} />
      </div>
    </div>
  );
}
