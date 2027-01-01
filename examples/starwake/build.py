"""Generate one self-contained playable file. Run from examples/starwake."""

import base64
import json
from pathlib import Path
import subprocess as sp
import sys

out = Path("out")
run = sp.check_call
run([sys.executable, "assemble.py"])
with (out / "lift.jsonl").open("wb") as stream:
    run(
        [
            "cargo",
            "run",
            "--manifest-path",
            "../../Cargo.toml",
            "-p",
            "c64-lift",
            "--example",
            "starwake",
            "--",
            "out/code.prg",
        ],
        stdout=stream,
    )
run(["cargo", "build", "--release", "--target", "wasm32-unknown-unknown"])
run(["node", "check.cjs"])
run([sys.executable, "parity.py"])
rows = [json.loads(row) for row in (out / "lift.jsonl").read_text().splitlines()]


def data(file):
    return base64.b64encode(Path(file).read_bytes()).decode()


script = "\n".join(
    [
        "'use strict';",
        'const cartridge="' + data(out / "blank.prg") + '";',
        'const instrument="'
        + data("target/wasm32-unknown-unknown/release/starwake.wasm")
        + '";',
        "const labels=" + (out / "labels.json").read_text() + ";",
        "const rows=" + json.dumps(rows, separators=(",", ":")) + ";",
        *(
            Path(name + ".js").read_text()
            for name in ["graph", "stage", "audio", "app"]
        ),
    ]
)
(out / "Starwake-64.html").write_text(
    Path("index.html").read_text().replace("/* bundle */", script)
)
