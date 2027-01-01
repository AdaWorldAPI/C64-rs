const fs = require("node:fs"),
  assert = require("node:assert/strict");
const read = (f) => fs.readFileSync(f, "utf8");
const machine = Function(read("graph.js") + "\nreturn machine")();
const rows = read("out/lift.jsonl").trim().split("\n").map(JSON.parse);
const labels = JSON.parse(read("out/labels.json"));
const prg = fs.readFileSync("out/blank.prg");
const m = machine(prg, rows, labels),
  r = m.ram;
console.log(m.blocks.size, rows.length, r.slice(2, 9), r.slice(64, 71));
assert.equal(r.length, 65536);
assert.equal(r[4], 3);
m.tick(16);
for (let f = 0; f < 2500 && r[2] === 1; f++) m.tick();
console.log(r.slice(2, 9));
assert.equal(r[2], 2);
m.tick(16);
assert.equal(r[2], 1);
const samples = [];
for (let f = 0; f < 2500 && r[2] === 1; f++) {
  let nearest = 500,
    target = 0,
    joy = 0;
  for (let i = 1; i <= 6; i++) {
    let dx = r[64 + i] + 256 * r[72 + i] - r[64];
    if (!r[80 + i] || dx < -12) continue;
    if (i % 2 && dx < nearest) {
      nearest = dx;
      target = r[80 + i];
    }
    if (!(i % 2) && dx < 35 && !r[5] && Math.abs(r[80 + i] - r[80]) < 38)
      joy = 16;
  }
  if (target) joy |= target > r[80] + 2 ? 2 : target < r[80] - 2 ? 1 : 0;
  m.tick(joy);
  samples.push([
    joy,
    ...r.slice(2, 20),
    ...r.slice(64, 87),
    ...r.slice(0xd000, 0xd011),
    ...r.slice(0xd400, 0xd415),
  ]);
}
assert.equal(r[2], 3);
assert.equal(r[3], 12);
fs.writeFileSync("out/flight.json", JSON.stringify(samples));
console.log("Victory in", samples.length, "frames");
