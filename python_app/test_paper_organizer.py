import json
import shutil
import tempfile
import threading
import unittest
from pathlib import Path
from urllib.request import Request, urlopen

from paper_organizer import Handler, Store, ThreadingHTTPServer


class PythonApplicationTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        database = Path(self.temp.name) / "test.db"
        shutil.copy2(Path(__file__).parents[1] / "prisma" / "dev.db", database)
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.server.store = Store(database)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.base = f"http://127.0.0.1:{self.server.server_port}"

    def tearDown(self):
        self.server.shutdown(); self.server.server_close(); self.thread.join(timeout=2); self.temp.cleanup()

    def request(self, path, method="GET", payload=None):
        data = json.dumps(payload).encode() if payload is not None else None
        request = Request(self.base + path, data=data, method=method, headers={"Content-Type": "application/json"})
        with urlopen(request) as response: return response.status, json.loads(response.read())

    def test_health_article_and_colored_mind_map_round_trip(self):
        status, health = self.request("/api/health")
        self.assertEqual((status, health["data"]["runtime"]), (200, "python"))
        status, created = self.request("/api/articles", "POST", {"title":"Python paper","readingStatus":"UNREAD","priority":0,"fieldIds":[],"authors":[],"keywords":[],"customFields":[]})
        article_id = created["data"]["id"]
        mind_map = {"nodes":[{"id":"root","positionX":10,"positionY":20,"styleVariant":"ROOT","colorToken":"muted-green"}],"edges":[]}
        self.assertEqual(self.request(f"/api/articles/{article_id}/mind-map", "PUT", mind_map)[0], 200)
        article = self.request(f"/api/articles/{article_id}")[1]["data"]
        self.assertEqual(article["nodes"][0]["colorToken"], "muted-green")


if __name__ == "__main__": unittest.main()
