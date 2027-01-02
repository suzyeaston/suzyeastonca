import math, unittest
from shot_rail import shot_pose

class RailTest(unittest.TestCase):
    def test_loop(self):
        for shot in ("orbit","portrait","identity"):
            a=shot_pose(0,shot);b=shot_pose(1,shot)
            for x,y in zip(a[0]+a[1]+(a[2],),b[0]+b[1]+(b[2],)):
                self.assertAlmostEqual(x,y)
    def test_actual_rear_and_widen(self):
        p,_,_=shot_pose(0,"identity")
        back,_,_=shot_pose(.5,"identity")
        self.assertGreater(p[2],0);self.assertLess(back[2],0)
        self.assertGreater(math.hypot(back[0],back[2]),2*math.hypot(p[0],p[2]))
    def test_small_frame_steps(self):
        positions=[shot_pose(i/240,"identity")[0] for i in range(241)]
        self.assertLess(max(math.dist(a,b) for a,b in zip(positions,positions[1:])),.15)
    def test_bad_input(self):
        for t in (-.1,1.01,float("nan")):
            with self.assertRaises(ValueError):shot_pose(t)
if __name__=="__main__":unittest.main()
