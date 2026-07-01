# PixelJigsaw Pro

**Real-Time Local Image Jigsaw Puzzle Creator**  
**Tagline:** Turn any image into a 2000-piece local puzzle challenge.

PixelJigsaw Pro is a fully local browser-based image-to-jigsaw puzzle game. You can upload your own image, or start instantly with one of the built-in example world scenes. The app generates real jigsaw-style pieces using the Canvas API and lets you drag, rotate, snap, zoom, pan, save, and solve the puzzle entirely on your own device.

## Highlights

- Fully local and offline-friendly after setup
- No paid APIs, no API keys, no backend, no login
- Built with HTML, CSS, and JavaScript using the Canvas API
- Real jigsaw geometry with tabs, blanks, and matching connectors
- Piece counts from **10 to 2000**
- Difficulty system: Easy, Normal, Hard, Expert, Insane
- Rotation, ghost image, hint, reveal, edge sorting, shuffle, save/load
- Curated built-in example levels:
  - Aurora Fjord
  - Santorini Sunset
  - Kyoto Garden
  - Alpine Lake
  - Desert Caravan
  - Neon Tokyo
  - Venice Canal
  - Tropical Coast
- Premium dark glassmorphism UI with custom local logo branding
- Animated intro sequence and animated puzzle-building overlay
- Local Web Audio sound effects with Sound On/Off control
- Level cards with animated thumbnails and difficulty tags

## Project Structure

```text
pixeljigsaw-pro/
├── index.html
├── package.json
├── README.md
├── assets/
│   ├── logo.svg
│   └── examples/
│       ├── 01-aurora-fjord.svg
│       ├── 02-santorini-sunset.svg
│       ├── 03-kyoto-garden.svg
│       ├── 04-alpine-lake.svg
│       ├── 05-desert-caravan.svg
│       ├── 06-neon-tokyo.svg
│       ├── 07-venice-canal.svg
│       └── 08-tropical-coast.svg
├── src/
│   ├── gameState.js
│   ├── inputManager.js
│   ├── main.js
│   ├── puzzleGenerator.js
│   ├── renderer.js
│   ├── storage.js
│   ├── soundManager.js
│   ├── ui.js
│   └── utils.js
└── styles/
    └── style.css
```

## How to Run Locally

### Option A: Simple static server with Node

```bash
npx serve .
```

Then open the local URL shown in the terminal, usually:

```text
http://localhost:3000
```

### Option B: Python server

```bash
python -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

## How to Use

1. Open the app.
2. Upload your own image or click one of the built-in sample worlds.
3. Continue to the setup screen.
4. Choose piece count and difficulty.
5. Optionally enable rotation, ghost preview, and timer.
6. Click **Create Puzzle**.
7. Solve using drag, snap, rotate, zoom, and hints.
8. Save locally if you want to continue later.

## Controls

### Desktop

- **Left mouse drag** → move piece/group
- **Mouse wheel** → zoom
- **Right click** or **R** → rotate selected group by 90°
- **Space** → toggle ghost image
- **H** → hint
- **F** → fullscreen
- **Esc** → pause

### Mobile / Touch

- **Touch drag** → move piece/group
- **Pinch** → zoom
- **Two-finger move** → pan
- **Double tap** → rotate piece/group

## Difficulty Notes

- **Easy**: large snap radius, rotation off by default, helpers enabled
- **Normal**: balanced defaults, medium snap radius
- **Hard**: tighter snap, rotation allowed, lighter guidance
- **Expert**: rotation on, small snap radius, reduced helpers
- **Insane**: minimal help, tiny snap window, optimized for high-piece challenge

## Performance Notes

- Higher piece counts are more demanding, especially above 500 pieces.
- The app uses Canvas rendering rather than thousands of DOM nodes.
- Uploaded images are compressed locally for better performance.
- Saving very large puzzles may fail in `localStorage` if the saved image is too large.

## Error Handling

The UI includes polished messaging for:

- unsupported image formats
- no image selected
- very large image warnings
- failed puzzle creation
- save/load failures
- missing local save data

## GitHub Upload

1. Extract the ZIP.
2. Open the folder in VS Code.
3. Initialize Git if needed:

```bash
git init
```

4. Commit the project:

```bash
git add .
git commit -m "Initial PixelJigsaw Pro release"
```

5. Push to your GitHub repository.

## Future Improvements

- group tray / piece trays
- optional music / sound effects
- image crop UI with draggable framing
- multiplayer local pass-and-play mode
- more sample level packs
- stronger save system using IndexedDB


## Professional UI Additions

This version includes a more polished showcase layer:

- animated branded intro screen
- animated loading/building overlay while puzzle pieces are generated
- thumbnail hover shimmer and image zoom effects
- difficulty tags on sample levels
- local Web Audio sound effects for clicks, snaps, shuffle, reveal, save, load, and completion
- sound toggle saved in browser localStorage

All animations, sounds, logos, and sample images are local/procedural assets. No external media or paid service is required.
