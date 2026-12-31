"""Compile a FormaCAD SDK catalog to a core WASM module with component metadata."""
import argparse
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import sys

SDK = Path(__file__).resolve().parent
sys.path.insert(0, str(SDK / "python"))
from formacad import catalog as validate_catalog

MANIFEST = """[package]
name = "forma_feature_guest"
version = "1.0.0"
edition = "2021"
publish = false
[lib]
crate-type = ["cdylib"]
[dependencies]
wit-bindgen = { version = "=0.63.0", default-features = false, features = ["macros", "realloc"] }
serde_json = "=1.0.157"
[profile.release]
opt-level = "s"
lto = true
strip = true
panic = "abort"
"""
WORLD = """package sdk:features;
world guest {
    include formacad:plugin/host@1.0.0;
    export formacad:plugin/feature@1.0.0;
}
"""


def build(catalog: Path, output: Path):
    spec = json.loads(catalog.read_text(encoding="utf-8-sig"))
    if spec.get("api") != "1.0" or spec != validate_catalog(spec.get("features", {})):
        raise ValueError("Expected a feature catalog for API 1.0")
    if output.exists():
        raise FileExistsError(output)
    with tempfile.TemporaryDirectory(prefix="forma-guest-") as work:
        root = Path(work)
        (root / "src").mkdir()
        (root / "wit").mkdir()
        (root / "Cargo.toml").write_text(MANIFEST, encoding="utf-8")
        (root / "wit/world.wit").write_text(WORLD, encoding="utf-8")
        shutil.copytree(SDK.parents[1] / "docs/plugin-api/wit/v1", root / "contract")
        shutil.copyfile(SDK / "rust/guest.rs", root / "src/lib.rs")
        shutil.copyfile(SDK / "rust/mod.rs", root / "src/sdk.rs")
        (root / "src/catalog.json").write_text(json.dumps(spec, allow_nan=False), encoding="utf-8")
        target = root / "target"
        subprocess.run(["cargo", "build", "--release", "--target", "wasm32-unknown-unknown",
                        "--target-dir", str(target), "-j", "2"], cwd=root, check=True)
        output.parent.mkdir(parents=True, exist_ok=True)
        with output.open("xb") as stream:
            stream.write((target / "wasm32-unknown-unknown/release/forma_feature_guest.wasm").read_bytes())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("catalog", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    build(args.catalog, args.output)
