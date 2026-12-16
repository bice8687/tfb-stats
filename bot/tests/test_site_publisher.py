import asyncio, base64, copy, json, os, sys, tempfile, unittest
from aiohttp import web
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
FIX = json.load(open(os.environ.get("TFB_FIXTURE", "/home/claude/tfb-web/testdata/sheet_2026-12-16.json")))

class FakeWS:
    def __init__(self, rows): self.rows = rows
    def get_all_values(self): return self.rows
class FakeSheet:
    def __init__(self, tabs): self.tabs = tabs
    def get_worksheet_by_id(self, gid):
        return FakeWS({1000004: self.tabs["game_log"], 432938759: self.tabs["mmr"], 3000001: self.tabs["history"]}[gid])
class FakeClient:
    def __init__(self, tabs): self.sh = FakeSheet(tabs)
class FakeBot:
    def __init__(self): self.dms = []
    def get_user(self, uid):
        bot = self
        class U:
            async def send(self, m): bot.dms.append(m)
        return U()
    def get_channel(self, cid): return None

class PublisherTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.store = {}
        self.puts = 0
        async def get(req):
            if "f" in self.store: return web.json_response({"sha": "abc"})
            return web.Response(status=404)
        async def put(req):
            body = await req.json()
            assert req.headers["Authorization"] == "Bearer test-token"
            self.store["f"] = base64.b64decode(body["content"]).decode()
            self.puts += 1
            return web.json_response({}, status=201)
        app = web.Application()
        app.router.add_get("/repos/me/site/contents/docs/data/season.json", get)
        app.router.add_put("/repos/me/site/contents/docs/data/season.json", put)
        self.runner = web.AppRunner(app); await self.runner.setup()
        site = web.TCPSite(self.runner, "127.0.0.1", 8799); await site.start()
        tmp = tempfile.mkdtemp()
        os.environ.update(GITHUB_TOKEN="test-token", GITHUB_REPO="me/site", GITHUB_API_URL="http://127.0.0.1:8799",
                          SITE_LAST_GOOD_FILE=os.path.join(tmp, "season.json"))
        for m in ("site_publisher",):
            sys.modules.pop(m, None)
        import site_publisher
        self.sp = site_publisher
        self.tabs = copy.deepcopy(FIX)
        self.bot = FakeBot()
        self.pub = site_publisher.SitePublisher(self.bot, FakeClient(self.tabs), "https://sheet", 1)

    async def asyncTearDown(self):
        await self.runner.cleanup()

    async def test_publish_then_skip_then_change(self):
        r = await self.pub.run("test")
        self.assertIn("published 33 games", r)
        self.assertEqual(self.puts, 1)
        data = json.loads(self.store["f"])
        self.assertNotIn("123456789012345678", self.store["f"])
        self.assertEqual(data["summary"]["total_games"], 33)
        r = await self.pub.run("again")
        self.assertIn("unchanged", r); self.assertEqual(self.puts, 1)
        # a new row on the sheet -> new publish
        self.tabs["mmr"][13][3] = str(int(self.tabs["mmr"][13][3]) + 5)
        self.tabs["mmr"][13][4] = str(int(self.tabs["mmr"][13][4]) + 5)
        r = await self.pub.run("changed")
        self.assertEqual(self.puts, 2, r)

    async def test_bad_data_keeps_last_good_and_reports(self):
        await self.pub.run("first")
        good = self.store["f"]
        self.tabs["game_log"][3][7] = "Wn"
        r = await self.pub.run("broken")
        self.assertIn("Website update failed", r)
        self.assertEqual(self.store["f"], good)
        self.assertEqual(len(self.bot.dms), 1)
        # not re-reported every 15 minutes for the same broken sheet
        await self.pub.run("scheduled check")
        self.assertEqual(len(self.bot.dms), 1)

if __name__ == "__main__":
    unittest.main()
