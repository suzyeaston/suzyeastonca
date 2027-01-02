import json
import tempfile
import unittest
from pathlib import Path
from look_profiles import load_look, validate_look

HERE=Path(__file__).resolve().parent
class LookTests(unittest.TestCase):
    def test_exact_month_and_base(self):
        path=HERE/"look.example.json"
        self.assertEqual(load_look(path)["glasses"],"clear")
        self.assertEqual(load_look(path,"01")["fringe"],"straight")
        self.assertFalse(load_look(path,"12")["backpack"])
        self.assertNotEqual(load_look(path,"01")["hair_base"],load_look(path,"12")["hair_base"])
    def test_no_silent_month_fallback(self):
        with self.assertRaises(ValueError):
            load_look(HERE/"look.example.json","06")
    def test_invalid_shapes(self):
        for change in ({"hair_length":True},{"hair_wave":float("nan")},{"hair_tip":[1,2,3]},{"glasses":"invalid"},{"backpack":"yes"},{"private_photo":"unapproved"}):
            with self.subTest(change=change),self.assertRaises(ValueError):
                validate_look(change)
    def test_validate_unused_months(self):
        with tempfile.TemporaryDirectory() as path:
            p=Path(path)/"looks.json"
            p.write_text(json.dumps({"months":{"01":{},"02":{"hair_length":9}}}))
            with self.assertRaises(ValueError):load_look(p,"01")
if __name__=="__main__":unittest.main()
