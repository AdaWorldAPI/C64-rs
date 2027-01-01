const $ = (id) => document.getElementById(id);
const unpack = (s) => Uint8Array.from(atob(s), (x) => x.charCodeAt(0));
const prg = bake(unpack(cartridge));
let game = machine(prg, rows, labels),
  r = game.ram;
let paused = false,
  keys = 0,
  target = null,
  pulse = false,
  cursor = 0,
  frame = 0,
  last = 0,
  elapsed = 0;
const zones = ["Signal coast", "Polar reach", "Ember ridge"];
$("stats").textContent =
  rows.length + " instructions · " + game.blocks.size + " blocks";
function start() {
  if ($("voice").value !== "mute") playAudio();
  if (r[2] === 1) {
    game = machine(prg, rows, labels);
    r = game.ram;
    silence();
  }
  game.tick(0);
  game.tick(16);
  game.tick(0);
  paused = false;
  keys = 0;
  target = null;
  sync();
}
function sync() {
  const state = r[2];
  $("pause").disabled = state !== 1;
  $("pause").textContent = paused ? "Resume" : "Pause";
  $("intro").hidden = state === 1;
  $("title").textContent = ["STARWAKE", "", "Hull lost", "Orbit reached"][
    state
  ];
  $("subtitle").textContent =
    state === 0 ? "01  /  SIGNAL COAST" : r[3] + " OF 12 PRISMS";
  $("launch").textContent = state === 0 ? "▶  Launch" : "↻  Fly again";
  $("gems").textContent = "◆ " + r[3] + " / 12";
  $("hull").textContent = "HULL " + r[4] + " / 3";
  $("meter").textContent = r[16]
    ? "SHIELD ON"
    : r[5]
      ? "PULSE " + (r[5] / 50).toFixed(1) + "s"
      : "PULSE READY";
  $("live").textContent = paused ? "PAUSED" : "● LIVE";
  $("goal").textContent =
    state === 1
      ? zones[r[7] - 2] + "   /   Collect 12 prisms. Avoid red mines."
      : "Collect 12 gold prisms. Dodge the red mines.";
  draw(r, $("skin").value === "vic", frame);
}
function inspect() {
  const path = game.trace,
    n = path.length;
  cursor %= n;
  const pc = path[cursor],
    block = game.blocks.get(pc);
  $("pos").textContent = "Last frame · " + (cursor + 1) + " / " + n;
  $("pc").textContent = "$" + hex(pc);
  $("trace").replaceChildren(
    ...block.rows.map(([p, , ,], i) => {
      const line = document.createElement("div");
      line.textContent = " " + hex(p) + "  " + block.rows[i][2];
      return line;
    }),
  );
  $("trace").scrollTop = 0;
  $("edges").innerHTML = Array.from({ length: 4 }, (_, i) => {
    const p = path[cursor + i];
    if (p === undefined) return "";
    const x = i * 62;
    return (
      '<g transform="translate(' +
      x +
      ',19)">' +
      (i && p ? '<path stroke="#b899f2" d="M-10 15H0"/>' : "") +
      '<rect width="52" height="30" fill="' +
      (i ? "#322952" : "#8aeed6") +
      '" rx="5"/><text x="26" y="19" text-anchor="middle" fill="' +
      (i ? "#ece7ff" : "#162238") +
      '" font-family="monospace" font-size="12">' +
      hex(p) +
      "</text></g>"
    );
  }).join("");
  $("freq").textContent = [0, 7, 14]
    .map(
      (i) =>
        Math.round(
          ((r[0xd400 + i] + 256 * r[0xd401 + i]) * 985248) / 16777216,
        ) + " Hz",
    )
    .join(" · ");
}
function freeze(value) {
  paused = value;
  keys = 0;
  target = null;
  pulse = false;
  silence();
  sync();
  inspect();
}
function tick() {
  let joy = keys;
  if (target) {
    const dx = target[0] - (r[64] - 12),
      dy = target[1] - (r[80] - 41);
    joy |= (dx > 2 ? 8 : dx < -2 ? 4 : 0) | (dy > 2 ? 2 : dy < -2 ? 1 : 0);
  }
  if (pulse) joy |= 16;
  pulse = false;
  game.tick(r[2] === 1 ? joy : 0);
  frame++;
  if (!paused) sound(r);
}
function loop(t) {
  elapsed += Math.min(80, t - last);
  last = t;
  if (!paused) {
    while (elapsed >= 20) {
      tick();
      elapsed -= 20;
    }
    sync();
    const i = Math.floor(t / 145);
    if (cursor !== i % game.trace.length) {
      cursor = i % game.trace.length;
      inspect();
    }
  } else elapsed = 0;
  requestAnimationFrame(loop);
}
$("launch").onclick = start;
$("restart").onclick = start;
$("skin").onchange = sync;
$("pause").onclick = () => freeze(!paused);
$("voice").onchange = () => {
  silence();
  if ($("voice").value !== "mute") playAudio();
};
$("step").onclick = () => {
  freeze(true);
  tick();
  cursor = 0;
  sync();
  inspect();
};
$("next").onclick = () => {
  freeze(true);
  cursor++;
  inspect();
};
$("pulse").onpointerdown = (e) => {
  e.preventDefault();
  pulse = true;
};
$("download").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([prg]));
  a.download = "starwake.prg";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
const controls = {
  ArrowUp: 1,
  ArrowDown: 2,
  ArrowLeft: 4,
  ArrowRight: 8,
  KeyW: 1,
  KeyS: 2,
  KeyA: 4,
  KeyD: 8,
  Space: 16,
};
onkeydown = (e) => {
  if (e.target.tagName === "SELECT" && e.code !== "Space") return;
  if (e.code === "KeyP" && !e.repeat) freeze(!paused);
  if (!controls[e.code]) return;
  e.preventDefault();
  if (e.code === "Space" && r[2] !== 1) {
    if (!e.repeat) start();
    return;
  }
  keys |= controls[e.code];
};
onkeyup = (e) => {
  keys &= ~controls[e.code];
};
onblur = () => {
  if (r[2] === 1) freeze(true);
};
function aim(e) {
  const b = canvas.getBoundingClientRect();
  target = [
    ((e.clientX - b.left) * 320) / b.width,
    ((e.clientY - b.top) * 200) / b.height,
  ];
}
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  aim(e);
};
canvas.onpointermove = (e) => {
  if (canvas.hasPointerCapture(e.pointerId)) aim(e);
};
canvas.onpointerup = canvas.onpointercancel = () => {
  target = null;
};
sync();
inspect();
requestAnimationFrame(loop);
