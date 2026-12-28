# 3D Graph Viewer

Turn a file of linked things into a 3D map you can spin, search and click. Made for code and notes, and it works for any list of things and links.

## Try it

[Download the ZIP](https://github.com/jebjarrell1974-debug/graph-viewer-3d/archive/refs/heads/main.zip), unzip it and double-click `index.html`. You'll see a made-up online shop.

- **Turn and zoom:** drag and scroll.
- **Click a node** to fly to it and see its file, group and number of links.
- **Find:** type part of a name and press Enter.
- **Your own graph:** drop the file on the page, or press Open a graph file.

It loads nothing from the internet, and your file never leaves your computer.

## What file it takes

JSON with nodes and links, the layout [NetworkX](https://networkx.org) calls node-link data:

```json
{
  "nodes": [{"id": "a", "label": "Cart", "repo": "storefront"}, {"id": "b", "label": "Invoice", "repo": "orders"}],
  "links": [{"source": "a", "target": "b", "relation": "calls"}]
}
```

Only `id`, `source` and `target` are needed. Colors come from `repo`, then `group`, then `community`.

[Graphify](https://github.com/Graphify-Labs/graphify) writes this format when you point it at a folder of code or notes. Drop its `graph.json` on the page.

## Keep it live

If something rebuilds your graph on a schedule, let the page read the file fresh on every reload. You need [Python](https://www.python.org) 3 and nothing else:

```bash
python3 view.py path/to/graph.json
```

It answers this computer only. `--host 0.0.0.0` lets your home network in. There's no login, and a graph of your code says a lot about it, so don't put it on the open internet.

## Good to know

- Your browser needs WebGL, which nearly all have.
- The original runs a graph of about 4,000 nodes. Much bigger ones take a while to settle.

## Tests

```bash
python3 -m unittest discover test
```

## Credits

Drawing is by [3d-force-graph](https://github.com/vasturiano/3d-force-graph) 1.73.0 by Vasco Asturiano, MIT, bundled in `vendor/`. That file includes [three.js](https://threejs.org), MIT, and parts of [D3](https://d3js.org), ISC.

Built by Jeb with Claude. MIT license, see [LICENSE](LICENSE).
