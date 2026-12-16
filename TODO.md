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
- [ ] **Optimise performance.** Heavy webs drop steps in psychedelic mode to keep moving, and Kaleidoscope computes the web twice.
- [ ] **Refresh the presets.** Remove the boring ones, find new cool ones (`EXAMPLES` in `js/state.js`).
