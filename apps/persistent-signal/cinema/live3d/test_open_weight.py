"""Offline contracts for the VACE adapter; no checkpoint or GPU required."""
import json
from pathlib import Path
import shutil
import tempfile
import unittest
from unittest.mock import patch
from PIL import Image
from open_weight import vace_workflow as v
from open_weight.native_vace import native_command


class VaceWorkflowTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)

    def source(self, n=5):
        beauty, controls = self.root/'beauty', self.root/'controls'
        (beauty/'01').mkdir(parents=True)
        (controls/'01').mkdir(parents=True)
        for frame in range(n):
            b = Image.new('RGB', (32, 48), (32+frame, 64, 128))
            b.save(beauty/'01'/f'frame-{frame:05d}.png')
            for field in ('depth', 'hero-mask'):
                im = Image.new('L', (32, 48), 0)
                im.paste(120 if field == 'depth' else 255, (4+frame, 5, 20+frame, 40))
                im.save(controls/'01'/f'{field}-{frame:05d}.png')
            meta = {'schema': 'persistent-signal.geometric-control.v1',
                    'month': 1, 'frame': frame, 'fps': 16, 'width': 32, 'height': 48,
                    'azimuth_degrees_unwrapped': frame * 90.,
                    'camera_world': [[float(i==j) for i in range(4)] for j in range(4)],
                    'depth_encoding': 'inverse-distance-near-white',
                    'depth_near_m': 1.8, 'depth_far_m': 18.,
                    'beauty_file': f'frame-{frame:05d}.png',
                    'depth_file': f'depth-{frame:05d}.png',
                    'hero_mask_file': f'hero-mask-{frame:05d}.png'}
            v.write_json(controls/'01'/f'control-{frame:05d}.json',meta)
        return beauty, controls

    def test_model_frame_counts(self):
        for count in (5, 17, 81):
            v.validate_count(count)
        for count in (1, 16, 80, 85):
            with self.assertRaises(ValueError):
                v.validate_count(count)

    def test_year_jobs_preserve_every_month(self):
        chunks = [v.year_indices(m) for m in range(1,13)]
        self.assertTrue(all(len(c)==81 for c in chunks))
        self.assertEqual([p for c in chunks for p in c[:80]],
                         [(m,f) for m in range(1,13) for f in range(80)])
        self.assertEqual(chunks[0][-1], chunks[1][0])
        self.assertEqual(chunks[-1][-1], (12,79))

    def test_sequence_never_resets(self):
        beauty, controls = self.source()
        rows = [v.source_frame(beauty, controls, 1, f) for f in range(5)]
        self.assertEqual(v.validate_sequence(rows), [0,90,180,270,360])
        with self.assertRaises(ValueError):
            v.validate_sequence(rows[::-1])
        with self.assertRaises(ValueError):
            v.validate_sequence(rows+[rows[-1]])
        self.assertEqual(v.validate_sequence(rows+[rows[-1]], True)[-2:],[360,360])

    def test_missing_depth_rejected(self):
        beauty, controls = self.source()
        (controls/'01/depth-00001.png').unlink()
        with self.assertRaises(FileNotFoundError):
            v.source_frame(beauty, controls, 1, 1)

    def test_wrong_geometry_dimensions_rejected(self):
        beauty, controls = self.source()
        Image.new('L',(64,48)).save(controls/'01/depth-00001.png')
        with self.assertRaises(ValueError):
            v.source_frame(beauty,controls,1,1)

    def test_constant_depth_rejected(self):
        beauty, controls = self.source()
        Image.new('L',(32,48),3).save(controls/'01/depth-00001.png')
        with self.assertRaises(ValueError):
            v.source_frame(beauty,controls,1,1)

    @unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'FFmpeg required')
    def test_encode_and_dry_run_command(self):
        beauty, controls = self.source()
        rows = [v.source_frame(beauty,controls,1,f) for f in range(5)]
        ref = beauty/'01/frame-00000.png'
        out = self.root/'bundle'
        job = v.prepare_job(rows,out,'Original cinematic performance',[ref],2026,5)
        self.assertEqual(job['state'],'controls-only')
        for name in ('beauty','depth','hero-mask'):
            self.assertEqual(v.probe(out/f'{name}.mp4'),(5,(32,48)))
        loaded, cmd = v.command_for(out/'job.json', self.root/'VACE',self.root/'models',
                                    self.root/'results',30)
        self.assertEqual(loaded['frames'],5)
        self.assertEqual(cmd[cmd.index('--src_video')+1],str(out/'depth.mp4'))
        self.assertIn('--t5_cpu',cmd)
        self.assertNotIn('--src_mask',cmd)
        self.assertEqual(cmd[cmd.index('--use_prompt_extend')+1],'plain')
        self.assertFalse((self.root/'results').exists())
        native_job, depth, identity, native = native_command(
            out/'job.json', self.root/'sd-cli',self.root/'diffusion.gguf',
            self.root/'t5.gguf',self.root/'vae.safetensors',self.root/'native',threads=8)
        self.assertEqual(native_job['frames'],5)
        self.assertEqual(depth,out/'depth.mp4')
        self.assertEqual(identity,ref)
        self.assertEqual(native[native.index('--control-video')+1],
                         str(self.root/'native/depth_frames'))
        self.assertEqual(native[native.index('--fps')+1],'16')
        self.assertEqual(native[native.index('--threads')+1],'8')
        self.assertFalse((self.root/'native').exists())
        with self.assertRaises(ValueError):
            native_command(out/'job.json', 'sd-cli','d','t','v',self.root/'native',321,512)

    def test_collect_year_fails_before_writing_if_missing_clip(self):
        with self.assertRaises(FileNotFoundError):
            v.collect_year(self.root/'results',self.root/'generated')
        self.assertFalse((self.root/'generated').exists())


if __name__ == '__main__':
    unittest.main()
