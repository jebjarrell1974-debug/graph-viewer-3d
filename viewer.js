// Draws {nodes:[{id,...}], links:[{source,target,...}]} as a 3D graph you can turn.
// That is NetworkX "node-link" JSON, which is what Graphify writes. "edges" works in place of "links".
(function () {
  "use strict";
  // How each kind of link looks. Anything not named here gets a quiet gray.
  const REL = {
    contains: ["#3a485c", 0.6], calls: ["#38e1c4", 1.4], imports: ["#5b8dd9", 1], imports_from: ["#5b8dd9", 1],
    references: ["#8a7bd8", 0.9], implements: ["#ffb454", 1.2], defines: ["#ffb454", 1.2],
    conceptually_related_to: ["#d86fa8", 0.8], semantically_similar_to: ["#d86fa8", 0.8], rationale_for: ["#d86fa8", 0.8],
  };
  const PLAIN = ["#3a485c", 0.6];
  const PALETTE = ["#38e1c4", "#5b8dd9", "#ffb454", "#d86fa8", "#8a7bd8", "#67c96b", "#e2705f", "#4fb3c4", "#c9a227", "#9aa7b8"];
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  const words = (s) => String(s).replace(/_/g, " ");
  let g, nodes = [], degree = new Map(), color = new Map(), spinning = !matchMedia("(prefers-reduced-motion: reduce)").matches, angle = 0, radius = 420, timers = [];

  const fail = (text) => { $("msg").textContent = text; $("msg").hidden = false; };

  // Checks a file before drawing it, and copies it so the original object is left alone.
  function read(raw) {
    const list = raw && Array.isArray(raw.nodes) && raw.nodes, links = raw && (raw.links || raw.edges);
    if (!list || !list.length || !Array.isArray(links)) throw new Error('This needs a "nodes" list and a "links" list.');
    const seen = new Map();
    for (const n of list) if (n && n.id != null && !seen.has(String(n.id))) seen.set(String(n.id), {
      id: String(n.id), label: String(n.label ?? n.name ?? n.id), group: String(n.repo ?? n.group ?? (n.community != null ? "Group " + n.community : "All")),
      file: n.source_file, place: n.source_location, kind: n.file_type, community: n.community });
    if (!seen.size) throw new Error('None of the nodes has an "id".');
    const end = (v) => String(v && typeof v === "object" ? v.id : v);
    const good = links.filter((l) => l && seen.has(end(l.source)) && seen.has(end(l.target)))
      .map((l) => ({ source: end(l.source), target: end(l.target), relation: String(l.relation ?? l.type ?? "link"), weight: Math.min(4, Math.max(0.3, Number(l.weight) || 1)) }));
    return { nodes: [...seen.values()], links: good };
  }

  function legend(where, items) {
    $(where).replaceChildren(...items.map(([text, c]) => {
      const k = document.createElement("div"), sw = document.createElement("span"), t = document.createElement("span");
      k.className = "k"; sw.className = "sw"; sw.style.background = c; t.textContent = text; k.append(sw, t); return k;
    }));
  }

  function show(raw, name, saved) {
    const data = read(raw);
    nodes = data.nodes; degree = new Map();
    for (const l of data.links) for (const id of [l.source, l.target]) degree.set(id, (degree.get(id) || 0) + 1);
    const count = new Map(); nodes.forEach((n) => count.set(n.group, (count.get(n.group) || 0) + 1));
    const groups = [...count].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map((x) => x[0]);
    color = new Map(groups.map((x, i) => [x, PALETTE[Math.min(i, PALETTE.length - 1)]]));   // the biggest nine get a color of their own
    legend("groups", [...groups.slice(0, 9).map((x) => [x, color.get(x)]), ...(groups.length > 9 ? [[groups.length - 9 + " smaller groups", PALETTE[9]]] : [])]);
    legend("rels", [...new Set(data.links.map((l) => l.relation))].sort().slice(0, 14).map((r) => [words(r), (REL[r] || PLAIN)[0]]));
    $("name").textContent = name; $("s-nodes").textContent = nodes.length.toLocaleString("en-US"); $("s-links").textContent = data.links.length.toLocaleString("en-US");
    $("ageRow").hidden = !saved;
    if (saved) { const days = Math.floor((Date.now() - saved) / 864e5); $("s-age").textContent = days < 1 ? "today" : days === 1 ? "yesterday" : days + " days ago"; }
    $("msg").hidden = $("detail").hidden = true;

    if (!g) g = ForceGraph3D()($("graph")).backgroundColor("#07090d").nodeId("id")
      .nodeLabel((n) => esc(n.label) + " &middot; " + esc(n.group)).nodeOpacity(0.92).linkOpacity(0.38)
      .nodeColor((n) => color.get(n.group)).nodeVal((n) => 1 + Math.sqrt(degree.get(n.id) || 1) * 1.6)
      .linkColor((l) => (REL[l.relation] || PLAIN)[0]).linkWidth((l) => (REL[l.relation] || PLAIN)[1] * l.weight)
      .linkDirectionalParticleWidth(1.2).linkDirectionalParticleSpeed(0.006)
      .onNodeClick(focus).onBackgroundClick(() => { $("detail").hidden = true; });
    // Moving dots on "calls" links are pretty, but slow on a big graph.
    g.linkDirectionalParticles((l) => (l.relation === "calls" && data.links.length < 6000 ? 2 : 0)).graphData(data);
    g.d3Force("charge").strength(-115);

    // Start far enough out for the size of the graph, then fit it once the layout has settled.
    radius = Math.max(420, Math.sqrt(nodes.length) * 16); g.cameraPosition({ x: 0, y: 0, z: radius }, { x: 0, y: 0, z: 0 });
    timers.forEach(clearTimeout);
    timers = [setTimeout(() => g.zoomToFit(800, 60), 2500), setTimeout(() => { const c = g.cameraPosition(), d = Math.hypot(c.x, c.y, c.z); if (d > 0) radius = d; }, 3400)];
  }

  function focus(n) {
    spin(false);
    $("d-label").textContent = n.label;
    const rows = [["Group", n.group], ["File", n.file], ["Place", n.place], ["Type", n.kind], ["Community", n.community], ["Links", degree.get(n.id) || 0]];
    $("d-rows").replaceChildren(...rows.filter((r) => r[1] != null && r[1] !== "").map(([k, v]) => {
      const row = document.createElement("div"), a = document.createElement("span"), b = document.createElement("span");
      row.className = "row"; a.textContent = k; b.textContent = String(v); row.append(a, b); return row;
    }));
    $("detail").hidden = false;
    const r = Math.hypot(n.x, n.y, n.z) || 1, k = 1 + 130 / r;
    g.cameraPosition({ x: n.x * k, y: n.y * k, z: n.z * k }, n, 900);
  }

  function spin(on) { spinning = on; $("spin").textContent = on ? "Stop turning" : "Start turning"; $("spin").setAttribute("aria-pressed", String(on)); }
  setInterval(() => { if (!spinning || !g || document.hidden) return; angle += Math.PI / 1400; g.cameraPosition({ x: radius * Math.sin(angle), y: 0, z: radius * Math.cos(angle) }, { x: 0, y: 0, z: 0 }); }, 40);

  async function open(file) {
    if (!file) return;
    try { show(JSON.parse(await file.text()), file.name, file.lastModified); } catch (e) { fail(file.name + ": " + (e instanceof SyntaxError ? "this isn't a JSON file." : e.message)); }
  }
  $("graph").addEventListener("pointerdown", () => spin(false));
  $("spin").addEventListener("click", () => spin(!spinning));
  $("open").addEventListener("click", () => $("file").click());
  $("file").addEventListener("change", (e) => { open(e.target.files[0]); e.target.value = ""; });
  $("find").addEventListener("keydown", (e) => {
    const q = e.target.value.trim().toLowerCase(); if (e.key !== "Enter" || !q) return;
    const hit = nodes.find((n) => n.label.toLowerCase() === q) || nodes.find((n) => n.label.toLowerCase().includes(q));
    if (hit) focus(hit); else { $("d-label").textContent = "Nothing called that"; $("d-rows").replaceChildren(); $("detail").hidden = false; }
  });
  addEventListener("dragover", (e) => { e.preventDefault(); document.body.classList.add("over"); });
  addEventListener("dragleave", (e) => { if (!e.relatedTarget) document.body.classList.remove("over"); });
  addEventListener("drop", (e) => { e.preventDefault(); document.body.classList.remove("over"); open(e.dataTransfer.files[0]); });

  spin(spinning);
  if (typeof ForceGraph3D === "undefined") fail("vendor/3d-force-graph.min.js is missing. Keep the files together in one folder.");
  else if (!document.createElement("canvas").getContext("webgl2")) fail("this browser can't draw 3D. Try Chrome, Edge or Firefox with graphics acceleration on.");
  else if (location.protocol === "file:") show(window.DEMO_GRAPH, "Demo graph, all made up");
  else fetch("graph.json", { cache: "no-store" }).then(async (r) => {
    if (r.status === 404) return show(window.DEMO_GRAPH, "Demo graph, all made up");
    if (!r.ok) throw new Error("the server couldn't read it.");
    show(await r.json(), decodeURIComponent(r.headers.get("X-Graph-Name") || "graph.json"), Date.parse(r.headers.get("Last-Modified")));
  }).catch((e) => fail("graph.json: " + (e instanceof SyntaxError ? "this isn't a JSON file." : e.message)));
})();
