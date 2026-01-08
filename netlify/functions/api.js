// netlify/functions/api.mjs
import fs from "node:fs";
import path from "node:path";

const ok = (body, statusCode = 200) => ({
  statusCode,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  },
  body: JSON.stringify(body)
});

const err = (code, message, statusCode = 400) => ok({ error: { code, message } }, statusCode);

const toInt = (v, fallback = null) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
};

const loadDataset = () => {
  const file = path.resolve(process.cwd(), "data", "dataset.json");
  const text = fs.readFileSync(file, "utf-8");
  return JSON.parse(text);
};

const computeMeta = (ds) => {
  const regions = new Set();
  const tagPool = new Set();
  let minYear = Infinity;
  let maxYear = -Infinity;

  const scan = (obj) => {
    if (!obj) return;
    if (obj.region) regions.add(obj.region);
    if (Array.isArray(obj.tags)) obj.tags.forEach((t) => tagPool.add(t));
    if (Number.isFinite(obj.year)) {
      minYear = Math.min(minYear, obj.year);
      maxYear = Math.max(maxYear, obj.year);
    }
    if (Number.isFinite(obj.active_from)) {
      minYear = Math.min(minYear, obj.active_from);
      maxYear = Math.max(maxYear, obj.active_from);
    }
  };

  (ds.artists || []).forEach(scan);
  (ds.groups || []).forEach(scan);

  if (minYear === Infinity) minYear = 1900;
  if (maxYear === -Infinity) maxYear = new Date().getUTCFullYear();

  return {
    regions: Array.from(regions).sort(),
    tag_pool: Array.from(tagPool).sort(),
    year_range: { min: minYear, max: maxYear }
  };
};

// でかすぎるとD3が辛いので、artistを先にlimitして、そこに紐づくgroupだけ拾う
const buildGraphAll = (ds, q) => {
  const limit = toInt(q.limit, 800); // ★デフォを増やしてOK
  const includeGroups = (q.includeGroups ?? "1") !== "0";

  const artistsAll = ds.artists || [];
  const artists = Number.isFinite(limit) ? artistsAll.slice(0, Math.max(1, limit)) : artistsAll;

  const artistIds = new Set(artists.map((a) => a.id));

  const groupsById = new Map((ds.groups || []).map((g) => [g.id, g]));
  const groupIds = new Set();

  if (includeGroups) {
    artists.forEach((a) => (a.groups || []).forEach((gid) => groupIds.add(gid)));
    (ds.edges || []).forEach((ed) => {
      if (artistIds.has(ed.source) && groupsById.has(ed.target)) groupIds.add(ed.target);
      if (artistIds.has(ed.target) && groupsById.has(ed.source)) groupIds.add(ed.source);
    });
  }

  const nodes = [];

  artists.forEach((a) => {
    nodes.push({
      id: a.id,
      kind: "artist",
      name: a.name,
      region: a.region,
      active_from: a.active_from,
      tags: a.tags || []
    });
  });

  if (includeGroups) {
    Array.from(groupIds).forEach((gid) => {
      const g = groupsById.get(gid);
      if (!g) return;
      nodes.push({
        id: g.id,
        kind: "group",
        name: g.name,
        region: g.region,
        active_from: g.active_from,
        tags: g.tags || []
      });
    });
  }

  const nodeSet = new Set(nodes.map((n) => n.id));
  const links = (ds.edges || []).filter((ed) => nodeSet.has(ed.source) && nodeSet.has(ed.target));

  const linkByType = {};
  links.forEach((l) => {
    const k = l.type || "unknown";
    linkByType[k] = (linkByType[k] || 0) + 1;
  });

  return {
    nodes,
    links,
    stats: {
      node_count: nodes.length,
      link_count: links.length,
      link_by_type: linkByType
    }
  };
};

export const handler = async (event) => {
  try {
    const ds = loadDataset();

    const rawPath = event.path || "";
    const subPath = rawPath.startsWith("/.netlify/functions/api")
      ? rawPath.replace("/.netlify/functions/api", "")
      : rawPath.startsWith("/api")
        ? rawPath.replace("/api", "")
        : rawPath;

    const p = subPath.replace(/\/+$/, "");
    const q = event.queryStringParameters || {};

    if (p === "" || p === "/") {
      return ok({ ok: true, routes: ["/health", "/meta", "/artists", "/artists/:id", "/graph"] });
    }
    if (p === "/health") return ok({ ok: true });

    if (p === "/meta") return ok(computeMeta(ds));

    if (p === "/artists") {
      const artists = ds.artists || [];
      return ok({ count: artists.length, artists });
    }

    if (p.startsWith("/artists/")) {
      const id = p.split("/")[2];
      const artist = (ds.artists || []).find((a) => a.id === id);
      if (!artist) return err("NOT_FOUND", "artist not found", 404);

      const groupsById = new Map((ds.groups || []).map((g) => [g.id, g]));
      const groups = (artist.groups || []).map((gid) => groupsById.get(gid)).filter(Boolean);

      const links = (ds.edges || []).filter((ed) => ed.source === id || ed.target === id);

      const sameRegion = (ds.artists || [])
        .filter((a) => a.id !== id && a.region === artist.region)
        .map((a) => a.id);

      const tagSet = new Set(artist.tags || []);
      const sameTags = (ds.artists || [])
        .filter((a) => a.id !== id)
        .filter((a) => (a.tags || []).some((t) => tagSet.has(t)))
        .map((a) => a.id);

      return ok({
        artist,
        groups,
        links,
        related: { same_region: sameRegion, same_tags: sameTags }
      });
    }

    if (p === "/graph") {
      return ok(buildGraphAll(ds, q));
    }

    return err("NOT_FOUND", "route not found", 404);
  } catch (e) {
    return err("INTERNAL", e?.message || "internal error", 500);
  }
};
