# Paperlight · Marina Bay Gallery

Six artist friends have hung their portraits in a sunlit gallery overlooking an imagined Marina Bay. Walk in as Rin, overhear a conversation and take a closer look at a drawing. What an artist sees in it depends on who you play.

## Play

Open **Paperlight.html** in a WebGL 2 browser. The file contains the game, art and fonts. No server, login or downloads are required to play. A browser may store a list of the portraits you visited on this device.

| Action | Desktop | Touch |
| --- | --- | --- |
| Walk | W A S D, arrows, or click the floor. Hold Shift to run | Drag the left stick or tap the floor |
| Look around | Drag to orbit, scroll to zoom, Q and R to rotate | Drag the scene |
| Switch artist | 1–6 or select a face | Tap a face |
| Talk or inspect | Click a person, speech bubble or drawing. E interacts nearby | Tap the subject or nearby prompt |
| Switch camera | V | Camera |
| Studio portrait | P, then 1–6, drag and scroll. L changes lighting, R recentres | Portrait icon, then arrows, drag and Zoom |
| Open sketchbook | B | Book |
| Toggle local voices | M | Speaker |
| Help and reset | H for help, Home to return to the entrance | Question mark, then Return to entrance |
| Close a panel | Esc | Close |
| Fullscreen | F | Browser dependent |

Choose **Pencil study** to see the graphite portrait. Select **Bring … to life** to take control of the artist as they step into the room. Find all six portraits and open **Sketchbook → Group photo** to download a PNG of the cast.

## Portrait camera

For the blue-eyed, peach-blonde look, press **P → 5 → Spring look**.

Open **Portrait**, choose an artist and drag to turn the camera around them. Select **Backlight** or **Face window** to turn the artist and camera together. Move **Zoom** to see the reflected windows and paintings in their eyes. **Save** gives you the picture without controls. With Sora selected, **Spring look** changes her hair, ribbon and outfit until you select **Original look** or reload the game. Your position in the gallery stays the same.

## Rebuild and test

Use Node.js 22 or newer with npm. Run these commands from the project directory.

```sh
npm ci
npm test
npm run build
npm run smoke
```

The build writes `dist/Paperlight.html`. The browser test expects Google Chrome and accepts a `CHROME` executable path override. On an Apple Silicon Mac use native Node and Chrome. A translated x64 launcher can make the first WebGL run much slower. Test screenshots and the saved group portrait stay in the ignored `test-results` directory.

The dialogue is scripted. Speech is optional, starts off and uses local English system voices exposed by the browser. Text bubbles work without speech. This is a single-player game. The bay illustration and gallery are fictional. No external AI service runs during play.

[Illustration prompts](ART.md) · [Reference and technique notes](REFERENCES.md) · [Project handover](PROJECT_HANDOVER.md)
