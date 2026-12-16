import copy, json, os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import tfb_export as t

FIX = os.environ.get("TFB_FIXTURE", "/home/claude/tfb-web/testdata/sheet_2026-12-16.json")

class ExportTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.d = json.load(open(FIX))

    def build(self, gl=None, mmr=None, hist=None):
        d = self.d
        return t.build_season(gl or d["game_log"], mmr or d["mmr"], hist or d["history"], generated_at="2026-01-01T00:00:00Z")

    def test_clean_build(self):
        p, rep = self.build()
        self.assertTrue(rep.ok, rep.summary())
        self.assertTrue(all(c["ok"] for c in rep.checks), rep.checks)
        self.assertEqual(p["summary"]["total_games"], len({r[0] for r in self.d["game_log"][1:]}))

    def test_discord_ids_never_published(self):
        p, rep = self.build()
        text = t.to_json(p)
        self.assertNotIn("123456789012345678", text)   # fixture's fake Discord IDs
        self.assertIsNone(t.DISCORD_ID_RE.search(text))

    def test_leak_is_blocked(self):
        gl = copy.deepcopy(self.d["game_log"])
        gl[1][2] = "player 123456789012345678"          # an ID typed into a name cell
        p, rep = self.build(gl=gl)
        self.assertFalse(rep.ok)

    def test_bad_result_blocks(self):
        gl = copy.deepcopy(self.d["game_log"])
        gl[5][7] = "Wn"
        p, rep = self.build(gl=gl)
        self.assertFalse(rep.ok)
        self.assertIn("unreadable", rep.errors[0])

    def test_conflicting_winners_block(self):
        gl = copy.deepcopy(self.d["game_log"])
        row = next(r for r in gl[1:] if r[0] == "1" and r[4] == "Allies")
        row[7] = "Win"
        p, rep = self.build(gl=gl)
        self.assertFalse(rep.ok)

    def test_duplicate_keeps_first(self):
        gl = copy.deepcopy(self.d["game_log"])
        first = next(r for r in gl[1:] if r[0] == "4")
        dup = list(first); dup[3] = "Bulgaria"
        gl.insert(gl.index(first) + 3, dup)
        p, rep = self.build(gl=gl)
        g4 = next(g for g in p["games"] if g["id"] == 4)
        mine = [r for r in g4["players"] if r["name"] == first[2]]
        self.assertEqual(len(mine), 1)
        self.assertEqual(mine[0]["nation"], first[3])
        self.assertTrue(any("appears twice" in w for w in rep.warnings))

    def test_case_and_spacing_match(self):
        gl = copy.deepcopy(self.d["game_log"])
        row = next(r for r in gl[1:] if r[2] == "Volgar")
        row[2] = "  volgar "
        p, rep = self.build(gl=gl)
        self.assertTrue(all(c["ok"] for c in rep.checks if "per player" in c["name"]), rep.checks)

    def test_missing_header_blocks(self):
        gl = copy.deepcopy(self.d["game_log"]); gl[0] = ["x"] * len(gl[0])
        p, rep = self.build(gl=gl)
        self.assertFalse(rep.ok)

if __name__ == "__main__":
    unittest.main(verbosity=1)
