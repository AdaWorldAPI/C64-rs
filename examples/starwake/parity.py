"""Replay the winning input stream in an independent NMOS 6502 implementation."""

import json
from pathlib import Path
from py65.devices.mpu6502 import MPU

labels = json.loads(Path("out/labels.json").read_text())
cpu = MPU(pc=labels["boot"])
ram = cpu.memory
ram[0x801:0x4000] = Path("out/blank.prg").read_bytes()[2:]


def tick(joy):
    ram[0xDC00] = joy ^ 255
    for _ in range(12000):
        if cpu.pc == labels["raster"]:
            ram[0xD011] |= 128
        if cpu.pc == labels["sync"]:
            ram[0xD011] &= 127
        cpu.step()
        if cpu.pc == labels["raster"]:
            return
    raise RuntimeError("No raster yield")


tick(0)
tick(16)
# Reset starts a fresh game after game over in check.cjs. Match its music clock.
for _ in range(2500):
    if ram[2] != 1:
        break
    tick(0)
assert ram[2] == 2
tick(16)
events = json.loads(Path("out/flight.json").read_text())
for frame, (joy, *expected) in enumerate(events):
    tick(joy)
    observed = ram[2:20] + ram[64:87] + ram[0xD000:0xD011] + ram[0xD400:0xD415]
    assert observed == expected, (frame, observed, expected)
assert ram[2] == 3 and ram[3] == 12
print("py65 matches the winning trace over", len(events), "frames")
