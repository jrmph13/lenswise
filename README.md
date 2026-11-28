# Lenswise

Depth of field & exposure simulator.

Lenswise shows how a lens, sensor, aperture and distance shape depth of field, background blur and exposure — with a live side view, a simulated camera monitor and the numbers behind them.

**Live:** https://jhamesmartin.vercel.app/

Built with React, TypeScript, Vite and Chakra UI.

## Development period

July 5–December 6, 2026.

## Features

- Live side view with a draggable subject (mouse, touch and pen) and 16 subjects: people, animals, objects, vehicles
- Simulated viewfinder with 17 scenes, adjustable background distance and bokeh shape (round or 5–9 blades, cat's-eye)
- Near / far / total DoF, hyperfocal, front–behind split of the sharp zone
- Optics panel: CoC, crop, full-frame equivalent, angle of view, frame coverage, magnification, entrance pupil, background blur, diffraction, hand-held limit and more
- DoF-by-aperture table (tap a row to set that f-stop)
- **Compare** two setups (e.g. full frame 85mm f/1.4 vs APS-C 56mm f/1.2), with optional matched framing
- **My setups**: save and reload your own kits in the browser
- **Focus stacking** calculator: number of shots and focus positions
- **Astro & long exposure**: NPF and 500 rules, star-trail length, ND needed for silky water
- Camera & lens database: Sony, Canon, Nikon, Fujifilm, Panasonic, OM System, Leica, Hasselblad, Ricoh, iPhone, GoPro, DJI, Insta360
- Exposure, white balance, ND/CPL/UV filters, log profiles, photo and video modes
- Share link with your exact settings, 13 languages (including Tagalog), light/dark mode and page backdrops
- Installable PWA that works offline; responsive from flip phones to wide monitors, portrait and landscape

## Getting Started

These instructions will get you a copy of the project up and running on your local machine for development and testing purposes.

### Prerequisites

- [Node.js](https://nodejs.org/) 18 or newer
- npm (bundled with Node). Yarn or pnpm work equally well.

### Install & run

```bash
npm install
npm run dev
```

Vite prints a local URL (default `http://localhost:5173`). Open it in a browser; edits hot-reload automatically.

### Build for production

```bash
npm run build
```

The optimized output is written to `dist/`. Preview the production build with:

```bash
npm run preview
```

### Scripts

| Command           | What it does                                |
| ----------------- | ------------------------------------------- |
| `npm run dev`     | Start the Vite dev server with hot reload   |
| `npm run build`   | Type-check (`tsc`) and build to `dist/`     |
| `npm run preview` | Serve the production build locally          |
| `npm run lint`    | Run ESLint over the `ts`/`tsx` sources      |
| `npm test`        | Run the unit tests (`tsx --test`)           |

## How the values are calculated

All optics are computed in `src/Lenswise.tsx` from four inputs — **focal length** (`f`, mm), **aperture** (`N`, the f-number), **subject distance** (`s`), and the selected **sensor** — plus a **circle of confusion** derived from that sensor. Distances are tracked internally in millimeters and converted to feet/inches or centimeters for display (`src/lib/units.ts`).

### Circle of Confusion (CoC)

The circle of confusion is the largest blur spot that still looks "in focus" to the viewer at normal viewing size. It scales with the sensor: a larger sensor tolerates a larger blur circle because the image is enlarged less to reach final viewing size.

Each preset sensor ships with a fixed CoC (in mm), e.g. 0.029 mm for 35mm full frame and 0.019 mm for APS-C. For a **Custom** sensor the CoC is estimated from the sensor diagonal:

```
CoC = √(width² + height²) / 1500
```

This is the common "diagonal ÷ 1500" rule of thumb (the full-frame diagonal of ~43.3 mm gives ~0.029 mm, matching the full-frame preset).

### Crop factor and 35mm-equivalent focal length

The crop factor compares a sensor's diagonal to the 35mm full-frame diagonal (≈ 43.27 mm). For a custom sensor:

```
cropFactor = 43.27 / √(width² + height²)
```

Preset sensors carry their own crop factor. The 35mm-equivalent focal length (shown for non-full-frame sensors) is simply:

```
equivalentFocalLength = focalLength × cropFactor
```

### Hyperfocal distance

The hyperfocal distance `H` is the focus distance at which everything from half that distance out to infinity is acceptably sharp. It is computed as:

```
H = f + f² / (N × CoC)
```

where `f` is focal length, `N` is the f-number (aperture), and `CoC` is the circle of confusion — all in millimeters.

### Depth of field (near and far limits)

Given the hyperfocal distance `H`, the subject distance `s`, and focal length `f`, the near and far sharp limits are:

```
near = (H × s) / (H + (s − f))
far  = (H × s) / (H − (s − f))
```

- **Total DoF** = `far − near`.
- When the far limit exceeds the scene range (or goes non-positive because the denominator crosses zero), it is treated as **infinity (∞)** — this happens once the subject is at or beyond the hyperfocal distance.
- Values are clamped to the diagram's range so the visualization stays sane.

The **Set Hyperfocal** button focuses the subject exactly at `H`, the setting that maximizes depth of field for the current lens and aperture.

### Vertical field of view

The vertical angle of view comes from the sensor height and focal length:

```
FoV = 2 × atan( sensorHeight / (2 × f) )   // converted to degrees
```

This drives how wide the cone is drawn in the scene diagram.

### Diffraction limit

Stopping the aperture down (large f-number) eventually softens the image because the Airy diffraction disk grows larger than the circle of confusion. The Airy disk diameter is approximated as `0.001342 × N` mm, so the aperture at which diffraction begins to matter is:

```
diffractionLimitFStop = CoC / 0.001342
```

Above this f-number a warning badge is shown. Because the threshold scales with CoC, smaller sensors hit diffraction at wider apertures than larger ones.

### Units

Internally everything is inches/millimeters; `src/lib/units.ts` formats the output:

- **Imperial** → feet and inches (`12 in = 1 ft`)
- **Metric** → centimeters (`1 in = 2.54 cm`)

> These formulas use the standard thin-lens depth-of-field model. They are excellent for understanding and comparing setups, but real lenses (breathing, pupil magnification, etc.) can differ slightly from the idealized math.

## Project structure

```
src/
  main.tsx                    # Entry point
  Lenswise.tsx                # Inputs, state, layout and all DoF/CoC/hyperfocal math
  theme.ts                    # Chakra theme: colours, fonts, component styles
  components/
    SideView.tsx              # Side-on diagram (subject, focus cone, sharp zone)
    Viewfinder.tsx            # Simulated camera monitor (blur, bokeh, exposure, colour)
    CompareCard.tsx           # Setup A vs B comparison
    Tools.tsx                 # Saved setups, focus stacking, astro & long exposure
    ui.tsx                    # Shared panels, titles and readouts
  data/
    sensors.ts                # Sensor formats (CoC, height, crop factor)
    cameras.ts                # Camera bodies, lens mounts, lenses, log profiles
    subjects.tsx              # Subject silhouettes (people, animals, objects, vehicles)
  lib/
    optics.ts                 # DoF, blur discs, framing, stacking, NPF/500 rule
    exposure.ts               # Scenes, exposure maths, white balance, ND filters
    units.ts                  # Imperial/metric formatting
    nativeSelect.ts           # Theme-aware styling for native selects
  i18n/translations.ts        # UI text in 13 languages
  i18n/extra.ts               # Text for the newer panels (English + Tagalog, others fall back)
public/
  manifest.webmanifest, sw.js # Installable PWA + offline cache
  icon*.png, icon.svg         # App icons
  styles/global.css           # Fonts, backdrops, responsive and orientation rules
  assets/                     # Lens illustrations
```

## Author

Lenswise by Jhames Martin — [jhamesmartin.vercel.app](https://jhamesmartin.vercel.app/) · [GitHub @jrmph13](https://github.com/jrmph13) · [Instagram @its.jhamesmartin](https://www.instagram.com/its.jhamesmartin/)

Based on [depth-of-field](https://github.com/jherr/depth-of-field) by Jack Herrington (MIT).

## Contributing

Issues and pull requests are welcome at [github.com/jherr/depth-of-field](https://github.com/jherr/depth-of-field). Please run `npm run lint` and `npm test` before opening a PR.

## License

[MIT](./LICENSE.txt) © Jack Herrington
