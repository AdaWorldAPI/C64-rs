// The same VIC positions feed two skins. Only the initial cartridge bake
// writes art into the PRG. Neither draw path can move or collect a sprite.
const canvas = document.querySelector("canvas"),
  ctx = canvas.getContext("2d");
const palette = [
  "#090819",
  "#fffbe9",
  "#923846",
  "#73efee",
  "#b45aca",
  "#59c871",
  "#393796",
  "#ffd961",
  "#e88841",
  "#674000",
  "#ff5269",
  "#343145",
  "#65617e",
  "#a6ff9a",
  "#7973e6",
  "#aeaaca",
];
const scene = document.createElement("canvas");
scene.width = 320;
scene.height = 200;
const pen = scene.getContext("2d");
let seed = 71,
  sky = -1;
function landscape(zone) {
  sky = zone;
  let state = seed + zone * 91;
  const rand = () =>
    (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const rect = (x, y, w, h, color) => {
    pen.fillStyle = color;
    pen.fillRect(x | 0, y | 0, w | 0, h | 0);
  };
  const tones = [
    [
      "#0c0b29",
      "#48217d",
      "#ed4581",
      "#ff9856",
      "#fff697",
      "#612b78",
      "#391d61",
    ],
    [
      "#040d30",
      "#193f89",
      "#2d8ca6",
      "#9df6ba",
      "#faffc4",
      "#156076",
      "#193466",
    ],
    [
      "#1a0a30",
      "#6b1a58",
      "#c72a50",
      "#ff7a39",
      "#ffe792",
      "#783049",
      "#461635",
    ],
  ][zone];
  const sx = 198 + Math.floor(rand() * 54);
  const grad = pen.createLinearGradient(0, 0, 0, 150);
  [0, 0.43, 0.77, 1].forEach((stop, i) => grad.addColorStop(stop, tones[i]));
  rect(0, 0, 320, 200, grad);
  for (let i = 0; i < 165; i++) {
    let x = rand() * 320,
      y = rand() * 100;
    rect(x, y, 1, 1, i % 4 ? "#d4cfff70" : "#fffccc");
    if (i % 20 === 0) {
      rect(x - 1, y, 3, 1, "#ffeaff88");
      rect(x, y - 1, 1, 3, "#ffeaff88");
    }
  }
  const halo = pen.createRadialGradient(sx, 101, 21, sx, 101, 88);
  halo.addColorStop(0, tones[3] + "97");
  halo.addColorStop(1, tones[3] + "00");
  rect(0, 0, 320, 180, halo);
  for (let i = -38; i <= 38; i++) {
    const dx = Math.round(Math.sqrt(38 ** 2 - i * i));
    if (i > 0 && i % 5 < 1 + i / 24) continue;
    rect(sx - dx, 100 + i, dx * 2, 1, i < 0 ? tones[4] : tones[3]);
  }
  for (let i = 0; i < 34; i++)
    rect(rand() * 320, 58 + rand() * 74, rand() * 62, 1, tones[4] + "40");
  for (let k = 0; k < 3; k++) {
    let z = 0;
    for (let x = 0; x < 320; x++) {
      z = z * 0.86 + rand() * 5 - 2.5;
      const y =
        108 +
        k * 16 +
        z +
        9 * Math.sin(x * 0.058 + k * 5) +
        6 * Math.cos(x * 0.023 + k) +
        4 * Math.sin(x * 0.142 + k);
      rect(x, y, 1, 157 - y, [tones[5], tones[6], "#171432"][k]);
    }
  }
  for (let i = 0; i < 104; i++) {
    let x = rand() * 320,
      h = rand() ** 3 * 37 * (Math.abs(x - sx) / 195) + rand() * 12;
    let w = 2 + rand() * 8,
      y = 155 - h;
    rect(x, y, w, h + 1, "#110e2a");
    rect(x, y, w, 1, tones[2] + "99");
    if (i % 6 === 0) {
      rect(x + 1, y - 9, 1, 9, "#171032");
      rect(x + 1, y - 9, 1, 1, "#ffb678");
    }
    for (let j = 2; j < h; j += 3)
      if (rand() > 0.4)
        rect(x + 1, y + j, w * 0.55, 1, i % 3 ? tones[2] + "bb" : "#97ebfc");
  }
  const sea = pen.createLinearGradient(0, 155, 0, 200);
  sea.addColorStop(0, tones[6]);
  sea.addColorStop(1, "#0b0b27");
  rect(0, 155, 320, 45, sea);
  for (let i = 0; i < 440; i++) {
    const x = rand() * 320,
      y = 155 + rand() * 45;
    rect(
      x,
      y,
      2 + rand() * 11,
      1,
      Math.abs(x - sx) < rand() * 45
        ? tones[i % 2 ? 3 : 2] + "aa"
        : tones[2] + "44",
    );
  }
}
function bake(prg) {
  landscape(0);
  const put = (addr, value) => (prg[addr - 2047] = value);
  const pixels = pen.getImageData(0, 0, 320, 200).data;
  const rgb = palette.map((s) =>
    s
      .slice(1)
      .match(/../g)
      .map((a) => parseInt(a, 16)),
  );
  for (let tile = 0; tile < 1000; tile++) {
    const levels = [],
      ix = (tile % 40) * 8 + Math.floor(tile / 40) * 2560;
    for (let i = 0; i < 64; i++) {
      const n = (ix + (i & 7) + (i >> 3) * 320) * 4;
      levels.push(
        rgb.map(
          ([r, g, b]) =>
            (r - pixels[n]) ** 2 +
            (g - pixels[n + 1]) ** 2 +
            (b - pixels[n + 2]) ** 2,
        ),
      );
    }
    let best = Infinity,
      a = 0,
      b = 1;
    for (let i = 0; i < 16; i++)
      for (let j = i + 1; j < 16; j++) {
        let loss = 0;
        for (const row of levels) loss += Math.min(row[i], row[j]);
        if (loss < best) {
          best = loss;
          a = i;
          b = j;
        }
      }
    put(0x1800 + tile, tile < 40 || tile >= 960 ? 0x10 : a * 16 + b);
    for (let y = 0; y < 8; y++) {
      let line = 0;
      for (let x = 0; x < 8; x++) {
        const pair = levels[y * 8 + x];
        line = line * 2 + Number(pair[a] < pair[b]);
      }
      put(0x2000 + tile * 8 + y, tile < 40 || tile >= 960 ? 0 : line);
    }
  }
  const type = document.createElement("canvas").getContext("2d");
  type.canvas.width = 320;
  type.canvas.height = 8;
  function text(address, s) {
    type.clearRect(0, 0, 320, 8);
    type.font = "bold 8px monospace";
    type.textAlign = "center";
    Array.from(s).forEach((c, i) => type.fillText(c, i * 8 + 4, 7));
    let px = type.getImageData(0, 0, 320, 8).data;
    for (let x = 0; x < s.length; x++)
      for (let y = 0; y < 8; y++) {
        let v = 0;
        for (let k = 0; k < 8; k++)
          v = v * 2 + Number(px[4 * (320 * y + 8 * x + k) + 3] > 80);
        put(address + x * 8 + y, v);
      }
  }
  text(0x1300, "0123456789");
  text(0x2000, " CRYSTAL 00/12  HULL 3          PULSE");
  [
    "FIRE TO LAUNCH",
    "COLLECT 12   FIRE FOR SHIELD",
    "HULL LOST   FIRE TO RETRY",
    "ORBIT REACHED   FIRE TO REPLAY",
  ].forEach((s, i) =>
    text(
      0x1400 + i * 256,
      s.padStart(Math.floor((32 + s.length) / 2)).padEnd(32),
    ),
  );
  return prg;
}
function draw(r, native, time) {
  const zone = Math.max(0, Math.min(2, r[7] - 2));
  if (zone !== sky) landscape(zone);
  const box = (x, y, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(x | 0, y | 0, w, h);
  };
  if (native) {
    for (let t = 0; t < 1000; t++) {
      const color = r[1024 + t],
        x = (t % 40) * 8,
        y = ((t / 40) | 0) * 8;
      box(x, y, 8, 8, palette[color & 15]);
      for (let j = 0; j < 8; j++) {
        let bits = r[8192 + t * 8 + j];
        for (let i = 0; i < 8; i++)
          if (bits & (128 >> i)) box(x + i, y + j, 1, 1, palette[color >> 4]);
      }
    }
  } else {
    ctx.drawImage(scene, 0, 0);
    for (let i = 0; i < 44; i++)
      box(
        320 - ((time * (1 + (i % 3)) * 0.65 + i * 53.1) % 324),
        12 + ((i * 37) % 138),
        (i % 4) + 1,
        1,
        "#ffffff55",
      );
  }
  for (let i = 6; i >= 0; i--) {
    if (!(r[0xd015] & (1 << i))) continue;
    const x = r[0xd000 + 2 * i] + ((r[0xd010] >> i) & 1) * 256 - 24,
      y = r[0xd001 + 2 * i] - 50;
    if (y < -20) continue;
    const p = r[2040 + i] * 64,
      colors = [
        null,
        palette[r[0xd025]],
        palette[r[0xd027 + i]],
        palette[r[0xd026]],
      ];
    if (!native) {
      const glow = ctx.createRadialGradient(
        x + 12,
        y + 10,
        1,
        x + 12,
        y + 10,
        19,
      );
      glow.addColorStop(0, colors[2] + "be");
      glow.addColorStop(1, colors[2] + "00");
      ctx.fillStyle = glow;
      ctx.fillRect(x - 8, y - 10, 40, 40);
      if (!i) {
        box(x - 11 - (time % 9), y + 8, 17 + (time % 9), 3, "#487cff");
        box(x - 7 - (time % 4), y + 9, 12 + (time % 4), 1, "#c7ffff");
        if (r[16]) {
          ctx.beginPath();
          ctx.arc(x + 12, y + 9, 16, 0, 2 * Math.PI);
          ctx.strokeStyle = "#8effed";
          ctx.stroke();
        }
      }
    }
    for (let j = 0; j < 21; j++)
      for (let col = 0; col < 12; col++) {
        const bits = (r[p + 3 * j + (col >> 2)] >> (6 - (col & 3) * 2)) & 3;
        if (bits) box(x + 2 * col, y + j, 2, 1, colors[bits]);
      }
  }
}
