import unittest
from pathlib import Path
from portrait_fit import validate_fit,load_fit,sculpt,photo_uv
HERE=Path(__file__).parent
class FitTest(unittest.TestCase):
    def setUp(self):self.fit=load_fit(HERE/"portrait-fit.example.json")
    def test_eyes_anchor(self):
        for sign,name in [(-1,"eye_left"),(1,"eye_right")]:
            u,v,w=photo_uv((sign*.030775,1.546415,.14),self.fit)
            self.assertAlmostEqual(u,self.fit["landmarks"][name][0],places=6)
            self.assertAlmostEqual(v,self.fit["landmarks"][name][1],places=6)
            self.assertGreater(w,0)
    def test_no_back_projection(self):
        self.assertIsNone(photo_uv((0,1.52,-.03),self.fit))
        self.assertIsNone(photo_uv((0,.8,.15),self.fit))
    def test_sculpt_localized(self):
        for point in [(0,1.3,.15),(.4,1.5,.2)]:
            self.assertEqual(sculpt(point,self.fit),point)
        p=(.045,1.51,.12);q=sculpt(p,self.fit)
        self.assertNotEqual(p,q)
        self.assertLess(max(abs(a-b) for a,b in zip(p,q)),.02)
    def test_out_of_range(self):
        for value in (float("nan"),2,True):
            with self.assertRaises(ValueError):validate_fit({"shape":{"jaw_width":value}})
if __name__=="__main__":unittest.main()
