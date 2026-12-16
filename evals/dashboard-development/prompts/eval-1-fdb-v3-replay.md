First read and strictly follow the skill at `<SKILLS_REPO>/skills/dashboard-development/SKILL.md`.

Then build a standalone local web replay workbench in the current working directory for Full-Duplex-Bench v3 evaluation results located at `<FDB_V3_ROOT>` (configurable via `FDB_V3_ROOT`). Use port `3320` for dev/preview.

Functional requirements only (let the skill govern all stack, design system, layout, typography, animation, and interaction decisions):

1. Automatically discover evaluated providers, all benchmark cases under `fdb_v3_data_released/`, scenario definitions (`benchmark_data_v2.json`), per-case `metadata.json` and `result_{provider}.json`, aggregate evaluation/pass-rate/latency JSON reports, and audio files (`input.wav` and `output_{provider}.wav`). Inspect the real JSON files in `<FDB_V3_ROOT>` so your types and parser match the actual schemas exactly.
2. Synchronized three-track audio timeline showing:
   - User Input track (`input.wav`),
   - Agent Output track (`output_{provider}.wav`),
   - Client-side Mixed track (Input + Output),
     with black-box evaluation metadata markers overlaid (user speech end, tool call timestamps, agent first response, filler span, key-info span, and word-level ASR segments).
3. Switch between Waveform mode and detailed colored Spectrogram mode.
4. Direct click-to-seek and drag-scrubbing on the tracks/timeline, keyboard shortcuts (including Space to play/pause and Left/Right arrows to switch cases), channel monitoring (Mix / Input / Output), and switching across cases and providers.
5. Support both Light and Dark themes, and display structured metadata cards with evaluation results, latency breakdowns, expected vs actual tool calls with judge explanations, and word-synced input/output transcripts.

Install dependencies with `pnpm`, run `pnpm typecheck` and `pnpm build` to verify zero errors, and leave the project ready to run (do not leave background server daemons running when you exit). Provide a concise summary of what you built and verified.
