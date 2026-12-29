# Visual references and technique

## Reference study

- [3D anime world, Gojo Saturo 3D anime drawing](https://www.youtube.com/shorts/YBKCrkxzwtg). The ten-second Short shows a pencil working around the hair of a large monochrome anime portrait. In the sampled frames, light lines on white paper contrast with darker graphite shading. This informed the separate pencil studies. The 3D emergence in Paperlight is a new game mechanic. The reference character, video, frames and audio are excluded.
- [VRM MToon shader guide](https://vrm.dev/en/univrm/shaders/shader_mtoon/). The guide describes how the light and shade colours combine, with separate control of outlines and shadow strength. In `src/actors.js`, the colour shader mixes two lighting bands, keeps the face readable and draws bright rims. A second, expanded back-face pass inks silhouettes. These are custom Three.js shaders.
- [Junya C. Motomura, GuiltyGearXrd’s Art Style, GDC 2015, slides 27–29](https://media.gdcvault.com/gdc2015/presentations/Motomura_Junya_GuiltyGearXrd.pdf#page=27). The talk illustrates how deliberate pose choices and stepped animation preserve the feel of drawn animation. Here, painted eyelids and mouth shapes change in discrete steps. Characters use continuous body motion while walking and turning. No models, poses or other assets from the presentation were copied.
- [Singapore · After the Rain](https://github.com/swc927/singapore-marina-bay-tour). The Marina Bay tour workflow informed metre-based navigation, both first- and third-person cameras, reflected room geometry, offline packaging and repeatable camera checks. The game uses an original interior and an illustrated skyline. It does not model a real gallery or provide directions.

## Assets and runtime

The six named friends and their stories are original to Paperlight. The built-in ImageGen tool produced six full-colour illustrations, one sheet of six graphite studies and one skyline. The [prompt register](ART.md) lists the source of every texture. These digital images depict traditional media. No physical drawings or surveyed locations are represented as source material.

The character meshes, poses, expression maps, plants, ceiling mobiles, picture frames, wall washes, timber pattern, light shafts and particles are generated in code. The environment uses a warm afternoon palette. A low-resolution planar reflection responds to movement, while sunlight on the floor and contact shadows are approximations. The skyline is a still background mapped around the window.

The offline file includes the Three.js MIT licence and the SIL Open Font License notices for Nunito and DM Serif Display. Dependency versions are pinned in package-lock.json. No music or prerecorded speech is embedded.
