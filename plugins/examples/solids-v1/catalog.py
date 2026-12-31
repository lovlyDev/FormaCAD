import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "sdk/python"))
from formacad import block, catalog, cylinder, input_length, sphere

print(json.dumps(catalog({
    "ball": sphere("Шар", input_length("radius")),
    "pin": cylinder("Pin", 2.5, input_length("height")),
    "plate": block("Plate", 10, 8, 2),
})))
