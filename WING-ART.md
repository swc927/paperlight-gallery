# Paperlight · Wing artwork

The 48 square works are stored under `art/wing/`. Their stable zero-based IDs index the titles and captions in `src/catalog.js`. The six sections each contain eight works. All depict original characters or scenes.

## Three earlier originals

Ritsu, Yan and Sae came from the owner’s original character art project of 28 December 2026. The accompanying prompt notes identify the original generator as built-in ImageGen. The square PNGs were kept intact in the source project. For the game, cwebp resized each of the original 1,254 × 1,254 images to 768 × 768 at quality 89 and omitted metadata.

| ID | Source PNG | SHA-256 of game WebP |
|---|---|---|
| 00 | Ritsu.png | `c20c76dac9d3de7d4eb10476f139ea3911e2063daa35f45d342860470085fb42` |
| 02 | Yan - Sky Courier.png | `ba5cfce15b1e2b6ae5c6311fdc59087c81a02cf5f55ace4cd0d5beb9c3f4b292` |
| 04 | Sae.png | `8c70d22efffbeee0faf2315e34e20d1c0f0753285cefdd0c0a3feb9b70ceba5d` |

## New paintings

Built-in ImageGen produced six square sheets on 29 December 2026. Each sheet used a separate text-only prompt. The gallery includes 45 of the 54 illustrations. The game uses the individual WebPs directly and does not depend on the original sheets, a network connection, an API key or a model at runtime.

Cells are numbered 1 through 9 in reading order starting at top left. The crop coordinates are source pixels measured from the upper left. Each crop stays inside its panel to exclude neighbours. Encoding used `cwebp -metadata none -m 6 -q 93 -crop X Y Edge Edge`. The exact prompts are included below as a creative record. Regenerating a prompt will yield different artwork.

### Street Spirits

Master sheet 1254 × 1254 pixels. SHA-256 `967fbaedfe3a56e8cb610c613baccdcd3fb1643777068640af86e26219b1af05`.

| ID | Title | Cell | X | Y | Edge | SHA-256 of game WebP |
|---|---|---:|---:|---:|---:|---|
| 01 | Citrus Season | 1 | 7 | 7 | 404 | `b9d0d8a6fed67454e53407b948bfb83824593e901c33ea35e0ccadd25a15f7ab` |
| 03 | Gold in the Air | 2 | 425 | 7 | 404 | `a4f0d514f7280e79fea2a1aab9d91156b56e857b4ad7a8ed88b314476c1538bb` |
| 05 | Rain Check | 3 | 844 | 7 | 403 | `146b5858116665bf4385a9a81c2babdba859675ba79fdb769c00777e0ac40446` |
| 06 | Pop Song | 5 | 425 | 425 | 403 | `7789ea719df59e4587b30542b1802b2acb21552463e119da41c216ba303b73a7` |
| 07 | The Warm Shoulder | 6 | 843 | 425 | 404 | `812c6d7ce3d4a2b92b7cd662cda8d035f794464f0519b2877f9ad75e387b6991` |

<details><summary>ImageGen prompt for Street Spirits</summary>

```text
Use case: illustration-story
Asset type: one square museum artwork atlas for a digital anime gallery. Make a very high resolution 1:1 image, ideally 3072 by 3072, neatly divided EDGE TO EDGE into a perfect strictly aligned 3 by 3 CONTACT SHEET OF NINE SQUARE PAINTINGS. The result is a square, three even columns each one third the width and three even rows each one third the height. Each individual panel must be square, full bleed. NO gutters, borders, margins, grid lines, text, numerals, labels, lettering, signatures, watermarks, brands, or logos anywhere. Each of the nine images is a complete independent artwork with its own composition, crop, palette and background. Stop each picture precisely at the boundaries with its neighbours. Give every single square an unforgettable and beautifully composed focal point that reads even at thumbnail scale. Detail the eyes especially. Vary each character's features, silhouette, expression and body language. These are all new original anime characters, no existing IP, no famous character likenesses.
Street Spirits. Set of nine contemporary Japanese editorial anime fashion portraits with bold black ink contours and impeccable restrained flat cel-shading against punchy graphic block-colour backgrounds. Very graphic adult faces with personality, looking different ways, mostly shoulder-up and three-quarter profile, streetwear, collectible print quality, strong negative shapes and amazing silhouettes.
Row 1 left to right: woman with jade twin buns and tangerine windbreaker, wearing a mandarin orange hair clip on vivid pale yellow. A sharp-eyed man with dark skin and silver locs, a golden koi swimming midair just behind his cobalt hoodie on midnight blue. Young woman in a wide violet rain hat with tiny clear raindrops, lilac coat against tomato red.
Row 2: black-haired young man with amber sunglasses holding a folded red fan by his chin against warm white. Short scarlet-haired woman rolling bubblegum beneath big white headphones on turquoise. Broad man with a beard and a yellow wool hat, green lizard curled around his shoulder on ochre.
Row 3: androgynous cyclist with peach curls and flying teal scarf in evening sunlight. Young woman with black bob and electric yellow lightning-shaped earrings, hoop collar on hot pink. Serious Korean male with a red buzz cut, steel hoop earrings in black varsity jacket, pale blue background.
```

</details>

### Sky Knights

Master sheet 1254 × 1254 pixels. SHA-256 `528f58d19d1d4724918a0f69f0044eee3a4e11b60f757c94a6fe12fc13c38ddf`.

| ID | Title | Cell | X | Y | Edge | SHA-256 of game WebP |
|---|---|---:|---:|---:|---:|---|
| 08 | The Falcon Guard | 1 | 7 | 7 | 404 | `6c6b3a5b4d22c87a8c15714e8bb8f195845cbfd4cde980d5c8c85d01dbd85bf0` |
| 09 | Powder Blue | 2 | 425 | 7 | 404 | `a800f61e1fb07a93936feecd11f7a9d21c9e3175c8afa3bcb9d47df7203a0402` |
| 10 | Wind Drawn | 3 | 843 | 7 | 404 | `4aaa221fd5b272d5bf7e27bf9db9b4ebfa6f5acad132bbacd431731ffc4568f8` |
| 11 | Pocket Fire | 4 | 7 | 425 | 403 | `d8215259de2c143c8221941a6d65a99a702d5a8fe605ef5bb644610b26ede5ae` |
| 12 | Whale Watch | 6 | 843 | 425 | 403 | `d6b6248ca063c504cbe80e780fbd09db7de48c45b03ebc009af82f5148b600e8` |
| 13 | Storm Caller | 7 | 7 | 842 | 404 | `bd6e66757ac57f14b011de4163061aa4b6ec510ba019e8539ba405737a88ea92` |
| 14 | A Place to Land | 8 | 425 | 842 | 404 | `284f20e23028d71fcee32a66df642e110043f1620957c0216f8fd1d69ee686de` |
| 15 | The Owl Gate | 9 | 843 | 842 | 404 | `6e7eab7d05a236b957c3259857f46187ef1210e648ecd299f841c96ad7baa09b` |

<details><summary>ImageGen prompt for Sky Knights</summary>

```text
Use case: illustration-story
Asset type: one square museum artwork atlas for a digital anime gallery. Make a very high resolution 1:1 image, ideally 3072 by 3072, neatly divided EDGE TO EDGE into a perfect strictly aligned 3 by 3 CONTACT SHEET OF NINE SQUARE PAINTINGS. The result is a square, three even columns each one third the width and three even rows each one third the height. Each individual panel must be square, full bleed. NO gutters, borders, margins, grid lines, text, numerals, labels, lettering, signatures, watermarks, brands, or logos anywhere. Each of the nine images is a complete independent artwork with its own composition, crop, palette and background. Stop each picture precisely at the boundaries with its neighbours. Give every single square an unforgettable and beautifully composed focal point that reads even at thumbnail scale. Detail the eyes especially. Vary each character's features, silhouette, expression and body language. These are all new original anime characters, no existing IP, no famous character likenesses.
Sky Knights. Dramatic epic fantasy anime illustrations in highly detailed painterly gouache and gold leaf, luminous atmospheric perspective, antique fantasy armour with fine filigree, original magical creatures, luminous rimlight set against dramatic skies. Rich saturated pigments and confident sculpted planes. Keep a big readable subject in each square.
Row 1 left to right: close up of a stoic dark-skinned woman in polished silver falcon armour with white feathers against a sunrise. Heroic blue-haired male rider leaning low on a blue horned cloud dragon above snowy peaks. A fierce wind archer with a flowing red braid drawing a glowing bow on a floating ruin.
Row 2: young smiling knight in mossy brass armour holding a tiny glowing winged salamander. An auburn-haired sky admiral in a star-shaped crown looking up at a fleet of hot air balloons. A tiny cloaked wanderer at a cliff observing a gigantic luminous whale gliding through a sky of stars.
Row 3: storm paladin with a huge silver lightning sword against an indigo thundercloud. Female elf knight with wind-swept blonde curls, holding a purple butterfly on a metal gauntlet before floating castle spires. Snowy owl with golden armour flying through a stone arch above an ancient city.
```

</details>

### Neon Circuit

Master sheet 1254 × 1254 pixels. SHA-256 `351e66d8f89a8d53a0a70a29d73deb9f674da9acc36d748fb67e2bcecc37010c`.

| ID | Title | Cell | X | Y | Edge | SHA-256 of game WebP |
|---|---|---:|---:|---:|---:|---|
| 16 | Afterimage | 1 | 7 | 7 | 403 | `538cb5868b543f764abc8f17dffbb82ce56744c4591298354b641209d278a415` |
| 17 | Rain Protocol | 2 | 425 | 7 | 403 | `ddeef23df9f0ca979df4c96209526996f40de1ebba5e65be2ccd4633b934f89c` |
| 18 | Koi Repair | 3 | 843 | 7 | 403 | `a77d04d7b51ee30676827038a8a8a178df503cda6e28aaf02b28971e4928d4e1` |
| 19 | Night Receiver | 4 | 7 | 424 | 404 | `f319e07d5c842f6b74d89dbf1dc5d4a6b7df2e96f13712d0120e0f71ea2c043d` |
| 20 | Violet Hour | 5 | 425 | 424 | 404 | `18e3fc19fad3ef9b9a8c4c1b8a6b676601c3bb74bfd19c58fe50b43c025315cd` |
| 21 | In the Green | 6 | 843 | 424 | 404 | `d933e494837578059ca3a21cd353242cb0087018fddf036de2be11ce6ddbbb69` |
| 22 | Express to Dawn | 7 | 7 | 843 | 403 | `e87c95b11dc03772aa59f0829f19bf9ef89e36ff1387d121100acc7659e02425` |
| 23 | Table for Two | 8 | 424 | 843 | 404 | `600d3d29c5cbb9e728376f80af8343701d5575cf11398c4c66d6e99636ec60d1` |

<details><summary>ImageGen prompt for Neon Circuit</summary>

```text
Use case: illustration-story
Asset type: one square museum artwork atlas for a digital anime gallery. Make a very high resolution 1:1 image, ideally 3072 by 3072, neatly divided EDGE TO EDGE into a perfect strictly aligned 3 by 3 CONTACT SHEET OF NINE SQUARE PAINTINGS. The result is a square, three even columns each one third the width and three even rows each one third the height. Each individual panel must be square, full bleed. NO gutters, borders, margins, grid lines, text, numerals, labels, lettering, signatures, watermarks, brands, or logos anywhere. Each of the nine images is a complete independent artwork with its own composition, crop, palette and background. Stop each picture precisely at the boundaries with its neighbours. Give every single square an unforgettable and beautifully composed focal point that reads even at thumbnail scale. Detail the eyes especially. Vary each character's features, silhouette, expression and body language. These are all new original anime characters, no existing IP, no famous character likenesses.
Neon Circuit. Nine cinematic cyberpunk anime paintings. Dynamic hand-inked manga linework, 1990s anime celluloid motifs, bold glossy mecha details, luminous hues of cyan, violet, scarlet and amber next to deep blacks, puddle reflections and neon rim highlights. No writing or signage. Striking original character designs.
Row 1 left to right: deck mechanic with a shaved-side blue haircut and a yellow visor, reflected city glow on her face. A towering orange industrial two-legged robot playing with an umbrella under night rain in an alley, full robot visible. Young man opening the mouth of a tiny mechanical koi with a tool, workshop full of warm lamps.
Row 2: close-up of a black cybernetic cat with vivid blue eyes and glowing whiskers on a rooftop. Fierce young woman with purple braids holding a magenta motorcycle helmet beside her futuristic bike. Close-up profile of a square-jawed pilot within a sleek glass cockpit with green HUD arcs reflected across his cheeks.
Row 3: midnight violet bullet train racing along a slim elevated rail between skyscrapers. Round yellow humanoid robot in a crowded night market carrying two bowls of steaming noodles. Front closeup of copper-armoured red-haired female soldier with a translucent aqua mechanical butterfly landed on her nose.
```

</details>

### Bloom

Master sheet 1254 × 1254 pixels. SHA-256 `a4cc01a935a124cf2f6b4a39d9b82b8501180a9929e7624ba144267c287eca22`.

| ID | Title | Cell | X | Y | Edge | SHA-256 of game WebP |
|---|---|---:|---:|---:|---:|---|
| 24 | Lavender Weather | 1 | 8 | 7 | 402 | `b2949f000aed3711772a940ede5138032bb3ffca8b625e390c5fa6e8367fdd6b` |
| 25 | A Blush of Peach | 2 | 425 | 7 | 403 | `198f10d9030b671195a6ddeff8bae3ca9979e502bea7f2130ad7a33583d696f2` |
| 26 | Under One Roof | 3 | 844 | 7 | 402 | `1e889b6e79b58a08bb19c33a381eb2f92c97d839b354e6ddabb9dd9b219af829` |
| 27 | Held to the Light | 4 | 7 | 423 | 404 | `1ddd0278be0d43c2d2390857d845895f1561e2d5911b7a73091f2267edc9fc40` |
| 28 | Encore in Pink | 5 | 425 | 424 | 404 | `a5d6cd12bd9d2299b20baacf6b5eaf943ebc9f9517f46ac050040069f3c5f42b` |
| 29 | A Little Louder | 6 | 843 | 423 | 404 | `c87ada3a46518be2b995e0b37a2141c6c693f761aa6ff8e3d725f9d110444628` |
| 30 | Summer by the Armful | 8 | 425 | 842 | 404 | `0949dac7804e829cd1948a4bb548f2c5b0d493062a5cd77da7e8bcf7545d31ba` |
| 31 | The Next Tram | 9 | 843 | 842 | 404 | `1fba867c003caa21ad459583e624c3a7b1372ef43d08cc7b651152ea0ed4bc53` |

<details><summary>ImageGen prompt for Bloom</summary>

```text
Use case: illustration-story
Asset type: one square museum artwork atlas for a digital anime gallery. Make a very high resolution 1:1 image, ideally 3072 by 3072, neatly divided EDGE TO EDGE into a perfect strictly aligned 3 by 3 CONTACT SHEET OF NINE SQUARE PAINTINGS. The result is a square, three even columns each one third the width and three even rows each one third the height. Each individual panel must be square, full bleed. NO gutters, borders, margins, grid lines, text, numerals, labels, lettering, signatures, watermarks, brands, or logos anywhere. Each of the nine images is a complete independent artwork with its own composition, crop, palette and background. Stop each picture precisely at the boundaries with its neighbours. Give every single square an unforgettable and beautifully composed focal point that reads even at thumbnail scale. Detail the eyes especially. Vary each character's features, silhouette, expression and body language. These are all new original anime characters, no existing IP, no famous character likenesses.
Bloom. An original shoujo romance anthology. Gorgeous hand-painted springtime watercolours on pale hot-pressed paper, expressive fine ink linework, light-filled detailed eyes, delicate faces of young adults, wind-swept hair, soft floral detail, wistful stories, lovely pastel colours, small glints of sunlight. Lushly composed like cover art, no typography.
Row 1 left to right: a laughing young woman with a straw boater hat and long brown hair among lavender fields. Blushing young man with pale freckles and soft peach waves wearing a cream jumper, framed in white camellias. Two young women in raincoats seen from behind sharing a red umbrella on a lilac hydrangea path.
Row 2: young woman with dark blue hair and round wire glasses reading a letter softly illuminated by a rose window. Ice-blue haired young violinist playing under pink cherry blossoms. A woman with softly curled red hair holding a tiny sleeping grey kitten close to her cheek by a window of hanging wisteria.
Row 3: girl with a long black braid in profile with white waterlilies on a summer pond behind her. Young adult man with golden-brown curls and round glasses at a flower stall carrying an armful of sunflowers. Quiet couple in light coats at a seaside tram stop, pink petals falling and a blue ocean in the distance.
```

</details>

### Midnight Ink

Master sheet 1254 × 1254 pixels. SHA-256 `0f31f63966011cbfc12ff2ca56240039148906af5a13c4ac0d775031e0b6f8be`.

| ID | Title | Cell | X | Y | Edge | SHA-256 of game WebP |
|---|---|---:|---:|---:|---:|---|
| 32 | Rain on Glass | 1 | 7 | 7 | 403 | `838a579e63a1fe96e10e5e0c66327e65c3778ebd7bbd3d36d63247bcab4cabb2` |
| 33 | A Second Moon | 2 | 424 | 7 | 404 | `f2dba133bfb99eca8a1b6dea0178f0061c8ac867a623e0067d2b2658da4d040e` |
| 34 | Rooftop Wind | 3 | 842 | 7 | 404 | `891ecb6379d57f09657054abc9b6e350e9bbf76504c55b020bb4523cef53fd9e` |
| 35 | Two Sets of Tracks | 4 | 7 | 425 | 403 | `90d713d143fe844f1bddcaec8919a02c77b19b9fee8f89a9f5583cab2462e2a3` |
| 36 | Borrowed Seconds | 5 | 424 | 425 | 403 | `e73436d6d38cbb7bb08236f7e4f81ed921b78e3c76eacf0341eacb9463522de6` |
| 37 | Nine Wishes | 6 | 842 | 425 | 404 | `6c95692316981d261b5cd05c41162691835e38adf497c215b4843fbe9e5e2eec` |
| 38 | Bamboo Passage | 7 | 7 | 843 | 403 | `c62a70feb17796e53cd5b4fd4dfa348151ba1ad975a1ef003babdcef0c3e605d` |
| 39 | The Tunnel Breathes | 9 | 844 | 843 | 403 | `026a4c27318fa97e36970e343a1adbbbb3c70760ba353eb736eefdf492d06a51` |

<details><summary>ImageGen prompt for Midnight Ink</summary>

```text
Use case: illustration-story
Asset type: one square museum artwork atlas for a digital anime gallery. Make a very high resolution 1:1 image, ideally 3072 by 3072, neatly divided EDGE TO EDGE into a perfect strictly aligned 3 by 3 CONTACT SHEET OF NINE SQUARE PAINTINGS. The result is a square, three even columns each one third the width and three even rows each one third the height. Each individual panel must be square, full bleed. NO gutters, borders, margins, grid lines, text, numerals, labels, lettering, signatures, watermarks, brands, or logos anywhere. Each of the nine images is a complete independent artwork with its own composition, crop, palette and background. Stop each picture precisely at the boundaries with its neighbours. Give every single square an unforgettable and beautifully composed focal point that reads even at thumbnail scale. Detail the eyes especially. Vary each character's features, silhouette, expression and body language. These are all new original anime characters, no existing IP, no famous character likenesses.
Midnight Ink. Nine powerful monochrome BLACK AND WHITE ONLY panels for an original literary manga anthology. Expert G-pen strokes, heavy spot blacks, fine engraved crosshatching, expressive eyes, sparkling highlights and confident screen tones. Make the dark and light values unmistakable, each square a unique fully finished art print. No colour at all, no writing, no sound effects, no speech bubbles.
Row 1 left to right: profile of a raven-haired young adult woman in dark trenchcoat holding a clear umbrella in strong night rain. A white barn owl sweeps out of its shadow at a round moon above a forest. Tight low-angle close-up of a determined dishevelled young man, white windblown scarf and dark rooftops behind him.
Row 2: wide view of a girl and a tiny dog crossing a vast arched bridge through snow. Close portrait of an elderly master watchmaker with deep lines and a loupe over one eye, gears in background. A single black cat silhouetted on a ceramics roof under an enormous sparkling meteor shower.
Row 3: a crowded forest of bamboo with a single wandering swordswoman in straw cape walking away. Freckled face of a young man with dark curly hair leaning his cheek against the window of the night bus, quiet reflections on the glass. A fantastical steam locomotive rushing out of a tunnel straight toward the viewer, clouds of white smoke billowing.
```

</details>

### Little Wonders

Master sheet 1254 × 1254 pixels. SHA-256 `920b25b0e06ca10a7347fbff253c26cb8038cabb9a5e0874aa9af66711b2ea67`.

| ID | Title | Cell | X | Y | Edge | SHA-256 of game WebP |
|---|---|---:|---:|---:|---:|---|
| 40 | First Loaf | 1 | 7 | 7 | 403 | `926d5373c106865a7fa899f5da721157873dbb9662c8fb994064b3e7c43f74b2` |
| 41 | A Pinch of Autumn | 2 | 425 | 7 | 403 | `3b58076558e231072b8216a18537b62eb88e9cd2121ed85faba2d42954d4fb4e` |
| 42 | Apple Air | 3 | 844 | 7 | 403 | `9fd6c9c08f491f4305735154c89271b22666128df9d51fac0885d68fdea50172` |
| 43 | A Gentle Shower | 4 | 7 | 424 | 403 | `c2c8aa9263ee6a6a0c722c3b7a57dddfd41871e866ca808c1cb6fee7ae944875` |
| 44 | One More Page | 5 | 424 | 424 | 405 | `00f1d844d78d3cf1b103beb9104c3e70772700e053550f7912f30dd78ca9cc26` |
| 45 | Puddle Ferry | 6 | 844 | 424 | 403 | `715d54950ed0f859e2fa953d041bf4b6da00ad8d9534978386aa535f4a192211` |
| 46 | Petal Post | 8 | 425 | 843 | 404 | `162c75226035589799305ad838e8b145261342cf51e38352e955447cc1bc3a3f` |
| 47 | Sleepy Tea | 9 | 844 | 843 | 403 | `dcac27f518cd977e8469d39f0a064dd3159734ce2d67189b37e45f333a55e546` |

<details><summary>ImageGen prompt for Little Wonders</summary>

```text
Use case: illustration-story
Asset type: one square museum artwork atlas for a digital anime gallery. Make a very high resolution 1:1 image, ideally 3072 by 3072, neatly divided EDGE TO EDGE into a perfect strictly aligned 3 by 3 CONTACT SHEET OF NINE SQUARE PAINTINGS. The result is a square, three even columns each one third the width and three even rows each one third the height. Each individual panel must be square, full bleed. NO gutters, borders, margins, grid lines, text, numerals, labels, lettering, signatures, watermarks, brands, or logos anywhere. Each of the nine images is a complete independent artwork with its own composition, crop, palette and background. Stop each picture precisely at the boundaries with its neighbours. Give every single square an unforgettable and beautifully composed focal point that reads even at thumbnail scale. Detail the eyes especially. Vary each character's features, silhouette, expression and body language. These are all new original anime characters, no existing IP, no famous character likenesses.
Little Wonders. Nine cozy adorable Japanese chibi storybook paintings. Hand drawn pencil edges, velvety gouache and coloured-pencil texture, luminous golden windows, bold pastel colours with deep warm shadows. Tiny round stylized characters with enormous sparkling eyes, blushing cheeks and chunky silhouettes, like an artisan's treasured illustrated postcards. Each is a complete whimsical setting with a big clear subject. No text in the art.
Row 1 left to right: fluffy corgi in a baker hat proudly showing a huge fresh loaf, tiny bakery. Round chibi witch with a lavender pointed hat drinking soup from an oversized pumpkin in autumn leaves. A cream bunny wrapped in a green scarf riding in a red apple shaped balloon among candy clouds.
Row 2: tiny dark-haired chibi gardener in a sunflower hat watering a sleepy walking mushroom. A plump little red panda in striped pyjamas cuddled inside a moon-shaped reading nook holding a tiny book. A chibi boy with mint hair in yellow raincoat sailing a paper boat on a puddle beside a friendly giant frog.
Row 3: little plump blue penguin serving strawberry shaved ice at a beach stall. Tanuki postal worker in a navy cap carrying a stack of pastel envelopes under a pink cherry tree. Round black kitten sleeping inside a teacup while golden stars float over a gingham table.
```

</details>
