# Paperlight handover

Version 1.20.0 on the public [feature/portrait-bears branch](https://github.com/swc927/paperlight-gallery/tree/feature/portrait-bears). The 1.14.0 release is 128bdad on feature/portrait-bears and 0a2dbc8 on gh-pages. The 1.13.0 release is 8a72089 on feature/portrait-bears and 8df5c81 on gh-pages. The previous visitor release is 6227366 on feature/portrait-bears and 5993e21 on gh-pages. The first portrait edition is 31dd834 on feature/portrait-bears and beb9310 on gh-pages. The previous vinyl edition is 04d708c on feature/gallery-vinyl and bbf67dd on gh-pages. The multiplayer release is 5d71e35 on feature/gallery-friends and 7b9f943 on gh-pages. Version 1.8.0 remains at 862cc30 on feature/gallery-piano. Version 1.7.0 remains at ed03274 on feature/gallery-visitors. Version 1.6.0 remains at 35cef60 on feature/celestial-theatre. Version 1.5.0 remains at bc1c782 on feature/bear-company. Version 1.4.0 remains at 40be86e on feature/collector-salon. Version 1.3.0 remains at 42cf68b on feature/drawing-studio. The 1.2.0 build is preserved at 3b3b5d9 on feature/living-gallery. The portrait build is preserved at 72a6f9b on feature/portrait-light and 1.0.0 remains on main. The public game runs on [phantabear.com](https://phantabear.com/) with a GitHub Pages mirror. The personal edition runs from a standalone local HTML file. The Singapore and PrismGallery repositories are unchanged.

## 1.20 Photo view and startup recovery

Previous release `e4f16ab` with player `105b1a1`. Hostinger serves the gallery and runs the scheduled public deployment, exhibit refresh and guest checks. The owner’s computer can be off for these. The local purchase archive job runs separately. Friends rooms still end when the creator’s tab closes. An earlier report of a stuck loading screen did not establish the cause.

1. Install `deploy/prints.js` and `deploy/prints.php` in the Hostinger public root beside the 1.19.1 service. Keep its existing guest libraries, protected configuration and private SQLite directory in place. The photo page checks the local release against the snapshot revision and shows only visible IDs, 12 per page. If that check fails, it keeps the independent lookup available. The GitHub Pages mirror links to this PHP page on Hostinger.
2. Lookup sends the number and selected public address to this origin only after a click. Hostinger rate limits checks in separate minute buckets and compares Ethereum ownerOf at latest and finalized before fetching the fixed OpenSea original. It streams the PNG without storing it. Neither account nor image is saved as a guest submission. An account match on a public image is advisory. It cannot prove control of a private key, enable a listing, or authorize payment. First-time artwork submissions for the game remain separate.
3. Build the public edition as below. The boot script starts the 4.5 second public holdings check during the download. The player validates the snapshot against the approved manifest and preserves its prior fallback. Each stage resets a 15 second timer. Retry is manual. The 3D payload is still embedded. Check the photo link first, then publish only the tested HTML on gh-pages and verify the scheduled copy on both Hostinger names.
4. Run `npm test`, `npm run guest` and `python3 -B test/check_collection.py`. For `npm run photos`, use a temporary directory containing only the two photo files, a public index.html and the matching public holdings response saved as exhibit-owned.json. Serve that directory via `php -S 127.0.0.1:19923`. The test mocks the provider and all POST responses. It requires two full pages of prints. Set CHROME if the default Playwright browser is unavailable. Also test a paused download, a resumed startup, disabled WebGL, no JavaScript, account changes, the live photo links and exact PNG matches. Never send funds during testing.
5. For rollback, restore the previous reviewed public HTML through gh-pages. The two standalone photo files are compatible with that release. Keep the running checkout, data, private files and scheduled jobs untouched.

## 1.19.1 Guest art and visitors

Previous release `821fd45` and player `6a63b9e`. Keep `guest-sources.php` outside Git. This optional guarded PHP file returns the 90 supplied token IDs mapped to their previously verified original PNG SHA-256 values. Restore only from the checked source archive. Direct HTTP access must return 404. Install the compatible art and store libraries before the endpoint and then publish the updated player. The prior client still accepts uploads. The prior server still supports the new client’s manual path.

The endpoint checks the exact OpenSea item and original resolution. Automatic reuse requires a trusted token and file match or a digest from a paid exhibition. At preparation the service checks the current owner and retrieves the original independently. It rejects a changed digest before any payment prompt. First-time submissions still require the unchanged original. The private SQLite `originals` table stores only the digest and reservation reference. This lets the owner exhibit again after the display image expires. Prepared prints are at most 1600 pixels per side, with no enlargement. All terms and payment recovery stay unchanged.

`src/guest-visitors.js` selects up to four distinct bears from the approved subset, skipping the selected cast and connected players at entry. They use independent paths, turn to the art, step out of close-up views and release their resources on exit. The standalone fallback with no playable collection has no visitors. Check desktop and mobile, movement over time, all focused frames and return to the original gallery. Run `npm test` and `npm run guest` against a fresh public build. The latter tests both file and automatic modes with simulated payments.

## 1.19 Guest exhibition

The previous player is `2f251c3` from source `dc04a4d`. The [VVIP entrance](https://phantabear.com/#vvip) and **VVIP** button open a walkable salon. The six frames page through guest uploads and use original landscape studies while vacant. The public gallery can display the salon even if too few original bears remain for the usual walk. Keep server changes separate from automatic HTML publishing.

- **Viewer.** `src/guest.js` manages the room, timer, panels and navigation. `guest-room.js` and `guest-room-art.js` render the room and its artwork. Only active guest images are served. Existing rooms refresh every 45 seconds, recalculate on tab return and remove expired art using the server clock. The mirror has read-only access. A second WebGL context lasts only for the visit.
- **Checkout.** `guest-checkout.js` and `guest-wallet.js` request MetaMask after the number check and user input. Verify mainnet, EIP-55, owner account, transfer amount, immutable recipient and the ASCII reference before a single send. A reservation lock allows one outstanding prompt for 15 minutes. Explicit cancellation releases the lock. Ambiguous sends require a receipt check. The last unresolved hash and reservation ID are stored locally to resume. No signing keys are needed on the host.
- **Service.** Put the four `deploy/guest*.php` files beside the Hostinger index. Use PHP 8.2+, cURL, PDO SQLite, GD with PNG and JPEG, HTTPS, an upload limit of at least 8 MiB and a larger POST limit. Give the PHP user write access to the directory above the public root. Separately provision `guest-config.php` returning the verified EIP-55 recipient. Direct access must return 404 unless `PAPERLIGHT_SALON` is defined. The recipient is public during checkout. Never commit these settings. Read back the full address against the approved recipient before enabling payments.
- **Confirmation.** Use Hostinger **Advanced → Cron Jobs → PHP** to run `domains/phantabear.com/public_html/guest.php` every two minutes. This checks queued hashes and cleans up prints. It cannot send money. Browser polling also verifies receipts. The read-only PublicNode dependency verifies the exact 10^16 wei payment, reference, mainnet, recipient, sender, successful receipt, finality, canonical transaction slot and ERC-721 ownership at the paid block. An outage delays verification. OpenSea metadata or original PNG changes can pause new reservations. Hashes must match a server-created order. Unsigned wallet addresses alone never activate a frame.
- **Recovery.** Preserve the private `.guest-room/room.sqlite` outside the webroot using the host's private SQLite backup facilities. Never publish this directory, uploads or settings. Pending hashes retry automatically for seven days. Unpaid reservations are pruned after 90 days. Paid receipts persist for duplicate protection. The service filters expired entries and image requests immediately, then removes unused images during maintenance. If a user already sent funds, verify by transaction hash first. If their wallet changed ownership in the payment block, the reference changed or a transfer was sent outside checkout, investigate manually. Never ask them to pay again to repair a receipt.
- **Release and pause.** Run `npm test`, build the Pages edition as documented in the README, then run `npm run guest`. The PHP tests require the extensions above. The browser test uses mocked wallet and HTTP responses with no external connections. Check the read-only feed, original file lookup, wrong origin and disabled checkout on the host. Only after verified tests and authorization, install a guarded `guest-live.php` returning boolean true. To stop new payments remove only this switch. Keep the service, worker and current player available to honor outstanding payments. Avoid rolling the HTML back to a version without the room while any paid displays remain.

## 1.18 gallery piano

- Both editions now use Morning Light, A Table by the Window and Blue Hour. See [playlist and controls](README.md#music-in-the-theatre). The previous source was `fdd7626`. Restore an older playlist by taking the matching MP3s and title list together.
- The recordings in `piano/` are original OpenAI Sound instrumentals. The first uses a later variation between its opening and closing phrases. The second ends before a new verse. All three have short fades and comparable loudness around −22.3 LUFS. Keep the full WAVs, continuation files and personal recordings outside the repository.
- Build the standard local copy without `--soundtrack` and package only its HTML. Existing browser imports retain priority. Use **Music → Remove** to return to the built-in playlist if a saved track is active. Rebuild Pages from the approved public file. Its only change should be the contents of the `piano-recordings` script.
- Run `npm test` and `npm run music`. Check all three endings on desktop and touch, the transition from Blue Hour to Morning Light, the print cue and volume recovery. Compare the released file on both Hostinger domains and the GitHub mirror.

## Offline music labels

- Build in a separate directory to keep previous private editions intact. Follow the [music instructions](README.md#music-in-the-theatre) and use the optional `--soundtrack-title` with a local MP3. The build stores only the chosen display title and a relative media path in the player. The default label is unchanged. Keep source audio, transcriptions and offline exports outside Git.
- Run `npm test`, check the title in **Music**, seek near the end and switch to another piece and back. Rebuild Pages from the approved collection and compare the HTML with the last public release. The previous public release was `0875fe5` from `d2817cc`.

## 1.17 collection updates

- The previous player is `1a0cf75` built from `5a7c8e9`. The public player now checks [eligible IDs](https://phantabear.com/holdings.php) on entry. Hostinger serves the cached public subset on both domains. GitHub Pages reads the same list with CORS. The offline build skips this request. The static file still contains the original 90 works. Hiding an item does not erase artwork from public files or Git history.
- `deploy/holdings.php` runs hourly in hPanel → Websites → phantabear.com → Advanced → Cron Jobs. Use PHP and `domains/phantabear.com/public_html/holdings.php` with `0 * * * *`. It reads all approved ERC-721 owners at one finalized Ethereum block and rechecks changes before replacing `exhibit-owned.json`. The existing two-minute GitHub updater stays independent. Web requests only read the cache.
- Install the script beside the public index. Separately provision a CLI-only `collector-key.php` that returns the SHA-256 hex digest of the lowercase public owner address including its prefix, without a newline. Return HTTP 404 to web clients. Keep this local setting outside Git. No wallet keys are needed. Use **Run now** and check the time, block and count under **View Output**. A failed check keeps the prior snapshot. Check the timestamp if the list looks stale.
- `src/public-entry.js` and `src/edition.js` validate the ordered subset before loading the scene. A cached selection is used on network errors, then the original approved set if no cache exists. Each visit keeps a fixed roster. Friends with different selections must refresh before joining each other. The nine salons support 72–108 works with 6–8 distinct readers per room. Below 72 the player falls back to the theatre without Friends. Below six only the remaining item links are shown.
- The private watch runs every six hours in Codex on the configured Mac. To initialize it, run `python3 -B tools/check-collection.py --owner-file /private/owner.txt --output /private/seen.json` with real paths outside Git. For subsequent comparisons use `--watch` instead of `--output`. This reads the public address through Ethereum PublicNode, lists arrivals and departures and advances the local baseline only on a complete check. Check for transfers, including gifts or custody changes, before describing any event as a sale.
- New purchases stay private until the collector supplies the artwork for a reviewed release. For an approved change, review the manifest, model traits and public media. Update the count and print fingerprint in `pages-edition.mjs`, `deploy/sync-gallery.php` and the ordered IDs and fingerprint in `deploy/holdings.php` together. Reinstall the two scripts separately and initialize the new cache after the new player is in place. Keep the old deployment for rollback.
- Run `npm test`, `python3 -B test/check_collection.py`, PHP lint, a controlled sale simulation and `npm run friends` with the public build. During setup, 90 approved IDs matched the finalized holdings. Simulated 89, 88 and 72-item selections kept unique viewers and matched their last lightbox, catalogue and album. A malformed list was rejected. Real transactions were not performed.

## 1.16 release notes

- The public root, `#lightboxes` and unjoined invitation links open in Sakura Court. The invitation still opens its join dialog. **Theatre**, `#theatre` and `#salon` lead to the stage. Keep `#lobby` and the personal file's default entrance intact.
- The 72 unit tests and desktop and touch browser checks passed locally, including room creation, invitation, theatre round trip, travel, audio, print links and returning to solo play. Use `PLAYER_URL` with a bare public player URL for the updated room checks.
- [Hostinger](#hostinger) now follows the public release branch. The previous public build is `f9664a4` from source `9c6d27b`.

On 30 December 2026 the scheduled task published `gh-pages` commit `1a0cf75` from source `5a7c8e9` about 4½ minutes after the push. No manual page upload was needed. The scheduled output and downloads from the root domain, www and the GitHub Pages mirror matched SHA-256 `42b76925da61d716d94d19da0d4d7d29f1a54783aa6ebd07a2eb5ca5f57dea54`. Chrome opened the bare domain at Sakura Court (1 of 9). Live tests covered two players moving, switching bears, rejoining and visiting the theatre, all 90 catalogue links, two actual OpenSea destinations and audio on desktop and emulated touch. A physical phone was not tested.

## 1.15 release notes

- [View on OpenSea](README.md#visit-a-bear-on-opensea) opens an individual PhantaBear from the common print panel and its enlarged image. It works for the theatre, catalogue and all nine salons, including in the personal edition. Ownership, prices, offers and checkout stay on OpenSea. No listing is created.
- `src/opensea.js` fixes the host, Ethereum network and public PhantaBear collection contract. Append only the canonical decimal print number. Never derive a destination from a search position, wall slot or external field in the manifest. Preserve the existing Pages collection fingerprint.
- `src/collection-view.js` creates native links with opener and referrer isolation. `src/main.js` includes links in keyboard navigation and keeps the enlarged view open. `src/salon.css` adapts the button to the label column.
- Run `npm test`, then `npm run salon`, `npm run lightboxes` and `npm run shine` with the 90-print build. The browser checks cover matching links on every theatre wall tile and salon lightbox, a filtered search, the enlarged view and keyboard focus. Check the published destination in a new tab and verify that returning preserves the selected print. If OpenSea changes routes, compare the canonical item URL and collection contract before changing the fixed base.

## 1.14 release notes

- Open [Sakura Court](https://swc927.github.io/paperlight-gallery/#lightboxes) directly or choose **90 Lightboxes** in the theatre. The 66 × 66 m floor connects nine octagonal rooms through twelve arches. The [map and controls](README.md#the-nine-lightbox-salons) match the overhead signs. The theatre was the default entrance in 1.14.
- `arcade-plan.js` defines wall normals, paths, seat clearance, door crossings, camera limits and the 90 placements. Each room has eight axis-wall works and two corner works. `arcade-room.js` batches the curved portals, window views, skylights, chandeliers, signs and polished floor. `arcade-lounge.js` groups the furnishings, garden and seat viewpoints for each room. Seat view is local and never overwrites network coordinates.
- `arcade-prints.js` builds all 90 cases once, keeps an overview texture on the wall and limits concurrent high-detail decodes to three. A close print uses a 512 px texture. The detail panel uses the original image.
- `arcade-routes.js` moves eight readers per salon around each set of ten prints. Logical visitors keep walking as you move between salons. `gallery-guests.js` builds detailed rigs near the camera and releases distant ones. It reserves all 72 identities plus eleven extra theatre readers together. Solo play reserves the six cast bears. Online play reserves the active players instead. Different browsers use a common allocation and local walking clocks. Returning from the theatre restarts the walk cycle.
- `visit-state.js` accepts the new bounds for wing 7. The friend list displays each salon name and rechecks it on doorway crossings. Have all peers refresh before joining a visit that uses the new layout. Existing visits on older builds use different coordinates.

- `voice/print.wav` is the approved, trimmed spoken effect. It contains 43,296 mono PCM frames at 48 kHz, a 79 ms fade at the end and a 19 dB gain adjustment for playback. It is embedded once. `print-voice.js` reuses one audio element, cancels on navigation or hide, and restores music gain on end or interruption. Opening a zoomed image or returning from preview does not retrigger the effect.
- `local-soundtrack.mjs` accepts a local MP3 only for the offline build. Use the [private build instructions](README.md#music-in-the-theatre). Keep the source MP3 outside Git and preserve the relative media folder for recovery. Pages retains the three original tracks and a browser-local import option.
- Verification includes `npm test`, `npm run salon`, `npm run bears`, `npm run shine`, `npm run music` on the normal piano build, and `npm run lightboxes` on the 90-print edition. The last test clicks all 90 physical frames on desktop and four on emulated touch. Both runs count 72 salon visitors and 16 theatre visitors by rendered number, take over a viewer, and check the map and seated camera. The two-browser friends test checks that both players meet in Moon Garden and see the same eight local identities. Unit tests cover all 24 doorway directions, paths across all 81 room pairs and every playable choice. Continue physical-device testing on phones with limited GPU memory. On browsers that block autoplay use a gesture or Music → Play.

## Recover

1. Clone this repository, run `git switch feature/portrait-bears` and use native Node.js 22 or newer. Run `npm ci`.
2. Run `npm test`, `npm run build`, `npm run smoke`, `npm run living`, `npm run replay`, `npm run collection`, `npm run salon`, `npm run bears`, `npm run show`, `npm run music` and `npm run shine`. The last nine checks launch installed Chrome. An absolute executable path can be supplied in the CHROME environment variable. Use native arm64 Chrome on Apple Silicon.
3. Open `dist/Paperlight.html`. Rebuild after source changes. The standalone file, screenshots and dependency tree are derived locally and excluded from Git.
4. Keep the existing personal HTML outside the source tree. To rebuild the picture collection and standard piano edition, run `npm run build -- --collection "/path/to/saved/Paperlight.html"` followed by `npm run salon`, `npm run bears`, `npm run show`, `npm run music` and `npm run shine`. Without the saved data the theatre uses the existing 48 wing works. A bare checkout cannot reconstruct the private exhibit.

## Hostinger

[Sakura Court](https://phantabear.com/) and [the theatre](https://phantabear.com/#theatre) share one static player. Invitations inherit the current site address. Progress is local to each browser origin.

1. Follow the [public build instructions](README.md#reproduce-the-public-exhibition) and [GitHub Pages release steps](#github-pages). The only deployment input is the reviewed `index.html` on `gh-pages`. Leave personal files and the updater off that branch.
2. Hostinger checks every two minutes using [sync-gallery.php](deploy/sync-gallery.php). The PHP CLI job requests the public GitHub file with its last ETag. It requires no GitHub credentials. GitHub can cache a release for several minutes. The script checks the page structure, public markers, 48 MiB limit and approved print fingerprint before an atomic rename. Bad downloads leave the last good copy in place. Review both fingerprint constants together if the public collection changes.
3. To reinstall, copy only the reviewed script to `public_html/sync-gallery.php` beside the player via hPanel → Websites → phantabear.com → File Manager. In Advanced → Cron Jobs, check for an existing task first. Use PHP with `domains/phantabear.com/public_html/sync-gallery.php` after the supplied home path and schedule `*/2 * * * *`. The updater itself is maintained separately. It returns 404 to web visitors. Use **View Output** for errors. A normal unchanged run is silent.
4. To roll back, restore the previously verified player on `gh-pages` with a reviewed revert. For an emergency manual restore, first stop the scheduled task, replace the HTML from the verified release, then clear `.gallery-etag` before restarting the task against the corrected branch. Compare the live files with the intended release and check rooms again.

```sh
for host in phantabear.com www.phantabear.com
do
  curl -fsSI "http://$host/"
  curl -fsSL --compressed "https://$host/" -o "dist/$host.html" &&
    cmp dist/pages/index.html "dist/$host.html" || exit 1
done
PLAYER_URL=https://phantabear.com/ npm run friends
```

At the initial 1.15 launch, both hostnames redirected HTTP to HTTPS and served the exact release file. The ZIP and the recovery copy from Git matched both downloads. All 72 unit tests passed. Live Chrome tests matched every one of the 90 print links, opened #258 and #9814 on OpenSea and retained the gallery state. Desktop and emulated phone runs covered walking, room changes, piano and voice playback. Two browser sessions joined a room, moved, changed bears, met across halls, rejoined and closed the room. A physical phone on another network remains untested.

## GitHub Pages

[Play the public gallery](https://swc927.github.io/paperlight-gallery/). GitHub Pages serves the root of the separate `gh-pages` branch over HTTPS. The first release is `c547380`. The default branch remains the original 1.0 source. Use `feature/portrait-bears` for this edition. The online player is a single HTML file with 90 prints and their numbers and traits. The public label is Paperlight. The personal HTML, collector label, browser data and personal recordings stay separate.

To reproduce it, follow the [public build instructions](README.md#reproduce-the-public-exhibition). The `--pages` option verifies the normalized print data in `pages-edition.mjs`, then builds the public title, icon and exhibition labels. If the data changes, inspect the actual differences and confirm the intended scope before updating the expected digest. Keep private inputs outside the repository. The pre-existing local build path still writes `dist/Paperlight.html`.

For an authorized release, test the generated page, then use a separate checkout of `gh-pages` and copy only `index.html` and `.nojekyll` from `dist/pages`. Compare the full staged contents with the tested output, check for sensitive data including embedded media, then commit and push that branch. Check the GitHub Pages build, compare the anonymous HTTPS response against the file and try the gallery in a fresh browser. Check the 90 wall targets, character switching, the light show, touch controls and piano playback. Source branch pushes alone do not deploy. Revert a bad release on `gh-pages` and verify the served file again.

The first Pages release returned HTTP 200 without authentication and matched the tested HTML byte for byte. A second build from that public HTML matched too. All 35 unit tests passed. Live Chrome checks selected all 90 rear prints and exercised catalogue search and room changes. Emulated touch checks decoded 90 distinct images, verified 90 companion choices, switched characters and tested music during the tour and after a room change. A physical phone was not tested.

## Browser-hosted visits

The public build with all 90 prints enables **Friends** on both Hostinger and GitHub Pages. The host and up to five guests see each other's bears in the theatre, nine salons, lobby and promenade. Eleven local theatre visitors and 72 salon visitors remain during a visit. The five solo cast members return when the visit ends. The standalone HTML stays offline.

- `src/friends.js` manages invitations, the roster and leaving. A random 16-character code is part of the URL fragment. Opening a link requires an explicit Join action. Keep real invitation links out of logs and screenshots.
- `src/friend-link.js` loads PeerJS 1.5.5 from jsDelivr with a pinned integrity digest on Create or Join. PeerJS provides signalling for WebRTC data channels. No dedicated gallery backend or persistent room database is required. The host forwards validated snapshots when movement changes, up to about 15 times a second, with a heartbeat during idle periods.
- `src/visit-state.js` checks poses and bounds, enforces capacity and accepts the first valid request for each bear. `src/bear-album.js` marks occupied bears. `src/friend-actors.js` interpolates real visitor poses, attaches labels and releases rigs on scene changes. `src/main.js` moves a visitor to the selected friend's hall and frames the pair.
- The host must stay online. There is no host migration or account check. Share invitations only with trusted people. Connections can reveal network addresses. Browser suspension, network policies and third-party availability can prevent pairing. A stale connection expires after about 65 seconds. Create a fresh room to recover after host loss.

Run `npm test` and the [room test](README.md#test-a-room) before deployment, then repeat `npm run friends` against the served build. One connection stalled in a concurrent join test. The guest now retries a stalled handshake twice and only the first open channel requests a seat. The candidate passed 45 unit checks, including late connections and cancellation. Two separate Chrome processes on one machine verified the invitation, cross-hall Meet and returning to solo play when the host tab closed. A separate networking test verified concurrent claims, capacity, seat reuse and host shutdown with six sessions. The touch viewport was emulated. A physical phone and independent networks still need a field test.

## Architecture

| Source | Responsibility |
| --- | --- |
| collector-input.mjs and build.mjs | Local input validation, whitelisted display fields and safe JSON embedding. No marketplace or account API |
| src/salon.js and src/recital-piano.js | Procedural tribute theatre, lacquered grand, 12 changeable frames, floor reflector, brass fittings, spotlights, blossoms and clock |
| src/celestial-vault.js | Two recessed painted star domes, moving orreries, crystal pendants and glints |
| src/stage-lights.js and src/theatre-craft.js | Eight articulated fixtures, one follow spot, projected patterns, embroidered curtains, brass wings, moving clockwork, lanterns and petals |
| src/night-scroll.js | Original skyline and balcony panoramas |
| src/picture-lights.js and src/print-glass.js | Instanced brass lightboxes, decorative trim, opal lights, wall glow and independently switchable clear covers |
| src/show.js and src/show-controls.js | Light cues, independent camera tracks, palette and motion controls |
| src/print-wall.js and src/print-plan.js | Contact sheet, merged rear planes, wall geometry, bounds, frame layouts and trait matching |
| src/collection-view.js and src/salon.css | Theatre controls, print search, local details, enlargement and side-wall placement |
| src/companions.js | Original identities and palettes, group assignments, filtering and invitation rules |
| src/bear-rig.js and src/vinyl-finish.js | Shared speech, gait and disposal, plus the standard edition's vinyl visitors |
| src/collection-look.js and src/collection-kit.js | Sampled paint palettes, validated wardrobe labels, geometry batching and materials |
| src/collection-rig.js and src/collection-face.js | Articulated grip, bent sleeve, feet, sculpted cheeks, muzzle and rimmed star lenses |
| src/collection-hats.js, src/collection-outfit.js and src/collection-props.js | Headwear, printed textiles, hoods, bags, jewellery and hand-held objects |
| src/bear-clothes.js and src/bear-headwear.js | Six jacket cuts, six bags with moving mounts, chain links and six hat shapes |
| src/bear-album.js and src/bears.css | Search, group controls and visible card previews rendered to a shared offscreen target |
| src/bear-story.js | Shared voice cue mapping for pair scenes and player choices |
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
| src/gallery-guests.js | Local spectators, unique look allocation, shadow ownership and cleanup on room changes |
| src/visitor-route.js | Independent visitor itineraries, smooth turns, art gaze, avoidance and transfer after a change of player |
| src/gallery-music.js and piano/ | Three embedded solo pieces, playlist controls, room and dialogue gating, optional personal recording in IndexedDB |
| src/main.js | Movement, touch, casting, camera, speech bubbles, dialogue panels, journal, portrait discovery and photo export |
| src/reveal.js | Temporary pigment shader and 3D star particles as an artist steps out of a frame |
| src/script.js and src/voice.js | Thirty ambient exchanges for fifteen duets, eighteen choice branches, thirty-six reactions, Web Audio playback and amplitude-driven mouth shapes |
| src/index.html and src/style.css | Responsive controls and overlay layout |
| art and build.mjs | Eight original lobby textures including the graphite atlas, 48 wing works, six MP3 tracks, esbuild bundling, embedded fonts, licences and data |

Keep the order Rin, Kai, Yuna, Haru, Sora and Rei consistent across code and artwork. The browser may store the six portrait indices under `paperlight-v1` and the wing collection under `paperlight-wings`. Rooms and cast positions are reset when the file reopens. Speech defaults to off. C starts a two-shot and enables playback on that gesture unless M or the speaker control was already used. Players can save individual or group PNGs. The spring variation stays in memory for the session. It swaps only Sora’s render rig and preserves the conversation and movement state.

## Theatre visitors and music

The 90-print collector theatre has 16 staggered routes. The standard gallery retains five. The extra eleven are separate from the six selectable cast slots and never take a speaking role. On a player switch, reserve the current cast and all connected guests, then replace only conflicting spectators. Remote visitors have name tags. Spectator poses are simulated locally and may differ across clients.

Keep the centre aisle clear. The inner and outer paths serve different viewing distances and the final two stop at the rear wall. Solve spacing against the player, peers and other readers, then apply room bounds before calculating speed. Hide background visitors during a focused study, stage show or portrait. Release their rigs and shadow materials on departure.

The theatre uses quiet viewing routes. Frame centres and the actual wall layout set the visitor's target, yaw and head tilt. The route follows the occupied position when the active character changes. In this room, character picking and automatic voice lines, speech balloons and proximity chats are suppressed for both casts. Keep deliberate Scenes and album invitations available. Outside the theatre the original conversations still run.

Music or U opens the player. On first entry, read any opted-in local recording before selecting the packaged offline MP3 when present, then the three piano pieces in build order. The MP3 files are original OpenAI Sound generations edited for pauses, fades and consistent levels. The build embeds them once as JSON in the HTML. Only the selected track is assigned to the audio element. The ended event advances the piano playlist with wraparound. A personal file uses a local object URL and repeats independently. The title menu can return to either source. Removing a browser import restores the packaged default.

The player is separate from character Web Audio. Manual pause and room availability are independent. Leaving both tribute rooms, hiding the tab or entering dialogue suspends playback. A browser may require a click or key to start or resume. Selecting a new track requests playback.

A file lives in memory unless the player opts in to an IndexedDB copy under `paperlight-theatre`. The saved object stores a blob, title and duration. Browser storage depends on the local file origin and settings. It can be shared among local copies or become unavailable after a move. Remove the copy in Music to forget it. Keep browser storage, personal recordings, local filenames and user captures out of Git. Private player restoration still uses the separate saved HTML for the collection.

The route tests cover both wall sizes, target alignment, position transfers, varying frame rates and collision recovery. `npm run salon` and `npm run bears` check quiet entry, walking and pointer interaction, deliberate chats and normal lobby dialogue. `npm run music` decodes the three embedded recordings and checks distinct audio, automatic and manual wraparound, gesture recovery, visibility changes and saved-song priority. Personal-file tests use short PCM test noise in memory. It checks file errors, active playback and wrap, seeking, volume, pause, room changes, show and dialogue behaviour, opt-in storage, an invalid replacement, reload and removal. Repeat on a physical phone for platform audio and storage limits.

## Light show

The show uses the existing salon scene and the player’s renderer. The seven moving shots use metre coordinates and vertical fields of view. The camera tour and room motion have independent controls. `main.js` passes a clamped frame delta to the active room. `showClock` advances only while room motion is active. The automatic light colour cycles in 54 seconds. Each of the seven views lasts seven seconds. Choosing a single view parks the camera at its midpoint. Returning to the tour resumes from that point. A cast and its shadow are hidden during the tour, then restored at their previous positions.

The personal pictures stay on the original selection meshes. The decorative glass and frames are separate instanced meshes, excluded from picking. The rear frames are generated once the atlas arrives. Both glass shaders use one finish uniform. Shine disables the glass pass while keeping opal edges and wall illumination. The tint, animated sweep and glints use the stage clock and cues. The simulated reflections also respond to camera direction with the clock frozen. No reflection is baked into a print.

`npm run shine` freezes the stage and compares the polished and matte WebGL output on every rear pane and a centred side print. It checks the surrounding wall, restoration of the original render and enlargement source on desktop and emulated touch. Test the room with both the default 48 works and the separate private print data.

The first-person print view pulls back enough to leave room for its plaque. The stage plane accepts clicks only after cast and artwork picking. The piano remains an exhibit.

The ceiling and scenery are procedural illustrations. The stage uses analytic haze and light pools, a real spotlight, simulated velvet and crystal highlights and the existing planar reflection pass. This is a fictional interior. No commercial music or likeness is used. The footage and screenshots from a personal edition contain collection imagery and must stay outside Git.

## Accessory motion in 1.12

The collector rig calls separate motion functions for the wrist, grip contents and outfit. Each local pivot has a matching offset so the original geometry survives the animation. The material shader uses joint coordinates and screen derivatives to fade textile and metal detail at a distance. Keep the ink colour in the bag label texture key. The order in which the visitors load must never change a print.

X and the sparkle button trigger the 1.7 second gesture. Only a change in the optional sequence byte in the validated movement snapshot triggers a remote gesture. Preview actions stay local. The boombox level indicators are decorative. Cloth, steam and dangling hardware use procedural motion. Large accessories can briefly overlap in a crowded corner.

Verification included 61 unit checks, all 17 prop families, 90 print comparisons, the desktop and emulated touch viewers and a two-browser visit with gestures in both directions. The cast test checks 17 different models at entry, a clear full-wall view and a single model in the preview. Run the checks above against the intended edition. The next useful checks are sustained frame time on lower-end physical phones and crowded visits with several peers.

## Bear mode

The six speaker slots stay constant. `members` maps them to roster indices. Reuse the rig if that index stays in its slot. Otherwise copy the world transform, speech bubble and shadow to a new rig and dispose of the departing bear. Artist rigs stay available. Swap the player with any present friend, or replace only the player for a new selection. Invitations retain the player and prefer the new guest’s usual voice. Voice conflicts use another slot. The album captures portraits as rows enter view and caches only the encoded pictures. New group advances by six and wraps at 90.

The 90-print PhantaBear edition maps the same print index to each player, visitor, album card and preview. Preserve that order for the multiplayer protocol. Seven catalogue traits drive the geometry and palette. The background stays in the framed print. The artist edition and incomplete entries retain the original vinyl fallback.

The 1.11 models use the supplied single-view PNGs as reference for shapes, colours and poses. The HD archive stays outside Git. All required data is recoverable from the existing approved Pages print block. Only the printed faces of cards use small UV regions of the embedded prints. The other surfaces are modelled, shaded or drawn on local fabric atlases. Shared maps survive disposal. Backs, shoes, some motifs and small lettering are interpretations. Keep the head and raised wrist clear as the actor turns and check both card types and the skateboard from each side.

From any print, 3D preview creates one temporary model in the portrait studio. Orbit and zoom are local. Turn around rotates the model by 180 degrees. The preview borrows the light probe and disposes the temporary geometry when changing models or leaving. Browsing does not change the active party, move a player or reserve a bear. Play as routes through the normal selection and multiplayer claim checks. The arrows in this preview cycle through all 90 even when the originating catalogue was filtered. Close returns to the selected print.

For 1.11, 52 unit tests passed. A separate WebGL inspection rendered all 90 looks from the front and checked mesh coordinates. That set covered 19 skins, 15 frame palettes, 16 head variants, 15 clothing designs, 10 bags, 11 neck accessories and 17 hand-held objects. The desktop and touch checks exercised the offline album, print selection, preview and speech. A desktop host and a touch guest verified movement, occupied choices, room changes, rejoining and returning to solo play in a local Pages build. No physical phone or separate network was tested. On Apple Silicon use Chromium with Metal enabled when a software renderer cannot meet browser automation timeouts. Verify the reference image follows Previous and Next, then go back to the original print. To roll back, revert the relevant gh-pages commit and compare the published file with the previous build.

`K` opens the album and `N` advances through all companions. The scene selector provides 25 duets. The six performers cover 100 turns and 42 direct conversation lines. The two speaking roles and four voice cue offsets travel with each conversation. The Talk button starts the selected pair. Talk to opens replies. Early user mute choices are respected. Direct bear chat and scenes can enable voices on first interaction. The audio envelope drives the jaw and the text estimates the vowel shape.

## Exhibition data

The lobby, six promenade bays, theatre and nine lightbox salons use indices −1, 0–5, 6 and 7 respectively. The first visit to each exhibition creates its scene. Switching rooms passes all six existing characters to the new scene and recaptures the environment probe. The shoulder camera clips to the room and keeps the piano visible. A focused wall or side view hides the cast until movement, dragging or a camera change. The piano is decorative. The public tribute includes the original piano tracks and the approved spoken reaction.

The personal build loads one series of static images. The public item information was checked against the profile listing in both directions and reduced to that series only. Keep the owner-labelled original and personal captures private. Only the approved set of 90 numbered prints with its public labels and traits is published in the Pages build. There is no wallet connection, authentication, price information, automatic refresh or trading facility. A new snapshot requires a new local input.

For local import, `--collection` accepts the previous personal HTML or a JSON object with `label`, `series` and `items`. Each item has a unique decimal string `number`, a `title`, a `traits` object of string pairs and an `image` containing base64 AVIF, PNG, JPEG or WebP data. Use trusted, single-frame pictures only. The packing code validates the shape and text fields. The browser decodes the images. Display order follows the input. The big wall uses two triangles per tile and one texture atlas. The frame selector shows 12 items per set, reusing the last full window at the end. Serial numbers protect against delayed image decodes overwriting a newer selection.

## Drawing replay

All 64 original frames link to 60 unique works. The six colour portraits use keys 0–5. The 3 × 2 study atlas uses 6–11 in reading order. The wing index plus 12 selects keys 12–59. The title, portrait reaction, discovery counters and emergence action stay in the original artwork view. Entering the drawing stops movement. Opening full-size art preserves the replay and resuming it restores the same playhead. The world stays still under the panel.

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

Version 1.4 added seven unit checks for room space, the rear grid, page coverage, search and the data reader. The salon test clicks each rear position in desktop Chrome and verifies the title and trait values against the packed order. It also checks the desktop and touch catalogue, search, wrapping, focused placement, all side sets, portraits, dialogue and travel across scenes without external requests. The older browser suites explicitly enter at `#lobby`. The personal build was checked separately from a plain checkout. Touch runs use browser emulation. Scene picking changes panels on the native click so the same tap cannot activate a newly opened zoom control.

The bear checks cover the full roster, all 8,010 ordered invitations, exact number matching, distinct outfit combinations, reply branches and audio cues. `npm run bears` exercises the offline menu, all 90 keyboard switches, active speaker changes with non-silent Web Audio, player responses, portrait controls, walking between halls, switching back to artists and print links. The phone checks emulate touch in portrait and landscape. A plain build exercises the album with default serial numbers.

Version 1.6 adds camera projection checks for six viewport shapes, the colour cycle and the reduced-motion clock. The `show` browser test compares sampled WebGL pixels while moving and frozen. It exercises the seven views, three palettes and automatic playback, hidden controls, keyboard and touch input, resize, stage picking, walking to the rear wall and switching players. Verify this alongside `salon` and `bears` after changes to the theatre. Use the standard build and a local personal rebuild to exercise both atlas layouts.

## Constraints and next steps

The gallery and its sunset skyline are fictional. See [the study notes](REFERENCES.md) and [art register](ART.md). The game has authored conversations, six synthesized English voices with some changes of timbre between takes and approximate lip sync. WebGL 2 is required. File storage can be unavailable in private browsing. The renderer trades detail for speed in reflections and soft shadows. A real phone performance check would be useful before expanding the cast or adding more rooms.

The eye and metal highlights sample a 256 px per face cubemap of the gallery without the cast. Reuse it between cuts unless the new subject is more than about 25 cm away. The shader also uses stylised catchlights and a stylised iris. A 768 px depth map follows the current close-up. The room floor uses a lower-resolution planar pass, with separate static and animated silhouettes for the window light. The close-up background uses reduced resolution and a spiral blur.

Continue the gallery on feature/portrait-bears. Prioritise a physical phone on a different network, background tab recovery, memory use and touch targeting. For separate work, start from the stable version on main. Re-run the tests and inspect the resulting first-person and third-person views before merging. Keep the personal edition outside the public repository.
