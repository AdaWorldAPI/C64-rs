# Starwake 64

Fly through three skies, collect twelve gold prisms and dodge the red mines. The original PAL game, sprite designs and 16-bar score live here. The browser builds its execution graph locally and runs it without a server.

## Play

Build once on a machine with Rust stable, a C++ toolchain for SLEIGH, Python 3 and Node.js 20 or newer. From this directory, in a Python virtual environment, run

```sh
python -m pip install py65==1.2.0
rustup target add wasm32-unknown-unknown
python build.py
```

Open `out/Starwake-64.html` in a recent browser with WebAssembly, Web Audio and blob workers. The file contains the game, lift cache and instrument. It makes no network requests. Build output is ignored by Git.

- **Launch** starts the flight. Steer with arrows, WASD or a drag. Space activates a one-second shield with a three-second recharge. P pauses.
- **Afterglow / C64 bitmap** changes the rendering of the same sprite positions. **Game .prg** exports a BASIC SYS 2061 program for joystick port 2. Real hardware compatibility remains unverified.
- **Violin + chip** plays the chip score while the instrument prepares its phrases. It substitutes a solo violin for the lead as each phrase becomes available. **Chip trio** uses a simple oscillator approximation throughout.
- **Step frame** advances one guest tick. **Next block** browses successive basic blocks in the last executed frame without advancing time. The listing comes from the same lift as the executable blocks.

## Where the bytes go

1. `assemble.py` uses py65 to assemble `flight.asm`, separates the code prefix from graphics and note tables, and emits the PRG template. The browser bakes the first landscape into its two-colour bitmap cells, with screen data at $1800 and sprite patterns at $3F40.
2. At build time, the existing c64-core loader and c64-lift SLEIGH disassembler produce the listing and actual R2IL operations. The example uses a known contiguous code range. It cannot disassemble arbitrary PRGs in the browser.
3. At load time, `graph.js` validates the lifted bytes, splits R2IL at control transfers and compiles each block into a WebAssembly function returning its successor PC. Registers are globals. The guest has one fixed 64 KiB memory page. The graph, display, worker and audio buffers use additional host memory.
4. The host supplies port 2 input and advances through the two vertical blank waits at 50 ticks per second. It samples video state and SID gates. No cycle-accurate raster, IRQ, ROM, decimal arithmetic or SID filter emulation is claimed. Only the R2IL operations and widths needed by this fixture are supported. The SLEIGH call convention stores the continuation address directly, so hardware stack bytes are outside the parity claim.
5. The two renderers consume the same guest state. The enhanced landscape uses the game speed as its zone and adds glow, exhaust and shield feedback. This is a procedural demonstration. A2UI integration and neural image generation remain future work.
6. A second isolated run captures 128 lead frequency words on rising gates. The 12-tick grid belongs to this score. The worker calls the pinned ndarray bowed instrument at 48 kHz, with 16 notes per stereo take. The physical model runs independently of the frame loop. Pitch slides, arbitrary SID tunes and a full orchestra are outside this fixture.

## Verification

The build runs the loss, restart and win checks in Node and replays the winning inputs in py65. The comparison covers selected game state, coordinates, VIC positions and SID registers at every winning frame. The independent physical instrument test and optional browser check run with

```sh
cargo test --release
cargo clippy --all-targets -- -D warnings
python -m pip install playwright
python -m playwright install chromium
python browser_test.py
```

Set `CHROMIUM` to an existing browser executable to skip the install. The browser check compares guest RAM across a skin switch, checks stepping and PRG download, and verifies both channels of all eight rendered phrases. The root workspace keeps its existing checks. Cargo needs the r2sleigh workspace's matching libsla pair and compiler patches at the consuming workspace root.
