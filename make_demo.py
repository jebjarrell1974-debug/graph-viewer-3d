#!/usr/bin/env python3
"""Writes demo-graph.js: a made-up shop with five small projects. python3 make_demo.py"""
import json
import random

rnd = random.Random(7)
PARTS = {
    "storefront": "cart checkout catalog search banner login theme footer".split(),
    "orders": "invoice refund shipping tax receipt queue ledger".split(),
    "warehouse": "shelf picker scanner restock label pallet".split(),
    "support": "ticket reply macro survey escalation".split(),
    "handbook": "pricing-rules return-policy tone-of-voice holiday-hours".split(),
}
VERBS = "load save check build send list parse render update find".split()
nodes, links = [], []


def node(name, label, repo, file, line, kind="code"):
    nodes.append({"id": name, "label": label, "repo": repo, "source_file": file, "source_location": f"L{line}", "file_type": kind})
    return name


def link(a, b, relation):
    if a != b:
        links.append({"source": a, "target": b, "relation": relation, "weight": 1.0})


for n, (repo, parts) in enumerate(PARTS.items()):
    files = []
    for part in parts:
        doc = repo == "handbook"
        file = f"{part}.md" if doc else f"{part}.py"
        top = node(f"{repo}_{part}", file, repo, file, 1, "document" if doc else "code")
        files.append(top)
        inside = [node(f"{top}_{v}", f"About {v}ing" if doc else f"{v}_{part}()", repo, file, 10 + 14 * i) for i, v in enumerate(rnd.sample(VERBS, rnd.randint(3, 8)))]
        for f in inside:
            link(top, f, "contains")
        for _ in range(len(inside)):
            link(rnd.choice(inside), rnd.choice(inside), "references" if doc else "calls")
    for f in files:
        link(f, rnd.choice(files), "imports")
by = {r: [x["id"] for x in nodes if x["repo"] == r] for r in PARTS}
for a, b, count in (("storefront", "orders", 14), ("orders", "warehouse", 10), ("support", "orders", 7), ("support", "storefront", 4)):
    for _ in range(count):
        link(rnd.choice(by[a]), rnd.choice(by[b]), "calls")
for doc in by["handbook"]:
    link(doc, rnd.choice(by[rnd.choice(["storefront", "orders", "support"])]), rnd.choice(["rationale_for", "conceptually_related_to"]))
for i, r in enumerate(PARTS):
    for x in nodes:
        if x["repo"] == r:
            x["community"] = i
with open("demo-graph.js", "w") as f:
    f.write("// Made up by make_demo.py. No real project is in here.\nwindow.DEMO_GRAPH = " + json.dumps({"nodes": nodes, "links": links}) + ";\n")
print(len(nodes), "nodes,", len(links), "links")
