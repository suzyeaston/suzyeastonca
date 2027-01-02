import math
import unittest
from connected_motion import sample_rail, look_weights, blend_looks
from connected_skin import indexed_surface, component_count

class ConnectedSkinTest(unittest.TestCase):
    def test_material_seam_shares_vertices(self):
        incident={}
        def pos(i,m):
            incident[i]=m
            return (float(i),0.,0.)
        s=indexed_surface({0:[(1,2,3)],1:[(2,4,3)]},pos,
                          lambda i:([0]*4,[1.,0.,0.,0.]))
        self.assertEqual(s['sourceIndex'],[1,2,3,4])
        self.assertEqual(s['index'],[0,1,2,1,3,2])
        self.assertEqual(s['faceMaterial'],[0,1])
        self.assertEqual(incident[2],{0,1})
        self.assertEqual(component_count(s['index'],4),1)

    def test_disconnected_mesh_rejected(self):
        with self.assertRaisesRegex(ValueError,'not connected'):
            indexed_surface({0:[(0,1,2)],1:[(3,4,5)]},
                            lambda i,m:(i,0,0),lambda i:([0]*4,[1.,0.,0.,0.]))

class ContinuousMotionTest(unittest.TestCase):
    def test_complete_hero_relative_revolution(self):
        for t,(x,y) in zip((0,.25,.5,.75,1),((0,1),(1,0),(0,-1),(-1,0),(0,1))):
            r=sample_rail(t)
            a,b,_=r['position']
            radius=math.hypot(a,b)
            self.assertAlmostEqual(a/radius,x)
            self.assertAlmostEqual(b/radius,y)
            self.assertEqual(r['actor_yaw'],0)
            self.assertAlmostEqual(r['azimuth'],t*math.tau)

    def test_two_unwrapped_revolutions(self):
        azimuths=[sample_rail(i/720,revolutions=2)['azimuth'] for i in range(721)]
        self.assertAlmostEqual(azimuths[-1],2*math.tau)
        self.assertTrue(all(a<b for a,b in zip(azimuths,azimuths[1:])))
        for t in (0,.125,.25,.375,.5,.625,.75,.875,1):
            state=sample_rail(t,revolutions=2)
            self.assertEqual(state['actor_yaw'],0)
            self.assertAlmostEqual(math.sin(math.atan2(state['position'][0],state['position'][1])),math.sin(state['azimuth']))
        for bad in (0,-1,1.25,True):
            with self.assertRaises(ValueError):sample_rail(.5,revolutions=bad)

    def test_rail_no_chapter_resets(self):
        for i in range(1,12):
            t=i/12
            a=sample_rail(t-1e-6); b=sample_rail(t+1e-6)
            self.assertLess(math.dist(a['position'],b['position']),.001)
            self.assertGreater(b['azimuth'],a['azimuth'])

    def test_all_twelve_looks_once_in_order(self):
        for i in range(12):
            w=look_weights((i+.5)/12)
            self.assertEqual(w[i],1.)
            self.assertEqual(sum(w),1.)
        self.assertEqual(look_weights(0)[0],1.)
        self.assertEqual(look_weights(1)[11],1.)

    def test_crossfade_continuity(self):
        for i in range(1,12):
            t=i/12
            w=look_weights(t)
            self.assertEqual(w[i-1],.5)
            self.assertEqual(w[i],.5)
            for dt in (-.015,-.001,.001,.015):
                q=look_weights(t+dt)
                self.assertAlmostEqual(sum(q),1.)
                self.assertTrue(all(0<=x<=1 for x in q))
            a=blend_looks(t-1e-6,[(j,j/11) for j in range(12)])
            b=blend_looks(t+1e-6,[(j,j/11) for j in range(12)])
            self.assertLess(math.dist(a,b),.001)

    def test_checks_invalid_input(self):
        for value in (float('nan'),-1,1.0001):
            with self.assertRaises(ValueError):sample_rail(value)
            with self.assertRaises(ValueError):look_weights(value)
        with self.assertRaises(ValueError):blend_looks(.5,[(0,0)]*11)

if __name__=='__main__':
    unittest.main()
