import json
from pathlib import Path
import sys
import unittest

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "python"))
from formacad import block, catalog, cylinder, input_length, sphere


class TestFeatures(unittest.TestCase):
    def test_shared_contract(self):
        spec = catalog({
            "ball": sphere("Шар", input_length("radius")),
            "pin": cylinder("Pin", 2.5, input_length("height")),
            "plate": block("Plate", 10, 8, 2),
        })
        self.assertEqual(spec, json.loads((HERE / "catalog.json").read_text(encoding="utf-8")))

    def test_rejects_bad_dimensions(self):
        for value in [-1, 0, True, 10001, float("inf"), float("nan")]:
            with self.assertRaises(ValueError):
                catalog({"ball": sphere("Ball", value)})
        with self.assertRaises(ValueError):
            input_length("../x")


if __name__ == "__main__":
    unittest.main()
