# TODO

## Psychedelic mode

- [ ] **Sync movements to music.** Drive the corners from a frequency analyser or something similar (Web Audio has an `AnalyserNode`), from the microphone or an audio file.
- [ ] **Add a trippy colour scheme.** Colours for psychedelic mode.

## Table infill

- [x] **Fix the flickering.** Below 100 % density, lines were kept by length, which jumps when pieces on one line join or part. They are now kept by step, and the last ones fade.
- [ ] **Add other infill patterns.** Alternatives to the mirror image of the web.

## Interface

- [ ] **Explore splitting the UI.** Cool parameters on the left, boring ones on the right.
- [ ] **Explore other organic interfaces.** New ways to interact with parameters, beyond sliders and the corner polygon.

## General

- [ ] **Copy a link to the current table.** One button copies a URL that holds every parameter, so a drawing can be stored, shared and opened again exactly as it was.
- [ ] **Optimise performance.** Heavy webs drop steps in psychedelic mode to keep moving, and Kaleidoscope computes the web twice.
- [ ] **Refresh the presets.** Remove the boring ones, find new cool ones (`EXAMPLES` in `js/state.js`).
