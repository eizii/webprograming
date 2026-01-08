import React, { useEffect, useMemo, useRef } from "react";
import * as d3 from "d3";

const norm = (s) => String(s || "").trim().toLowerCase();

export default function NetworkGraph({ graph, onPickArtist, height = 520, searchQuery = "", selectedArtistId = "" }) {
  const wrapRef = useRef(null);
  const svgRef = useRef(null);

  // 検索ヒット集合（artistだけ）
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

  useEffect(() => {
    const wrapEl = wrapRef.current;
    const svgEl = svgRef.current;
    if (!wrapEl || !svgEl) return;

    const width = wrapEl.clientWidth || 900;

    const svg = d3.select(svgEl);
    svg.selectAll("*").remove();
    svg.attr("viewBox", `0 0 ${width} ${height}`);

    const root = svg.append("g");

    svg.call(
      d3.zoom().on("zoom", (ev) => {
        root.attr("transform", ev.transform);
      })
    );

    const nodes = (graph?.nodes || []).map((d) => ({ ...d }));
    const links = (graph?.links || []).map((d) => ({ ...d }));

    const link = root
      .append("g")
      .selectAll("line")
      .data(links)
      .join("line")
      .attr("stroke", "#999")
      .attr("stroke-opacity", 0.22)
      .attr("stroke-width", 1);

    const node = root
      .append("g")
      .selectAll("circle")
      .data(nodes)
      .join("circle")
      .attr("r", (d) => (d.kind === "group" ? 7 : 5))
      .attr("fill", (d) => (d.kind === "group" ? "#ff7a00" : "#2a6fdb"))
      .attr("stroke", "#111")
      .attr("stroke-width", 0.4)
      .style("cursor", "pointer");

    const label = root
      .append("g")
      .selectAll("text")
      .data(nodes)
      .join("text")
      .text((d) => d.name || d.id)
      .attr("font-size", 10)
      .attr("dx", 8)
      .attr("dy", 3)
      .attr("fill", "#111")
      .attr("opacity", 0.85)
      .style("pointer-events", "none");

    const sim = d3
      .forceSimulation(nodes)
      .force("link", d3.forceLink(links).id((d) => d.id).distance(60).strength(0.8))
      .force("charge", d3.forceManyBody().strength(-140))
      .force("center", d3.forceCenter(width / 2, height / 2))
      .force("collide", d3.forceCollide().radius((d) => (d.kind === "group" ? 12 : 10)));

    node.call(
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

    node.on("click", (_, d) => {
      if (d.kind === "artist") onPickArtist?.(d.id);
    });

    // ★強調適用
    const applyEmphasis = () => {
      const hasHits = hitSet.size > 0;
      const hasSelected = !!selectedArtistId;

      node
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
          return 0.4;
        });

      label.attr("opacity", (d) => {
        if (hasSelected) {
          if (d.id === selectedArtistId) return 0.98;
          return d.kind === "group" ? 0.15 : 0.06;
        }
        if (hasHits) {
          if (d.kind !== "artist") return 0.12;
          return hitSet.has(d.id) ? 0.95 : 0.06;
        }
        return 0.85;
      });

      link.attr("stroke-opacity", () => {
        if (hasSelected || hasHits) return 0.12;
        return 0.22;
      });
    };

    applyEmphasis();

    sim.on("tick", () => {
      link
        .attr("x1", (d) => d.source.x)
        .attr("y1", (d) => d.source.y)
        .attr("x2", (d) => d.target.x)
        .attr("y2", (d) => d.target.y);

      node.attr("cx", (d) => d.x).attr("cy", (d) => d.y);
      label.attr("x", (d) => d.x).attr("y", (d) => d.y);
    });

    return () => {
      sim.stop();
    };
  }, [graph, onPickArtist, height, hitSet, selectedArtistId]);

  return (
    <div>
      <div ref={wrapRef} style={{ border: "1px solid #ddd", borderRadius: 12, overflow: "hidden", marginTop: 8 }}>
        <svg ref={svgRef} style={{ width: "100%", height, display: "block" }} />
      </div>
    </div>
  );
}
