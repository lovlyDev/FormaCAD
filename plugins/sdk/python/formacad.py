"""Build-time FormaCAD Plugin API 1.0 feature definitions."""
import re
from typing import TypeAlias

Length: TypeAlias = int | float | dict[str, str]
Solid: TypeAlias = dict[str, str | Length]
_KEY = re.compile(r"[a-z][a-zA-Z0-9_]{0,40}")
_FIELDS = {"sphere": ("radius",), "cylinder": ("radius", "height"),
           "block": ("width", "depth", "height")}


def input_length(name: str) -> Length:
    if not _KEY.fullmatch(name):
        raise ValueError("Invalid input ID")
    return {"input": name}


def sphere(name: str, radius: Length) -> Solid:
    return {"shape": "sphere", "name": name, "radius": radius}


def cylinder(name: str, radius: Length, height: Length) -> Solid:
    return {"shape": "cylinder", "name": name, "radius": radius, "height": height}


def block(name: str, width: Length, depth: Length, height: Length) -> Solid:
    return {"shape": "block", "name": name, "width": width, "depth": depth, "height": height}


def _length(value: object) -> bool:
    if isinstance(value, dict):
        return (set(value) == {"input"} and isinstance(value["input"], str)
                and bool(_KEY.fullmatch(value["input"])))
    return type(value) in (float, int) and 0 < value <= 10000


def catalog(features: dict[str, Solid]) -> dict:
    if not 1 <= len(features) <= 32:
        raise ValueError("Invalid feature count")
    for key, solid in features.items():
        name = solid.get("name")
        fields = _FIELDS.get(solid.get("shape"))
        if (not _KEY.fullmatch(key) or not isinstance(name, str) or not name.strip()
                or len(name) > 80 or re.search(r"[\x00-\x1f\x7f-\x9f]", name)
                or not fields or set(solid) != {"shape", "name", *fields}):
            raise ValueError("Invalid feature definition")
        for field in fields:
            if not _length(solid[field]):
                raise ValueError("Invalid length " + field)
    return {"api": "1.0", "features": features}
