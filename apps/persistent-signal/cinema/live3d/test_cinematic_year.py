"""Regression tests for the local-only cinematic concept assembler."""
import json
import tempfile
import unittest
from pathlib import Path
from PIL import Image
from assemble_cinematic_year import load_shots, atmosphere, OW, OH
from year_plan import MONTHS, timeline

class CinematicYearTest(unittest.TestCase):
    def manifest(self, root):
        shots=[]
        for i,month in enumerate(MONTHS):
            entries=[]
            for j in range(2):
                path=root/f"{i}-{j}.png"
                Image.new("RGB",(100,80),(i*10,j*100,80)).save(path)
                entries.append({"file":str(path),"bounds":[0,0,1,1]})
            shots.append({"month":month,"shots":entries})
        path=root/"shots.json"
        return path,{"chapters":shots}

    def test_full_year_and_crop(self):
        with tempfile.TemporaryDirectory() as d:
            path,data=self.manifest(Path(d));path.write_text(json.dumps(data))
            self.assertEqual(len(load_shots(path)),12)
            self.assertEqual(load_shots(path)[0]["shots"][0]["crop"],(0,0,100,80))
            self.assertEqual(timeline(24)[-1]["endFrame"],1584)

    def test_duplicate_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            path,data=self.manifest(Path(d))
            data["chapters"][1]["shots"][0]=data["chapters"][0]["shots"][0]
            path.write_text(json.dumps(data))
            with self.assertRaisesRegex(ValueError,"Reused"):load_shots(path)

    def test_missing_month_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            path,data=self.manifest(Path(d));data["chapters"].pop()
            path.write_text(json.dumps(data))
            with self.assertRaisesRegex(ValueError,"12 ordered"):load_shots(path)

    def test_atmosphere_dimensions(self):
        output=list(atmosphere(0,0,3))
        self.assertEqual(len(output),3)
        self.assertEqual(len(output[0]),OW*OH*4)
        self.assertNotEqual(output[0],output[-1])

if __name__=="__main__":unittest.main()
