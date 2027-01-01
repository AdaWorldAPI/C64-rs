// Take an isolated pass through the real score routine. Only rising edges
// contribute, exactly 128 events per voice on this particular cartridge.
function collect(m) {
  const r = m.ram,
    words = [];
  let gate = false;
  for (let i = 0; i < 1536; i++) {
    m.tick();
    if (r[0xd404] & 1 && !gate) words.push(r[0xd400] + 256 * r[0xd401]);
    gate = !!(r[0xd404] & 1);
  }
  if (words.length !== 128) throw Error("Unexpected score");
  return words;
}
function musician() {
  onmessage = async ({ data: { binary, notes } }) => {
    try {
      const wasm = (await WebAssembly.instantiate(binary)).instance.exports;
      for (let section = 0; section < 8; section++) {
        for (let i = 0; i < 16; i++) {
          if (!wasm.write_note(i, notes[section * 16 + i]))
            throw Error("Pitch out of range");
        }
        const start = wasm.render(section);
        if (!start) throw Error("Incomplete phrase");
        const pcm = new Float32Array(
          wasm.memory.buffer,
          start,
          2 * wasm.frames(),
        ).slice();
        postMessage({ section, pcm }, [pcm.buffer]);
      }
    } catch (error) {
      postMessage({ error: String(error) });
    }
  };
}
let audio,
  worker,
  solo,
  failed = false,
  gate = false;
const takes = [];
function playAudio() {
  if (!audio) audio = new AudioContext();
  audio.resume();
  if (worker || failed || $("voice").value !== "strings") return;
  const url = URL.createObjectURL(
    new Blob(["(" + musician.toString() + ")()"], { type: "text/javascript" }),
  );
  worker = new Worker(url);
  URL.revokeObjectURL(url);
  const fail = () => {
    failed = true;
    $("audio").textContent = "Violin unavailable · chip audio";
    worker.terminate();
  };
  worker.onerror = fail;
  worker.onmessage = ({ data: { section, pcm, error } }) => {
    if (error) {
      fail();
      return;
    }
    const b = audio.createBuffer(2, pcm.length / 2, 48000);
    for (let i = 0; i < 2; i++) {
      const channel = b.getChannelData(i);
      for (let j = 0; j < channel.length; j++) channel[j] = pcm[2 * j + i];
    }
    takes[section] = b;
    $("audio").textContent = "Violin · " + (section + 1) + "/8 phrases ready";
    if (section === 7) worker.terminate();
  };
  worker.postMessage({
    binary: unpack(instrument),
    notes: collect(machine(prg, rows, labels)),
  });
}
function silence() {
  if (solo) {
    solo.stop();
    solo = null;
  }
}
function sound(r) {
  const prev = gate;
  gate = !!(r[0xd404] & 1);
  const mode = $("voice").value;
  if (!audio || !gate || prev || mode === "mute") return;
  const index = (r[13] + 127) & 127,
    section = index >> 4;
  const bow = mode === "strings" && takes[section];
  const now = audio.currentTime;
  if (index % 16 === 0) silence();
  if (bow && !solo) {
    solo = audio.createBufferSource();
    solo.buffer = bow;
    const gain = audio.createGain();
    gain.gain.value = 0.56;
    solo.connect(gain).connect(audio.destination);
    solo.start(now, (index % 16) * 0.24);
  }
  for (let i = bow ? 1 : 0; i < 3; i++) {
    const p = 0xd400 + 7 * i;
    if (!(r[p + 4] & 1)) continue;
    const osc = audio.createOscillator(),
      gain = audio.createGain();
    osc.type = i ? "triangle" : "sawtooth";
    osc.frequency.value = ((r[p] + 256 * r[p + 1]) * 985248) / 16777216;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(i ? 0.066 : 0.072, now + 0.017);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.29);
    osc.connect(gain).connect(audio.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }
}
