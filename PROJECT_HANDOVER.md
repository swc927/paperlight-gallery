# Paperlight handover

Private recovery branch `main`. This is an independent game. The Singapore tour is unchanged. No public deployment.

## Simulation checkpoint

Run `npm ci` then `npm test`. The core defines metres, Y up, +Z south, an octagonal boundary, planter collisions, third-person camera clearance and rotating social pairings in src/world.js. Dialogue lives in src/script.js. Its indices must match the names in world.js. The three unit tests cover wall and planter clearance, camera orbits, every pairing, choice and reaction.

Next, integrate Three.js meshes, interactive gallery, voice controls, original portraits and offline packaging. Full browser testing still required. Keep source artwork and fonts embedded during packaging. Only use the YouTube reference for visual study.
