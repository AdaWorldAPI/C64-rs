"""Assemble the original fixture with py65. Nothing here decodes instructions."""

from pathlib import Path
from py65.assembler import Assembler
from py65.devices.mpu6502 import MPU
import json

OUT = Path("out")
OUT.mkdir(exist_ok=True)
asm = Assembler(MPU())
labels = {}
for final in [False, True]:
    pc = 0
    b = bytearray(65536)
    for line in Path("flight.asm").read_text().splitlines():
        raw = line.split(";", 1)[0].strip()
        if not raw:
            continue
        if raw.endswith(":"):
            labels[raw[:-1]] = pc
            continue
        op, *args = raw.split()
        if op == ".org":
            pc = int(args[0][1:], 16)
            continue
        if op == ".byte":
            data = bytes(int(x[1:], 16) for x in args[0].split(","))
        else:
            if args and args[0].isalpha() and args[0] != "a":
                dest = labels[args[0]] if final else pc
                raw = op + " $%04X" % dest
                if final and op.startswith("b") and not -128 <= dest - pc - 2 < 128:
                    raise ValueError(f"Branch out of range at {pc:04X}")
            data = asm.assemble(raw, pc=pc)
        b[pc : pc + len(data)] = bytes(data)
        pc += len(data)
assert pc <= 0x1200 and labels["boot"] == 2061
(OUT / "code.prg").write_bytes(bytes([1, 8]) + b[0x801:pc])
(OUT / "labels.json").write_text(json.dumps(labels))


def arr(addr, values):
    b[addr : addr + len(values)] = bytes(values)


arr(0x1200, [253, 254, 255, 254, 255, 254, 255])
arr(0x1210, [3, 7, 10, 7, 10, 7, 10])
arr(0x1220, [74, 105, 161, 217, 17, 73, 49])
arr(0x1230, [0, 0, 0, 0, 1, 1, 0])
arr(0x1240, [147, 104, 196, 144, 82, 182, 73])
arr(0x1250, [1, 2, 4, 8, 16, 32, 64])
arr(0x1260, [8 * (i % 10) for i in range(13)])
# 16 bars of 4/4 in D minor. Violin, inner voice, bass.
solo = [
    [74, 76, 77, 81, 79, 77, 76, 72],
    [70, 74, 77, 81, 82, 81, 77, 74],
    [69, 72, 77, 79, 81, 84, 81, 77],
    [76, 72, 76, 79, 81, 79, 76, 73],
    [74, 81, 86, 84, 82, 81, 77, 74],
    [79, 77, 79, 82, 86, 89, 86, 82],
    [81, 79, 77, 76, 74, 76, 77, 79],
    [81, 76, 73, 69, 76, 81, 85, 81],
    [89, 88, 86, 81, 77, 81, 86, 88],
    [89, 86, 82, 77, 74, 77, 82, 86],
    [84, 81, 77, 72, 69, 72, 77, 81],
    [79, 76, 72, 67, 76, 79, 84, 88],
    [86, 81, 77, 74, 77, 81, 84, 81],
    [82, 79, 74, 70, 74, 79, 82, 86],
    [85, 88, 93, 88, 85, 81, 76, 73],
    [74, 77, 81, 86, 81, 77, 76, 73],
]
chords = [
    (38, 57, 62, 65),
    (34, 53, 58, 62),
    (41, 57, 60, 65),
    (36, 55, 60, 64),
    (38, 57, 62, 65),
    (43, 58, 62, 67),
    (41, 57, 60, 65),
    (33, 57, 61, 64),
    (38, 57, 62, 65),
    (34, 53, 58, 62),
    (41, 57, 60, 65),
    (36, 55, 60, 64),
    (38, 57, 62, 65),
    (43, 58, 62, 67),
    (33, 57, 61, 64),
    (38, 57, 62, 65),
]
voices = [sum(solo, []), [], []]
for bass, a, d, c in chords:
    voices[1].extend([a, d, c, d, a, d, c, d])
    voices[2].extend(
        [bass, bass + 12, bass + 7, bass + 12, bass, bass + 12, bass + 7, bass + 12]
    )
for i, mel in enumerate(voices):
    sid = [round(440 * 2 ** ((m - 69) / 12) * 16777216 / 985248) for m in mel]
    arr(0x1C00 + 256 * i, [n & 255 for n in sid])
    arr(0x1C80 + 256 * i, [n >> 8 for n in sid])
# 12 x 21 multicolour sprites, 1 white, 2 colour, 3 outline
sprites = [
    """............
............
..33........
..323.......
...313......
...31133....
.33221113...
33222111133.
321122221113
312111111123
32222222233.
.33222333...
..3213......
.3213.......
.323........
.33.........
............
............
............
............
............""",
    """............
............
.....33.....
....3223....
...321123...
...321123...
..32211223..
..32111223..
.3221112223.
.3211111223.
.3222112223.
..32211223..
..32212223..
...321223...
...322223...
....3223....
.....33.....
............
............
............
............""",
    """............
.....33.....
..3..33..3..
..23322332..
..32222223..
.3223223223.
.3233333323.
..33333333..
332331133233
322311113223
332331133233
..33333333..
.3233333323.
.3223223223.
..32222223..
..23322332..
..3..33..3..
.....33.....
............
............
............""",
]
for n, s in enumerate(sprites):
    raw = s.replace(".", "0").splitlines()
    assert len(raw) == 21 and all(len(l) == 12 for l in raw)
    arr(0x3F40 + 64 * n, b"".join(int(l, 4).to_bytes(3, "big") for l in raw))

(OUT / "blank.prg").write_bytes(bytes([1, 8]) + b[0x801:0x4000])
