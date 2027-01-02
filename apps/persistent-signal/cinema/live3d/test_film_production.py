import json
import math
import sys
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).parent/'open_weight'))
import production as p
from production_camera import camera_pose
from production_performance import performance_pose, shutter_pose, BEATS
from vace_workflow import SCHEMA, MODEL, verify_input_receipt
from PIL import Image

class ProductionTests(unittest.TestCase):
    def test_treatment_is_complete_and_original(self):
        doc=p.treatment()
        self.assertEqual(doc['title'],'What I Carried')
        self.assertEqual(len(doc['chapters']),12)
        self.assertTrue(all(c['bridge'].strip() for c in doc['chapters']))

    def test_chapter_conditioning_preserves_real_locomotion(self):
        doc=p.treatment()
        for chapter in doc['chapters']:
            prompt=p.chapter_prompt(doc,chapter,'confirmed')
            self.assertIn('planted foot contacts do not slide',prompt)
            self.assertIn('actual subject translation',prompt)
            self.assertIn('Reference 1 fixes facial identity ONLY',prompt)

    def test_two_physical_orbits_unreset(self):
        poses=[camera_pose(f/960) for f in range(961)]
        angles=[x['azimuth'] for x in poses]
        self.assertAlmostEqual(angles[0],0)
        self.assertAlmostEqual(angles[-1],math.tau*2)
        self.assertTrue(all(b>a for a,b in zip(angles,angles[1:])))
        self.assertLess(max(b-a for a,b in zip(angles,angles[1:])),math.radians(2))
        for c in poses:
            self.assertAlmostEqual(math.remainder(math.atan2(c['position'][0],c['position'][1]) -
                                   c['azimuth'],math.tau),0.,places=12)
            self.assertEqual(c['actor_yaw'],0)
        self.assertGreaterEqual(math.hypot(*poses[0]['position'][:2]),1.95)
        self.assertLess(math.hypot(*poses[0]['position'][:2]),2.10)
        # Conservative vertical frame coverage at the three portrait passages:
        # the head, full hair silhouette, shoulders and clearance all fit.
        for k in (0,480,960):
            c=poses[k];r=math.hypot(*c['position'][:2])
            vertical_span=r*36/c['lens']
            self.assertGreater(c['target'][2]+vertical_span/2,1.81)
            self.assertLess(c['target'][2]-vertical_span/2,.65)
        self.assertGreater(math.hypot(*poses[240]['position'][:2]),3)

    def test_performance_is_continuous_and_month_specific(self):
        self.assertEqual(len(BEATS),12)
        centers=[performance_pose((i+.5)/12) for i in range(12)]
        self.assertEqual(len({pose['arms'] for pose in centers}),12)
        for i in range(1,12):
            t=i/12
            before, after=(performance_pose(t+d) for d in (-1e-7,1e-7))
            for a,b in zip(before['arms'],after['arms']):
                self.assertLess(math.dist(a,b),1e-4)
        for frame in range(960):
            pose=performance_pose(frame/959)
            for arm in pose['arms']:
                self.assertGreater(math.sqrt(sum(x*x for x in arm)),.4)
                self.assertTrue(all(math.isfinite(x) for x in arm))
        with self.assertRaises(ValueError):
            performance_pose(-.01)

    def test_practical_shutters_cover_all_actual_set_cuts(self):
        seams=[i*80 for i in range(1,12)]+[i*80+40 for i in (9,10,11)]
        for seam in seams:
            self.assertAlmostEqual(shutter_pose(seam),0)
            self.assertAlmostEqual(abs(shutter_pose(seam-9)),3.7)
            self.assertAlmostEqual(abs(shutter_pose(seam+9)),3.7)
            self.assertIsNone(shutter_pose(seam-10))
            self.assertIsNone(shutter_pose(seam+10))
        self.assertIsNone(shutter_pose(0))
        self.assertIsNone(shutter_pose(959))

    def test_wan_queue_rejects_shuttered_review_controls(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            p.write_json(root/'source-purpose.json', {'purpose':'blocking-review','practical_shutters':True})
            with self.assertRaisesRegex(ValueError,'shutters'):
                p.records(root,root)

    def test_eye_surface_pupil_cannot_be_buried(self):
        from character_surface import iris_surface
        for center in (.110,.124535,.140):
            globe,iris,pupil=iris_surface(center)
            self.assertGreater(iris,globe)
            self.assertGreater(pupil,iris)

    def test_garment_hand_mask_and_continuous_waist(self):
        from character_surface import garment_coordinates
        # Inward thumbs remain skin even when spatially inside the sleeve.
        shirt,pants,station=garment_coordinates((.387,1.02,.21),1)
        self.assertEqual(shirt,0)
        self.assertEqual(pants,0)
        self.assertGreater(station,.405)
        for y in (.994,1.006,1.018):
            shirt,pants,_=garment_coordinates((.05,y,.09),0)
            # Overlapping garment mix never exposes a skin-colored band.
            self.assertAlmostEqual(shirt,1)
            self.assertTrue(0<=pants<=1)

    def test_crown_and_lip_pigment_are_continuous(self):
        from character_surface import crown_edge, skin_pigment
        self.assertAlmostEqual(crown_edge(0),crown_edge(math.tau))
        self.assertGreater(crown_edge(0),crown_edge(math.pi))
        lip=skin_pigment((0,1.481,.157))
        cheek=skin_pigment((0,1.51,.157))
        self.assertLess(lip[1]/lip[0],cheek[1]/cheek[0])
        for t in range(96):
            self.assertTrue(1.48<crown_edge(t*math.tau/96)<1.62)

    def test_relaxed_hand_wrist_and_emotion_bounds(self):
        from character_surface import relaxed_hand, blink_amount, smile_amount
        wrist=(.431,1.063,.176)
        self.assertEqual(relaxed_hand(wrist,wrist,1,1),wrist)
        tip=(.47,.96,.30)
        self.assertEqual(relaxed_hand(tip,wrist,1,0),tip)
        self.assertGreater(math.dist(relaxed_hand(tip,wrist,1,1),tip),.01)
        for n in range(960):
            self.assertTrue(0<=blink_amount(n/959)<=1)
            self.assertTrue(0<=smile_amount(n/959)<=1.02)
        self.assertEqual(blink_amount(0),0)
        self.assertGreater(blink_amount(2.1/60),.95)

    def test_bridges_cover_complete_year_once(self):
        flattened=[]
        for kind,m,start,end in p.edit_schedule():
            if kind=='chapter':
                flattened.extend((m,f) for f in range(start,end))
            else:
                rows=p.bridge_indices(m)
                self.assertEqual(len(rows),21)
                flattened.extend(rows[start:end])
        self.assertEqual(flattened,[(m,f) for m in range(1,13) for f in range(80)])
        self.assertEqual(len(p.edit_schedule()),23)
        with self.assertRaises(ValueError):
            p.bridge_indices(12)

    def test_private_refs_and_receipt_detect_tampering(self):
        with tempfile.TemporaryDirectory() as d:
            path=Path(d)
            photo=path/'hero.jpg'
            Image.new('RGB',(32,48),(12,20,30)).save(photo)
            doc={'identity':'hero.jpg','months':
                 [dict(month=i,photo='hero.jpg',status='dated') for i in range(1,13)]}
            p.write_json(path/'refs.json',doc)
            refs=p.references(path/'refs.json')
            self.assertEqual(refs[0][0],photo.resolve())
            job={'reference_images':[str(photo)],'schema':SCHEMA,'model':MODEL}
            p.write_json(path/'job.json',job)
            (path/'depth.mp4').write_bytes(b'fixture')
            p.receipt(path,job)
            self.assertIn('input_receipt_sha256',verify_input_receipt(path/'job.json'))
            Image.new('RGB',(32,48),(21,20,30)).save(photo)
            with self.assertRaises(ValueError):
                verify_input_receipt(path/'job.json')
            with self.assertRaises(ValueError):
                p.verify_receipt(path)

    def test_assembler_refuses_missing_shots_before_creating_video(self):
        with tempfile.TemporaryDirectory() as d:
            path=Path(d)
            with self.assertRaises(FileNotFoundError):
                p.assemble(path,path,path,path,path/'film.mp4')
            self.assertFalse((path/'film.mp4').exists())

    def test_full_assembly_frame_exact_with_synthetic_fixture(self):
        # Color bars are test fixtures, never film output; exercise actual
        # FFmpeg trim/concat/decode with a 23-clip complete timeline.
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            photo=root/'photo.png';Image.new('RGB',(32,48)).save(photo)
            for kind,count,frames in [('chapter',12,81),('bridge',11,21)]:
                fixture=root/f'{kind}.mp4'
                subprocess.run(['ffmpeg','-v','error','-nostdin','-f','lavfi',
                    '-i','testsrc2=s=32x48:r=16','-frames:v',str(frames),
                    '-c:v','libx264','-threads','1',str(fixture)],check=True)
                for m in range(1,count+1):
                    jobs=root/f'{kind}-jobs'/f'{m:02d}'
                    results=root/f'{kind}-results'/f'{m:02d}'
                    jobs.mkdir(parents=True);results.mkdir(parents=True)
                    job={'schema':SCHEMA,'model':MODEL,'reference_images':[str(photo)],
                         'month':m,'start_frame':0 if kind=='chapter' else 70,
                         'fps':16,'seed':2026,'frames':frames,'deliver_frames':frames-1}
                    p.write_json(jobs/'job.json',job)
                    (jobs/'depth.mp4').symlink_to(fixture)
                    p.receipt(jobs,job)
                    video=results/'out_video.mp4';video.symlink_to(fixture)
                    p.write_json(results/'result.json',dict(schema=SCHEMA,model=MODEL,
                        status='generated-unreviewed',backend='official-local-vace',
                        month=m,start_frame=job['start_frame'],fps=16,seed=2026,
                        frames=frames,deliver_frames=frames-1,size=[32,48],
                        video_sha256=p.sha(video),**verify_input_receipt(jobs/'job.json')))
            out=root/'synthetic-test-only.mp4'
            p.assemble(root/'chapter-jobs',root/'chapter-results',
                       root/'bridge-jobs',root/'bridge-results',out)
            self.assertEqual(p.probe(out),(960,(32,48)))
            manifest=p.read_json(out.with_suffix('.json'))
            self.assertEqual(manifest['seconds'],60)
            self.assertEqual(len(manifest['edit']),23)

    def test_verified_clip_rejects_wrong_backend_and_stale_results(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            (root/'jobs').mkdir();(root/'results').mkdir()
            j=root/'jobs';r=root/'results'
            photo=root/'hero.png';Image.new('RGB',(32,48)).save(photo)
            job=dict(reference_images=[str(photo)],schema=SCHEMA,model=MODEL,
                     month=1,start_frame=0,frames=81,deliver_frames=80,seed=2026,fps=16)
            p.write_json(j/'job.json',job)
            (j/'depth.mp4').write_bytes(b'fixture')
            p.receipt(j,job)
            video=r/'out_video.mp4';video.write_bytes(b'not a video')
            result=dict(schema=SCHEMA,status='generated-unreviewed',
                  model=MODEL,backend='proxy',month=1,start_frame=0,frames=81,
                  deliver_frames=80,seed=2026,fps=16,size=[32,48],video_sha256=p.sha(video),
                  **verify_input_receipt(j/'job.json'))
            p.write_json(r/'result.json',result)
            with self.assertRaisesRegex(ValueError,'actual local'):
                p.verified_clip(j,r)
            result['backend']='official-local-vace'
            p.write_json(r/'result.json',result)
            with patch.object(p,'probe',return_value=(81,(32,48))):
                self.assertEqual(p.verified_clip(j,r),(video,(32,48)))
                video.write_bytes(b'changed')
                with self.assertRaisesRegex(ValueError,'changed after'):
                    p.verified_clip(j,r)

if __name__=='__main__':
    unittest.main()
