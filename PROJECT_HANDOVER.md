# Paperlight handover

Version 1.3.0 on the private [feature/drawing-studio branch](https://github.com/swc927/paperlight-gallery/tree/feature/drawing-studio). The 1.2.0 build is preserved at 3b3b5d9 on feature/living-gallery. The portrait build is preserved at 72a6f9b on feature/portrait-light and 1.0.0 remains on main. The game is a standalone local HTML file. No public site, release or external service was deployed. The Singapore and PrismGallery repositories are unchanged.

## Recover

1. Clone this repository, run `git switch feature/drawing-studio` and use native Node.js 22 or newer. Run `npm ci`.
2. Run `npm test`, `npm run build`, `npm run smoke`, `npm run living`, `npm run replay` and `npm run collection`. The last four checks launch installed Chrome. An absolute executable path can be supplied in the CHROME environment variable. Use native arm64 Chrome on Apple Silicon.
3. Open `dist/Paperlight.html`. Rebuild after source changes. The standalone file, screenshots and dependency tree are derived locally and excluded from Git.

## Architecture

| Source | Responsibility |
| --- | --- |
| src/world.js | Metres with Y up and Z south. Eight wall planes, circular planters, clipped camera boom and a rotating cast schedule |
| src/plan.js and src/promenade.js | Six connected 16 m bays, geometry, reflections, local obstacles, frame positions and camera clipping. The second scene loads on the first map selection |
| src/catalog.js and src/exhibition.js | 48 captions and images, gallery directory, inspection and separate collection progress |
| src/drawing.js and src/drawing.css | Drawing transport, step selection, independent hand toggle, reduced-motion behaviour and the responsive lesson panel |
| src/drawing-guides.js | Manually placed landmarks and initial drawing tips in the same order as the source works |
| src/drawing-paths.js | Construction, gradient contour tracing, eye landmarks, local hatching paths and travel distances |
| src/drawing-paper.js and src/drawing-hand.js | Seeded paper, graphite, pigment, incremental path rendering, lifted transfers and a separate illustrated hand |
| src/motion.js | Spring responses to pace and turn rate for hair, sleeves and hems, grounded stepping, listener gestures and expression blending |
| src/gallery.js and src/decor.js | One detailed room with an arched waterfront view, planter geometry, a flock of origami cranes, reflected floor, wall lighting, six colour portraits and ten graphite placements of six distinct studies |
| src/actors.js | Six original articulated, shader-driven 3D meshes, face textures and outlines. Use a proxy for pointer picking because the CPU geometry is in local bone coordinates |
| src/eyes.js and src/hair.js | Shared face profile, curved eye patches, animated lids, iris colour and reflections, swept hair sections and the spring variation |
| src/portrait.js | Close-up camera for solo photos, cubemap capture and a defocused second pass for portraits and conversations |
| src/light.js | Orthographic light camera, per-frame depth map of the active rig and filtered shadow lookup for the fringe, face, neck and clothing |
| src/main.js | Movement, touch, casting, camera, speech bubbles, dialogue panels, journal, portrait discovery and photo export |
| src/reveal.js | Temporary pigment shader and 3D star particles as an artist steps out of a frame |
| src/script.js and src/voice.js | Thirty ambient exchanges for fifteen duets, eighteen choice branches, thirty-six reactions, Web Audio playback and amplitude-driven mouth shapes |
| src/index.html and src/style.css | Responsive controls and overlay layout |
| art and build.mjs | Eight original lobby textures including the graphite atlas, 48 wing works, six MP3 tracks, esbuild bundling, embedded fonts, licences and data |

Keep the order Rin, Kai, Yuna, Haru, Sora and Rei consistent across code and artwork. The browser may store the six portrait indices under `paperlight-v1` and the wing collection under `paperlight-wings`. Rooms and cast positions are reset when the file reopens. Speech defaults to off. C starts a two-shot and enables playback on that gesture unless M or the speaker control was already used. Players can save individual or group PNGs. The spring variation stays in memory for the session. It swaps only Sora’s render rig and preserves the conversation and movement state.

## Drawing replay

All 64 frames link to 60 unique works. The six colour portraits use keys 0–5. The 3 × 2 study atlas uses 6–11 in reading order. The wing index plus 12 selects keys 12–59. The title, portrait reaction, discovery counters and emergence action stay in the original artwork view. Entering the drawing stops movement. Opening full-size art preserves the replay and resuming it restores the same playhead. The world stays still under the panel.

The input is a finished image. This is a reconstructed time-lapse with an original illustrated pencil hand. Six intervals start at 0, 4.5, 13, 21, 32 and 43 seconds. The exact original returns at 52 seconds. The source is analysed locally when selected. The early guide and contour marks are vector strokes. Local strokes apply the fine line, graphite, stain and finish materials sampled from the image. There is no original pen history or training service. The nominal pencil colour is sampled per patch. The side of the pencil covers a wider area than the visible tip during accelerated material passes.

When adding work, preserve source order, provide matching landmarks and tips, and check that the tip and the canvas share page coordinates at different aspect ratios. The stepper and slider use a single clock. The renderer caches completed strokes separately from the partly drawn stroke, and rebuilds that cache on backward seeks. Close and navigation discard stale rendering callbacks. No network access is needed.

## Dialogue indexing

`voice/timing.json` stores [start, duration] in seconds for each line in the associated mono 24 kHz MP3. The numeric track names are actor indices. Slots 0–119 are chat index × 4 plus turn. The speaker alternates between the two cast indices in each row. Each performer then has thirteen further slots beginning at 120 + 13 × actor index. These are the opening, three reply and ending pairs, and six portrait reactions. The addressed name is shown separately in the panel. There are 33 clips per track. Playback reads a 34 ms energy window to open the jaw. Rounded and wide shapes use the approximate position in the text. When muted the rig synthesizes movement. This is approximate speech animation. The cloth and hair use damped springs with mesh deformation. Intersections are possible.

## Verification

Unit checks cover collision and camera clearance, narrator combinations and branch data. The offline Chrome walkthrough checks all six keyboard and pointer character controls, walking into talking range, a complete conversation, both views, sketchbook progress, graphite image bounds, full-size inspection, portrait emergence and PNG download. It also drives an emulated 390 × 844 touch viewport and checks for network requests and browser errors.

Portrait checks use keyboard controls and pointer or touch gestures. They cycle through the cast, change the light and outfit, zoom, orbit and check the downloaded PNG.

Extra touch checks at 320 × 568 and 844 × 390 covered the speech bubbles, dialogue placement, costume, light switch and zoom. Visual review covered the eye reflections from the front and at an angle, the entry view, opposite wall, both portrait formats, the window at close range, dialogue framing, the emergence effect and both group-photo layouts. The expansion passed offline desktop and emulated touch checks for all six halls, all six cast switches, walking through an arch, portraits, dialogue, non-silent Web Audio clip starts and changes of speaker, replay, sound toggling and return to lobby. Extra layout checks covered 320 × 568 and 844 × 390. Voice spot checks included each performer. No physical phone test was performed.

The scene number opens the conversation selector. The direct chat speaker and the scene speaker share the setting. Turning sound back on in a conversation restarts that line. Desktop and emulated touch runs verified the speaker icon and playback events as well as the pair selector.

The collection test decodes all six audio tracks from the built HTML in Chrome. It checks all 198 cue regions for energy, order, overlap and bounds. It also opens all 48 wing works, checks each title and caption, zooms in all six halls, wraps in both directions and verifies collection storage after reload. This test cannot detect a mispronunciation. The local walkthrough captures three conversations with all six voices, a run between the first two halls and a visit to Neon Circuit.

The version 1.3 collection check exercised all six colour portraits, all six graphite crops and all 48 wing works. It sampled each stage, checked that intermediate sketches differ and compared each final sheet to its own source at replay resolution. These checks use work identifiers and the in-game artwork controls. They do not simulate clicking every separate wall placement. The replay test used offline Chrome on desktop and with a 390 × 844 emulated touch display. It checked hand visibility, identical ink after seek and zoom, step stops, 4× speed, blank-paper restoration, reduced motion and returning to the gallery.

The shading, pigment and finish runs taper their bend at shared boundaries. A separate Chrome mask check rendered all three passes across the 60 plans at their working dimensions and found no uncovered pixels at the 50% opacity threshold. The recorded Ritsu example opens through Street Spirits, plays at normal speed and ends on the enlarged artwork.

## Constraints and next steps

The gallery and its sunset skyline are fictional. See [the study notes](REFERENCES.md) and [art register](ART.md). The game has authored conversations, six synthesized English voices with some changes of timbre between takes and approximate lip sync. WebGL 2 is required. File storage can be unavailable in private browsing. The renderer trades detail for speed in reflections and soft shadows. A real phone performance check would be useful before expanding the cast or adding more rooms.

The eye and metal highlights sample a 256 px per face cubemap of the gallery without the cast. Reuse it between cuts unless the new subject is more than about 25 cm away. The shader also uses stylised catchlights and a stylised iris. A 768 px depth map follows the current close-up. The room floor uses a lower-resolution planar pass, with separate static and animated silhouettes for the window light. The close-up background uses reduced resolution and a spiral blur.

Continue the drawing lessons on feature/drawing-studio. For separate work, start from the stable version on main. Re-run the tests and inspect the resulting first-person and third-person views before merging. Keep the recovery repository private.
