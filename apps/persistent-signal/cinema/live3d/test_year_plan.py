import json, math, tempfile, unittest
from pathlib import Path
from year_plan import MONTHS, MOTIFS,load_plan,rail,timeline
class YearPlanTest(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.root=Path(self.tmp.name)
        self.chapters=[]
        for i,m in enumerate(MONTHS):
            p=self.root/f"{i}.png";p.write_bytes(bytes([i]))
            self.chapters.append(dict(month=m,motif=MOTIFS[i],title="test",detail="test",accent=[.2,.3,.4],portrait=p.name,reference_status="dated"))
    def tearDown(self):self.tmp.cleanup()
    def plan(self):
        p=self.root/"plan.json";p.write_text(json.dumps(dict(chapters=self.chapters)));return p
    def test_all_distinct(self):self.assertEqual(len(load_plan(self.plan())["chapters"]),12)
    def test_missing(self):
        self.chapters.pop()
        with self.assertRaises(ValueError):load_plan(self.plan())
    def test_reused_bytes(self):
        (self.root/"1.png").write_bytes(bytes([0]))
        with self.assertRaises(ValueError):load_plan(self.plan())
    def test_orbit(self):
        for i in range(11):
            a,_=rail(i,1);b,_=rail(i+1,0)
            self.assertLess(math.dist(a,b),1e-8)
        self.assertLess(math.dist(rail(0,0)[0],rail(11,1)[0]),1e-8)
    def test_timing(self):
        t=timeline(24)
        self.assertEqual(t[-1]["endSeconds"],66)
        self.assertEqual([x["section"] for x in t[1:-1]],list(MONTHS))
        self.assertTrue(all(a["endFrame"]==b["startFrame"] for a,b in zip(t,t[1:])))
if __name__=="__main__":unittest.main()
