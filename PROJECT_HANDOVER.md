# Paperlight handover

Version 1.1.0 on the private [feature/portrait-light branch](https://github.com/swc927/paperlight-gallery/tree/feature/portrait-light). The original 1.0.0 recovery point remains on main. The game is a standalone local HTML file. No public site, release or external service was deployed. The Singapore and PrismGallery repositories are unchanged.

## Recover

1. Clone this repository, run `git switch feature/portrait-light` and use native Node.js 22 or newer. Run `npm ci`.
2. Run `npm test`, `npm run build` and `npm run smoke`. The last check launches installed Chrome. An absolute executable path can be supplied in the CHROME environment variable. Use native arm64 Chrome on Apple Silicon.
3. Open `dist/Paperlight.html`. Rebuild after source changes. The standalone file, screenshots and dependency tree are derived locally and excluded from Git.

## Architecture

| Source | Responsibility |
| --- | --- |
| src/world.js | Metres with Y up and Z south. Eight wall planes, circular planters, clipped camera boom and a rotating cast schedule |
| src/gallery.js and src/decor.js | One detailed room with an arched waterfront view, planter geometry, a flock of origami cranes, reflected floor, wall lighting, six colour portraits and ten graphite placements of six distinct studies |
| src/actors.js | Six original articulated, shader-driven 3D meshes, face textures and outlines. Use a proxy for pointer picking because the CPU geometry is in local bone coordinates |
| src/eyes.js and src/hair.js | Shared face profile, curved eye patches, animated lids, iris colour and reflections, swept hair sections and the spring variation |
| src/portrait.js | Close-up camera for solo photos, cubemap capture and a defocused second pass for portraits and conversations |
| src/light.js | Orthographic light camera, per-frame depth map of the active rig and filtered shadow lookup for the fringe, face, neck and clothing |
| src/main.js | Movement, touch, casting, camera, speech bubbles, dialogue panels, journal, portrait discovery and photo export |
| src/reveal.js | Temporary pigment shader and 3D star particles as an artist steps out of a frame |
| src/script.js and src/voice.js | Thirty ambient exchanges for fifteen duets, eighteen choice branches, thirty-six reactions, optional local speech synthesis |
| src/index.html and src/style.css | Responsive controls and overlay layout |
| art and build.mjs | Eight original WebP textures, the graphite atlas, esbuild bundling, embedded fonts, licences and data |

Keep the order Rin, Kai, Yuna, Haru, Sora and Rei consistent across code and artwork. The browser may store the six portrait indices under `paperlight-v1`. Rooms and cast positions are reset when the file reopens. Speech defaults to off. Players can save individual or group PNGs. The spring variation stays in memory for the session. It swaps only Sora’s render rig and preserves the conversation and movement state.

## Verification

Unit checks cover collision and camera clearance, narrator combinations and branch data. The offline Chrome walkthrough checks all six keyboard and pointer character controls, walking into talking range, a complete conversation, both views, sketchbook progress, graphite image bounds, full-size inspection, portrait emergence and PNG download. It also drives an emulated 390 × 844 touch viewport and checks for network requests and browser errors.

Portrait checks use keyboard controls and pointer or touch gestures. They cycle through the cast, change the light and outfit, zoom, orbit and check the downloaded PNG.

Extra touch checks at 320 × 568 and 844 × 390 covered the speech bubbles, dialogue placement, costume, light switch and zoom. Visual review covered the eye reflections from the front and at an angle, the entry view, opposite wall, both portrait formats, the window at close range, dialogue framing, the emergence effect and both group-photo layouts. Native Chrome reported local English voices available and entered the speaking state with its test audio muted. No listening assessment or physical phone test was performed.

## Constraints and next steps

The gallery and its sunset skyline are fictional. See [the study notes](REFERENCES.md) and [art register](ART.md). The game has authored conversations, browser-dependent voices and timed mouth shapes. WebGL 2 is required. File storage can be unavailable in private browsing. The renderer trades detail for speed in reflections and soft shadows. A real phone performance check and listening pass would be useful before expanding the cast or adding more rooms.

The eye and metal highlights sample a 256 px per face cubemap of the gallery without the cast. Reuse it between cuts unless the new subject is more than about 25 cm away. The shader also uses stylised catchlights and a stylised iris. A 768 px depth map follows the current close-up. The room floor uses a lower-resolution planar pass, with separate static and animated silhouettes for the window light. The close-up background uses reduced resolution and a spiral blur.

Continue portrait changes on feature/portrait-light. For separate work, start from the stable version on main. Re-run the tests and inspect the resulting first-person and third-person views before merging. Keep the recovery repository private.
