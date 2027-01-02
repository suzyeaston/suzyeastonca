import tempfile, unittest
from pathlib import Path
from PIL import Image
from render import INTRO,CHAPTER,OUTRO,shot_at,total_frames,rigid_crop,validate,read_project
class CinemaTests(unittest.TestCase):
    def test_timing_and_angles(self):
        self.assertEqual(total_frames(12),2412)
        self.assertEqual(shot_at(0,12)[3],"intro")
        self.assertEqual(shot_at(INTRO,12), (0,0,0.0,"chapter"))
        self.assertEqual(shot_at(INTRO+CHAPTER//2,12),(0,1,0.0,"chapter"))
        self.assertEqual(shot_at(INTRO+CHAPTER,12),(1,0,0.0,"chapter"))
        self.assertEqual(shot_at(total_frames(12)-1,12)[3],"outro")
        with self.assertRaises(ValueError):shot_at(total_frames(12),12)
    def test_rigid_crop_no_flip_or_shear(self):
        # A straight vertical boundary must remain vertical throughout camera moves.
        im=Image.new("RGB",(600,1000),(250,0,0));im.paste((0,250,0),(300,0,600,1000))
        for angle in (0,1):
            for phase in (0,.25,.5,.75,1):
                frame=rigid_crop(im,phase,angle,[.5,.5])
                self.assertEqual(frame.size,(540,960))
                self.assertEqual(frame.getpixel((1,1)),(250,0,0))
                self.assertEqual(frame.getpixel((538,958)),(0,250,0))
                for x in (100,260,280,450):
                    self.assertEqual(frame.getpixel((x,5)),frame.getpixel((x,950)))
    def test_missing_or_duplicate_views_rejected(self):
        with tempfile.TemporaryDirectory() as td:
            a=Path(td)/"a.png";Image.new("RGB",(60,100)).save(a)
            with self.assertRaises(ValueError):validate({"chapters":[{"views":[{"file":str(a),"azimuth":0},{"file":str(a),"azimuth":90}]}]})
            with self.assertRaises(ValueError):validate({"chapters":[{"views":[{"file":str(a),"azimuth":0},{"file":str(a)+".bad","azimuth":90}]}]})
if __name__=="__main__":unittest.main()
