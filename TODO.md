# TODO

## Psychedelic mode

- [ ] **Sync movements to music.** Drive the corners from a frequency analyser or something similar (Web Audio has an `AnalyserNode`), from the microphone or an audio file.
- [ ] **Add a trippy colour scheme.** Colours for psychedelic mode.

## Table infill

- [ ] **Fix the flickering.** The infill flickers while the table moves. To check first: *Density inside* picks the lines to keep again for every frame, so lines near the cut-off may come and go.
- [ ] **Add other infill patterns.** Alternatives to the mirror image of the web.

## Interface

- [ ] **Explore splitting the UI.** Cool parameters on the left, boring ones on the right.
- [ ] **Explore other organic interfaces.** New ways to interact with parameters, beyond sliders and the corner polygon.

## General

- [ ] **Optimise performance.** Heavy webs drop steps in psychedelic mode to keep moving, and Kaleidoscope computes the web twice.
- [ ] **Refresh the presets.** Remove the boring ones, find new cool ones (`EXAMPLES` in `js/state.js`).
