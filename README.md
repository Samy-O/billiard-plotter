# Billiard Plotter

A browser tool for exploring the fractal webs (singularities) of outer billiards, and turning them into pen plotter drawings. It is the 2D sibling of [Attractor Plotter-Gazer](https://github.com/Samy-O/attractor-plotter-gazer).

**Try it: https://samy-o.github.io/billiard-plotter/**

- **View mode:** pan and zoom into the web, drag the corners of the table or set their distances with a shape or sliders, follow the orbit of a point, or turn on the psychedelic mode, where the corners move slowly, in one of four patterns, and the web and the controls follow in flowing colours.
- **Plot mode:** frames the same view on an A5, A4 or A3 page and exports it as an SVG in millimetres, one layer per pen, with an optional single-stroke label and a time estimate.

*Share* copies a link that opens the same drawing, with all its settings.

The table itself is empty by nature. *Fill the table* mirrors the web into it, so the lines go on inside and converge on its centre; *Density inside* thins them out.

It covers flat, hyperbolic (Poincaré and Klein disk) and spherical (stereographic, globe) geometry, and the area and length maps (length in flat geometry only).

Heavily inspired by [Billiards](https://lael.dev/billiards), the work of Lael Edwards-Costa. The code here was written separately.

![View mode: the web of a hyperbolic pentagon in the Poincaré disk, pale orange curves on a dark background, with the controls on the left.](docs/images/view.png)

## Run it

Plain HTML, CSS and JavaScript modules, with no dependencies and no build step. It must be served, not opened as a file:

```sh
python3 scripts/serve.py 8001     # then open http://localhost:8001
```

## Code layout

| File | Description |
|---|---|
| `js/geometry.js` | the three geometries in one formula, table outlines, tilings, projections |
| `js/engine.js` | the two maps, orbits, the web, and merging its pieces into long lines |
| `js/drift.js` | psychedelic mode: the patterns the corners move in |
| `js/fill.js` | the mirror image of the web inside the table |
| `js/corners.js`, `js/corner-pad.js` | the distance of each corner from the origin: limits, the displacement methods, and the polygon control |
| `js/trippy.js` | psychedelic mode: the palettes and the rings of colour |
| `js/share.js` | the link of the *Share* button: writing all settings to an address, and reading them back |
| `js/plot.js` | projection to polylines, clipping, skipping lines under ink, stroke order |
| `js/worker.js` | runs the web and the stroke order in a Web Worker |
| `js/state.js` | settings, the examples, which sections each mode shows |
| `js/main.js` | app wiring: controls, both canvases, export, theme |
| `js/label.js`, `js/font.js`, `js/svg.js`, `js/controls.js`, `js/color-picker.js`, `js/color.js`, `js/about.js`, `js/markdown.js` | label, fonts, SVG and interface parts, mostly shared with Attractor Plotter |
| `description.md` | the text of the About overlay |

To add an example, add an entry to `EXAMPLES` in `js/state.js`.

## How the plot is kept light

Pieces of the web that lie on the same line are merged, so nothing is drawn twice and strokes are as long as possible. Lines that would only cover existing ink at the chosen pen width are skipped, strokes below a minimum length are left out, and the rest are ordered to shorten pen-up travel. These are all visible settings under *Pen and output*.

## Tests

`npm test` (Node.js, nothing to install) checks the syntax and runs the unit tests. The web is compared with brute force: every line drawn must separate points whose orbits differ, and every place where orbits part must have a line.

## License

[MIT](LICENSE)
