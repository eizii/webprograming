// scripts/sync_wikidata.mjs
import fs from "node:fs";
import path from "node:path";

const DATASET_PATH = path.resolve(process.cwd(), "data", "dataset.json");
const ENDPOINT = "https://query.wikidata.org/sparql";

// ざっくり都道府県ラベル→region（必要なら増やしてOK）
const prefToRegion = (prefLabel) => {
  if (!prefLabel) return "unknown";
  if (prefLabel.includes("東京")) return "tokyo";
  if (prefLabel.includes("大阪")) return "osaka";
  if (prefLabel.includes("福岡")) return "fukuoka";
  return "unknown";
};

const qidFromUri = (uri) => {
  const m = String(uri).match(/\/(Q\d+)$/);
  return m ? m[1] : "";
};

const slugId = (qid) => `wd_${qid}`;

// WDQSはUA推奨
const USER_AGENT = "JapaneseRapRegionalVisualAtlas/1.0 (contact: your_email@example.com)";

// 対象ロール（Wikidata QID）
const ROLE = {
  musician: "Q639669",
  singer: "Q177220",
  composer: "Q36834",
  producer: "Q183945",
  dj: "Q130857"
};

// 人物: 日本国籍 + occupation が上記ロール（またはその下位）
// グループ: musical group（Q215380）に属していれば拾う
const sparql = `
SELECT ?person ?personLabel ?prefLabel ?role ?roleLabel ?group ?groupLabel ?groupInception WHERE {
  ?person wdt:P31 wd:Q5;       # human
          wdt:P27 wd:Q17.      # citizenship: Japan

  VALUES ?role { wd:${ROLE.musician} wd:${ROLE.singer} wd:${ROLE.composer} wd:${ROLE.producer} wd:${ROLE.dj} }
  ?person wdt:P106/wdt:P279* ?role.

  OPTIONAL {
    ?person wdt:P19 ?birthPlace.
    ?birthPlace wdt:P131* ?pref.
    ?pref wdt:P31 wd:Q134390.  # prefecture of Japan
  }

  OPTIONAL {
    ?person wdt:P463 ?group.               # member of
    ?group wdt:P31/wdt:P279* wd:Q215380.   # musical group
    OPTIONAL { ?group wdt:P571 ?groupInception. } # inception
  }

  SERVICE wikibase:label { bd:serviceParam wikibase:language "ja,en". }
}
LIMIT 2000
`;

async function fetchSparql(query) {
  const url = `${ENDPOINT}?format=json&query=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    headers: {
      Accept: "application/sparql-results+json",
      "User-Agent": USER_AGENT
    }
  });
  if (!res.ok) throw new Error(`WDQS failed: ${res.status}`);
  return res.json();
}

function readDataset() {
  const text = fs.readFileSync(DATASET_PATH, "utf-8");
  return JSON.parse(text);
}

function writeDataset(ds) {
  fs.writeFileSync(DATASET_PATH, JSON.stringify(ds, null, 2), "utf-8");
}

const roleTagFromLabel = (label) => {
  const s = String(label || "").toLowerCase();
  if (s.includes("singer")) return "role:singer";
  if (s.includes("composer")) return "role:composer";
  if (s.includes("producer")) return "role:producer";
  if (s.includes("disc jockey") || s === "dj") return "role:dj";
  if (s.includes("musician")) return "role:musician";
  return "role:music";
};

function main() {
  (async () => {
    const ds = readDataset();

    const raw = await fetchSparql(sparql);
    const rows = raw?.results?.bindings ?? [];

    const beforeArtists = (ds.artists || []).length;
    const beforeGroups = (ds.groups || []).length;
    const beforeEdges = (ds.edges || []).length;

    const artistsById = new Map((ds.artists || []).map((a) => [a.id, a]));
    const groupsById = new Map((ds.groups || []).map((g) => [g.id, g]));

    const edgeKey = (s, t, type) => `${s}__${t}__${type}`;
    const edgesByKey = new Map((ds.edges || []).map((e) => [edgeKey(e.source, e.target, e.type), e]));

    // artistごとの roleTag を集約
    const roleTagsByArtist = new Map();

    for (const r of rows) {
      const personQ = qidFromUri(r.person?.value);
      if (!personQ) continue;

      const personId = slugId(personQ);
      const name = r.personLabel?.value || personQ;

      const prefLabel = r.prefLabel?.value || "";
      const region = prefToRegion(prefLabel);

      const roleLabel = r.roleLabel?.value || "";
      const roleTag = roleTagFromLabel(roleLabel);

      if (!roleTagsByArtist.has(personId)) roleTagsByArtist.set(personId, new Set());
      roleTagsByArtist.get(personId).add(roleTag);

      // 既存手入力があるなら上書きしない（tags/groups追加だけしたい）
      if (!artistsById.has(personId)) {
        artistsById.set(personId, {
          id: personId,
          name,
          region,
          active_from: null,
          tags: ["wikidata"],
          groups: []
        });
      } else {
        // 既存がいる場合、最低限wikidataタグだけは付ける（無ければ）
        const a = artistsById.get(personId);
        if (a && Array.isArray(a.tags) && !a.tags.includes("wikidata")) a.tags.push("wikidata");
      }

      const groupUri = r.group?.value;
      if (groupUri) {
        const groupQ = qidFromUri(groupUri);
        if (groupQ) {
          const groupId = slugId(groupQ);
          const gName = r.groupLabel?.value || groupQ;

          if (!groupsById.has(groupId)) {
            const inc = r.groupInception?.value ? new Date(r.groupInception.value).getUTCFullYear() : null;
            groupsById.set(groupId, {
              id: groupId,
              name: gName,
              region: "unknown",
              active_from: Number.isFinite(inc) ? inc : null,
              tags: ["wikidata", "group"]
            });
          }

          // artist.groups に追加
          const a = artistsById.get(personId);
          if (a) {
            if (!Array.isArray(a.groups)) a.groups = [];
            if (!a.groups.includes(groupId)) a.groups.push(groupId);
          }

          // edge
          const k = edgeKey(personId, groupId, "member");
          if (!edgesByKey.has(k)) {
            edgesByKey.set(k, { source: personId, target: groupId, type: "member" });
          }
        }
      }
    }

    // roleタグをartistへ合流
    for (const [id, tagSet] of roleTagsByArtist.entries()) {
      const a = artistsById.get(id);
      if (!a) continue;
      if (!Array.isArray(a.tags)) a.tags = [];
      for (const t of tagSet) {
        if (!a.tags.includes(t)) a.tags.push(t);
      }
      // 代表ロールを1個だけ付けたいならここで絞ってもOK
    }

    ds.artists = Array.from(artistsById.values());
    ds.groups = Array.from(groupsById.values());
    ds.edges = Array.from(edgesByKey.values());

    ds.artists.sort((a, b) => String(a.name).localeCompare(String(b.name)));
    ds.groups.sort((a, b) => String(a.name).localeCompare(String(b.name)));

    writeDataset(ds);

    console.log("✅ dataset updated");
    console.log("artists:", ds.artists.length, "groups:", ds.groups.length, "edges:", ds.edges.length);
    console.log("added artists:", ds.artists.length - beforeArtists);
    console.log("added groups:", ds.groups.length - beforeGroups);
    console.log("added edges:", ds.edges.length - beforeEdges);
  })().catch((e) => {
    console.error("❌ sync failed:", e);
    process.exit(1);
  });
}

main();
