# Starwake: C64 intent re-rendering

Draft continuation of the browser experiment. The previous transient workspace is unavailable; this commit recovers the physical violin bridge from the conversation, not the complete game. Build and API compatibility are not yet verified.

Architecture: PRG → existing C64 SLEIGH/R2IL lift → address-keyed graph execution → 64 KiB guest RAM → VIC/SID observations → a2ui-rs intent rendering and ndarray bowed synthesis. Do not add a second decoder. Keep original game state authoritative; visual and musical reinterpretation must not alter guest timing or rules.

The violin bridge converts PAL SID frequency words to pitch and uses the existing physical bowed player, with a 16-note phrase at 125 BPM. It is an initial fixed-grid witness, not a general SID transcriber. Next: recover original Starwake assembly and fixture, integrate gate/timing extraction, preserve pitch bends and voice identity, expose bounded WASM worker audio, and connect VIC observations to local SDXS inference through a2ui-rs. Test original versus re-rendered execution traces and audio continuity. No full model allocation in WASM; use bounded upload windows and resident GPU weights.

Build experiment independently: cargo test --manifest-path examples/starwake/Cargo.toml; cargo build --manifest-path examples/starwake/Cargo.toml --release --target wasm32-unknown-unknown.
