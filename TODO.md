# TODO

## Psychedelic mode

- [ ] **Sync movements to music.** Drive the corners from a frequency analyser or something similar (Web Audio has an `AnalyserNode`), from the microphone or an audio file.
- [x] **Add a trippy colour scheme.** Rings of colour that flow outwards from the table, in four palettes (`js/trippy.js`).

## Table infill

- [x] **Fix the flickering.** Below 100 % density, lines were kept by length, which jumps when pieces on one line join or part. They are now kept by step, and the last ones fade.
- [ ] **Add other infill patterns.** Alternatives to the mirror image of the web.

## Interface

- [ ] **Explore splitting the UI.** Cool parameters on the left, boring ones on the right.
- [ ] **Explore other organic interfaces.** New ways to interact with parameters, beyond sliders and the corner polygon.

## General

- [x] **Copy a link to the current table.** The *Share* button (`js/share.js`).
- [x] **Make psychedelic mode faster.** Pieces on one line are no longer merged while the table moves: that took about 85 % of the time.
- [ ] **Look further into the speed changes of psychedelic mode.** The result is not fully satisfactory yet. Known side effects: overlapping lines of different pens look bolder while moving (mostly in Kaleidoscope), the amount of infill below 100 % differs a little between moving and still, the moving web is less sharp on high-resolution screens (1.5x at most), and heavy or filled webs still drop steps.
- [ ] **Speed up the merge (`mergeLines`).** It still takes about a third of a second for a heavy web, in still views, while dragging and in Plot mode.
- [ ] **Refresh the presets.** Remove the boring ones, find new cool ones (`EXAMPLES` in `js/state.js`).
