// Consume the real c64-lift rows. No opcode table and no mnemonic parsing.
const hex = (n) => n.toString(16).toUpperCase().padStart(4, "0");
function graph(rows, prg, load) {
  const starts = new Set([rows[0][0]]);
  for (const [pc, bytes, , ops] of rows) {
    if (!bytes.every((v, i) => prg[pc + i - load + 2] === v))
      throw Error("Stale lift at " + hex(pc));
    for (const { target } of ops.flatMap(Object.values)) {
      if (!target) continue;
      starts.add(pc + bytes.length);
      if (target.space === "Ram") starts.add(target.offset);
    }
  }
  const blocks = new Map();
  let block;
  for (const row of rows) {
    if (starts.has(row[0])) {
      block = { pc: row[0], rows: [], visits: 0 };
      blocks.set(row[0], block);
    }
    block.rows.push(row);
  }
  return blocks;
}

// Lower the integer R2IL subset used by this fixture into WebAssembly.
// Each function returns its successor address. Registers persist in globals,
// Unique temporaries are local to the block. Reject unknown operations.
function compile(blocks) {
  const leb = (n) => {
    const out = [];
    do {
      let a = n & 127;
      n >>>= 7;
      out.push(n ? a | 128 : a);
    } while (n);
    return out;
  };
  const sized = (a) => [...leb(a.length), ...a],
    section = (id, a) => [id, ...sized(a)];
  const str = (s) => sized(Array.from(s, (x) => x.charCodeAt(0)));
  const c = (n) => {
    const a = leb(n);
    if (a.at(-1) & 64) {
      a[a.length - 1] |= 128;
      a.push(0);
    }
    return [65, ...a];
  };
  const mask = (x) => (x.size === 1 ? 255 : 65535);
  const read = (x) => {
    if (x.space === "Const") return c(x.offset & mask(x));
    if (x.space === "Register") return [35, ...leb(x.offset)];
    if (x.space === "Unique" && x.offset < 128) return [32, ...leb(x.offset)];
    throw Error("Unknown storage " + JSON.stringify(x));
  };
  const bin = {
    IntAdd: 106,
    IntSub: 107,
    IntAnd: 113,
    IntOr: 114,
    IntXor: 115,
    IntLeft: 116,
    IntRight: 118,
    IntEqual: 70,
    IntNotEqual: 71,
    IntLessEqual: 77,
  };
  function lower(block) {
    const out = [1, ...leb(128), 127];
    const emit = (...parts) => out.push(...parts.flat());
    for (const [pc, bytes, , ops] of block.rows) {
      block.next = pc + bytes.length;
      for (const row of ops) {
        const [[op, { dst, src, a, b, addr, val, target, cond, space }]] =
          Object.entries(row);
        if (space && space !== "Ram") throw Error("Unexpected memory space");
        if (op in bin) emit(read(a), read(b), bin[op]);
        else
          switch (op) {
            case "Copy":
            case "IntZExt":
              emit(read(src));
              break;
            case "IntNot":
              emit(read(src), c(mask(src)), 115);
              break;
            case "BoolNot":
              emit(read(src), 69);
              break;
            case "IntCarry":
              emit(read(a), read(b), 106, c(mask(a)), 75);
              break;
            case "IntSLess": {
              const sign = c((mask(a) + 1) / 2);
              emit(read(a), sign, 115, read(b), sign, 115, 73);
              break;
            }
            case "Load":
              emit(read(addr), dst.size === 1 ? 45 : 47, 0, 0);
              break;
            case "Store":
              emit(read(addr), read(val), val.size === 1 ? 58 : 59, 0, 0);
              continue;
            case "CBranch":
              emit(c(target.offset), c(block.next), read(cond), 27, 15);
              continue;
            case "Branch":
            case "Call":
              emit(c(target.offset), 15);
              continue;
            case "Return":
              emit(read(target), 15);
              continue;
            default:
              throw Error("Unsupported R2IL " + op);
          }
        if (
          !["Register", "Unique"].includes(dst.space) ||
          ![1, 2].includes(dst.size)
        )
          throw Error("Unsupported destination");
        emit(
          c(mask(dst)),
          113,
          dst.space === "Register" ? 36 : 33,
          leb(dst.offset),
        );
      }
    }
    emit(c(block.next), 11);
    return sized(out);
  }
  const list = [...blocks.values()],
    n = list.length;
  const code = new Uint8Array([
    0,
    97,
    115,
    109,
    1,
    0,
    0,
    0,
    ...section(1, [1, 96, 0, 1, 127]),
    ...section(3, [...leb(n), ...Array(n).fill(0)]),
    ...section(5, [1, 1, 1, 1]),
    ...section(6, [
      64,
      ...Array.from({ length: 64 }, (_, i) => [
        127,
        1,
        ...c(i === 34 ? 511 : 0),
        11,
      ]).flat(),
    ]),
    ...section(7, [
      ...leb(n + 1),
      ...str("ram"),
      2,
      0,
      ...list.flatMap((b, i) => [...str(hex(b.pc)), 0, ...leb(i)]),
    ]),
    ...section(10, [...leb(n), ...list.flatMap(lower)]),
  ]);
  const vm = new WebAssembly.Instance(new WebAssembly.Module(code)).exports;
  for (const block of list) block.run = vm[hex(block.pc)];
  return new Uint8Array(vm.ram.buffer);
}

function machine(prg, rows, labels) {
  const load = prg[0] | (prg[1] << 8);
  const blocks = graph(rows, prg, load);
  const ram = compile(blocks);
  ram.set(prg.subarray(2), load);
  let pc = labels.boot,
    trace = [];
  function tick(joy = 0) {
    ram[0xdc00] = 255 ^ (joy & 31);
    trace = [];
    do {
      if (trace.length >= 2400) throw Error("Frame did not yield at raster");
      // Skip the two busy waits at the vertical blank boundary.
      if (pc === labels.raster) ram[0xd011] |= 128;
      if (pc === labels.sync) ram[0xd011] &= 127;
      const b = blocks.get(pc);
      if (!b) throw Error("No block at " + hex(pc));
      trace.push(pc);
      b.visits++;
      pc = b.run();
    } while (pc !== labels.raster);
  }
  tick();
  return {
    ram,
    blocks,
    tick,
    get trace() {
      return trace;
    },
  };
}
