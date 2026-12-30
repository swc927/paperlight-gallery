# Visual references and technique

## Reference study

- [3D anime world, Gojo Saturo 3D anime drawing](https://www.youtube.com/shorts/YBKCrkxzwtg). The ten-second Short shows a pencil working around the hair of a large monochrome anime portrait. In the sampled frames, light lines on white paper contrast with darker graphite shading. This informed the separate pencil studies. The 3D emergence in Paperlight is a new game mechanic. The reference character, video, frames and audio are excluded.
- [VRM MToon shader guide](https://vrm.dev/en/univrm/shaders/shader_mtoon/). The guide describes how the light and shade colours combine, with separate control of outlines and shadow strength. In `src/actors.js`, the colour shader mixes two lighting bands, keeps the face readable and draws bright rims. A second, expanded back-face pass inks silhouettes. These are custom Three.js shaders.
- [Junya C. Motomura, GuiltyGearXrd’s Art Style, GDC 2015, slides 27–29](https://media.gdcvault.com/gdc2015/presentations/Motomura_Junya_GuiltyGearXrd.pdf#page=27). The talk illustrates how deliberate pose choices and stepped animation preserve the feel of drawn animation. In version 1.2 the jaw follows a short window of speech energy and the eyelids interpolate through each blink. Characters use continuous body motion while walking and turning. No models, poses or other assets from the presentation were copied.
- [Singapore · After the Rain](https://github.com/swc927/singapore-marina-bay-tour). The Marina Bay tour workflow informed metre-based navigation, both first- and third-person cameras, reflected room geometry, offline packaging and repeatable camera checks. The game uses an original interior and an illustrated skyline. It does not model a real gallery or provide directions.

## Portrait study

The selected Google Images illustration from Pinterest showed a blonde subject with bright blue eyes, short upper lashes, peach highlights and a blue-green ribbon. It informed the palette for Sora’s optional spring variation. No reference image was embedded. The [Anime Shading Plus eye guide](https://erichu33.github.io/ASPDocs/en/articles/eyes-anime-like-setup-guide.html) informed the separation of iris depth and surface gloss. A continuous skin profile and curved eye meshes are generated in JavaScript, with a custom shader for the iris, lids and corneal reflection.

## Assets and runtime

The six named friends and their stories are original to Paperlight. The built-in ImageGen tool produced six full-colour illustrations, one sheet of six graphite studies and one skyline. The [lobby register](ART.md) and [promenade register](WING-ART.md) record the illustrations. The Japanese streetwear wing draws inspiration from the character design discussed in [OpenSea’s Azuki interview](https://opensea.io/blog/articles/in-conversation-with-zagabond-of-azuki). Ritsu, Yan and Sae are original designs. No Azuki collection images or named characters are reproduced. These digital images depict traditional media. No physical drawings or surveyed locations are represented as source material.

The character meshes, poses, expression maps, plants, ceiling mobiles, picture frames, wall washes, timber pattern, light shafts and particles are generated in code. The environment uses a warm afternoon palette. A low-resolution planar reflection responds to movement, while sunlight on the floor and contact shadows are approximations. The skyline is a still background mapped around the window.

The offline file includes the Three.js MIT licence and the SIL Open Font License notices for Nunito and DM Serif Display. Dependency versions are pinned in package-lock.json. The game embeds six English dialogue tracks with 198 timed entries produced with OpenAI Sound from original scripts. Three original solo piano pieces made with OpenAI Sound accompany the theatre. The public display includes the 90 selected PhantaBear prints as still exhibits. The separate 3D companions are original designs. The theatre is an unofficial tribute.

## Drawing demonstrations

The replay planner uses the original Paperlight images directly. Page landmarks and guide lines were placed by visually inspecting the portraits and atlas crops. The hand and pencil are original Canvas paths. Each reconstruction draws a different set of contours and follows a local pattern of hatching strokes. Later passes place image-derived textures under the moving pencil. Neither the source illustrations nor the reference video supplied recorded strokes for these artworks. The playback illustrates one possible order.

## Collector’s theatre

[Stage design for Jay Chou’s world tour](https://artjoey.com/en/jaychou.htm) and [a Singapore concert report](https://www.citynews.sg/2010/08/01/its-chou-time/) informed the spotlight and piano motif. Three.js geometry and procedural drawings create the interior. No stage footage, recorded music, celebrity model or promotional artwork is bundled. The optional owner-supplied catalogue remains local and separate from the game’s original art.
