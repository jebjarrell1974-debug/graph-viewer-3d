"""python3 -m unittest discover test"""
import json, sys, tempfile, threading, unittest, urllib.error, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import view


class View(unittest.TestCase):
    def setUp(self):
        self.file = Path(tempfile.mkdtemp()) / "my graph.json"
        self.file.write_text('{"nodes":[{"id":1}],"links":[]}')
        view.Handler.graph = self.file
        self.httpd = view.ThreadingHTTPServer(("127.0.0.1", 0), view.Handler)
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()

    def tearDown(self):
        self.httpd.shutdown(); self.httpd.server_close()

    def get(self, path):
        try:
            with urllib.request.urlopen("http://127.0.0.1:%d%s" % (self.httpd.server_port, path), timeout=5) as r:
                return r.status, r.read(), r.headers
        except urllib.error.HTTPError as e:
            return e.code, b"", e.headers

    def test_reads_the_file_fresh(self):
        code, body, head = self.get("/graph.json")
        self.assertEqual((code, json.loads(body)["nodes"], head["X-Graph-Name"]), (200, [{"id": 1}], "my%20graph.json"))
        self.file.write_text('{"nodes":[{"id":2}],"links":[]}')
        self.assertEqual(json.loads(self.get("/graph.json")[1])["nodes"], [{"id": 2}])
        self.file.unlink()
        self.assertEqual(self.get("/graph.json")[0], 503)

    def test_serves_the_viewer_and_nothing_else(self):
        for p in view.PAGES:
            self.assertEqual(self.get(p)[0], 200, p)
        for p in ("/view.py", "/../view.py", "/%2e%2e/etc/passwd", "/vendor/", "/README.md"):
            self.assertEqual(self.get(p)[0], 404, p)
        view.Handler.graph = None
        self.assertEqual(self.get("/graph.json")[0], 404)

    def test_demo_links_point_at_real_nodes(self):
        text = (ROOT / "demo-graph.js").read_text()
        g = json.loads(text[text.index("{"):].rstrip().rstrip(";"))
        ids = {n["id"] for n in g["nodes"]}
        self.assertEqual(len(ids), len(g["nodes"]))
        self.assertTrue(all(l["source"] in ids and l["target"] in ids for l in g["links"]))


if __name__ == "__main__":
    unittest.main()
