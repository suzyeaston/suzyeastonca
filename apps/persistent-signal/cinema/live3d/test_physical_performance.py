"""Motion invariants for the complete year, independent of Blender."""
import math
import sys
import unittest
import tempfile
from PIL import Image
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent/'open_weight'))
from physical_performance import pose_at, BLOCKING, ANKLE_Z, HALF_WIDTH
from qa_motion import audit

class PhysicalPerformanceTests(unittest.TestCase):
    def test_every_month_has_world_space_travel_and_alternating_steps(self):
        for i,(travel,n,start,end,*_) in enumerate(BLOCKING):
            samples=[pose_at(i*5+j/160) for j in range(801)]
            length=sum(math.dist(a['pelvis'][:2],b['pelvis'][:2])
                       for a,b in zip(samples,samples[1:]))
            self.assertGreater(length,travel*.90)
            self.assertLess(length,travel*1.20)
            for side in (1,-1):
                swing=[s['feet'][side]['swing']>0 for s in samples]
                self.assertEqual(sum(not a and b for a,b in zip(swing,swing[1:])),n//2+(1 if i==11 else 0))
            self.assertTrue(all(not (s['feet'][1]['swing'] and s['feet'][-1]['swing'])
                                for s in samples))

    def test_support_foot_does_not_translate_or_rotate(self):
        samples=[pose_at(i/160) for i in range(9601)]
        for a,b in zip(samples,samples[1:]):
            for side in (1,-1):
                x,y=a['feet'][side],b['feet'][side]
                if not x['swing'] and not y['swing']:
                    self.assertLess(math.dist(x['position'],y['position']),1e-7)
                    self.assertLess(abs(x['yaw']-y['yaw']),1e-7)
                    self.assertAlmostEqual(x['position'][2],ANKLE_Z)
                self.assertGreaterEqual(y['position'][2],ANKLE_Z-1e-9)
                self.assertLess(y['position'][2],ANKLE_Z+.081)
        for i in range(1,12):
            a,b=pose_at(i*5-1e-7),pose_at(i*5+1e-7)
            self.assertLess(math.dist(a['pelvis'],b['pelvis']),1e-6)
            self.assertLess(abs(a['heading']-b['heading']),1e-6)
            for side in (1,-1):
                self.assertLess(math.dist(a['feet'][side]['position'],b['feet'][side]['position']),1e-6)

    def test_motion_stays_on_set_and_has_no_large_jumps(self):
        samples=[pose_at(i/16) for i in range(961)]
        for a,b in zip(samples,samples[1:]):
            self.assertLess(math.dist(a['pelvis'],b['pelvis']),.08)
            self.assertLess(abs(a['heading']-b['heading']),.12)
            self.assertLess(math.hypot(*b['pelvis'][:2]),1.06)
            for side in (1,-1):
                self.assertLess(math.dist(a['feet'][side]['position'],b['feet'][side]['position']),.15)
        self.assertGreater(len(set(round(s['head_yaw'],3) for s in samples)),100)

    def test_render_audit_requires_complete_visible_masks_and_resolved_ik(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp);log=root/'render.log'
            complete=''.join(''.join(f'FRAME {m} {f} azimuth 0\n' for f in range(80))+f'CHAPTER_COMPLETE {m}\n' for m in range(1,13))
            log.write_text(complete)
            mask=Image.new('L',(32,56),0)
            mask.paste(255,(11,5,21,51))
            source=root/'sample.png';mask.save(source)
            for m in range(1,13):
                folder=root/f'{m:02d}';folder.mkdir()
                for f in range(80):
                    (folder/f'hero-mask-{f:05d}.png').hardlink_to(source)
            self.assertEqual(audit(root,log)['frames'],960)
            log.write_text(complete+'FOOT_IK_RESIDUAL 12 L 0.033\n')
            with self.assertRaisesRegex(ValueError,'limb targets'):
                audit(root,log)
            log.write_text(complete)
            (root/'12'/'hero-mask-00079.png').unlink()
            with self.assertRaisesRegex(ValueError,'Incomplete'):
                audit(root,log)

    def test_ending_returns_to_audience_on_stepped_turn(self):
        p=pose_at(59.999)
        self.assertAlmostEqual(p['heading'],4*math.pi,places=4)
        self.assertTrue(all(not f['swing'] for f in p['feet'].values()))

    def test_invalid_time(self):
        for t in [-1,61,float('nan'),float('inf')]:
            with self.assertRaises(ValueError):pose_at(t)

if __name__=='__main__':unittest.main()
