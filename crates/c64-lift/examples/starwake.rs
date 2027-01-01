//! Build the read-only disassembly and R2IL cache for the browser example.
//! The input is the contiguous code prefix of the fixture, excluding its data.
//! Only the vendored SLEIGH specification interprets instruction bytes.
use c64_core::Memory;
use std::io::{self, Write};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let path = std::env::args().nth(1).ok_or("expected code.prg")?;
    let mut memory = Memory::new();
    let (base, len) = memory.load_prg(&std::fs::read(path)?)?;
    let end = usize::from(base) + len;
    let mut pc = 2061_usize;
    if base != 0x0801 || end <= pc || &memory.as_slice()[0x0806..0x080a] != b"2061" {
        return Err("expected Starwake BASIC SYS stub".into());
    }
    let decoder = c64_lift::disassembler()?;
    let mut out = io::BufWriter::new(io::stdout().lock());
    while pc < end {
        let bytes = &memory.as_slice()[pc..];
        let (text, size) = decoder.disasm_native(bytes, pc as u64)?;
        if size == 0 || size > end - pc {
            return Err("truncated instruction".into());
        }
        let block = decoder.lift(bytes, pc as u64)?;
        serde_json::to_writer(&mut out, &(pc, &bytes[..size], text, block.ops))?;
        writeln!(out)?;
        pc += size;
    }
    out.flush()?;
    Ok(())
}
