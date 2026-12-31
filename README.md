# AFTERIMAGE

An original neon grid puzzle about outsmarting a smug god and your own past. Created with ChatGPT. The project uses plain HTML, CSS, and vanilla JavaScript with no dependencies and no external requests. Two open-source fonts are bundled in `fonts/` (SIL Open Font License, licence files alongside).

## Play locally

Open `index.html`, or serve the project root with `python -m http.server 8000` and visit `http://localhost:8000/`. Open `tests.html` for the browser logic checks. For a command-line run of the same checks, use `node tests/run.cjs`, and `node tests/hints.cjs` to verify the hint routes. Optional browser checks for saving, level select, hints, bests, swipe, music and sharing: `node tests/features.cjs` (needs Playwright with Chromium; the game itself has no dependencies).

## Controls

- Arrow keys or WASD: move
- Space: wait
- L: loop (also an on-screen button)
- Z or Ctrl+Z: undo
- Keyboard-only play: arrows/WASD, Space, L, Z, R, H and M. No mouse is needed.
- Touch devices: swipe the board or use on-screen controls
- R: restart the current level
- H or the Hint button: the next step of one solving route
- Swipe on the board (touch screens) to move
- Select AFTERIMAGE in the top bar for the title screen and level select

Progress and personal bests are saved in the browser's local storage.
- M: mute or unmute synthesized sound

## Layout

- `src/logic.js`: game rules (no DOM)
- `src/main.js`: rendering, input, dialogue and screen transitions
- `src/hints.js`: one solving route per level
- `src/fx.js`: ambient canvas and board effects
- `src/sound.js`: synthesised audio

## GitHub Pages

All project references are relative, so the game works from a GitHub Pages project subdirectory.
