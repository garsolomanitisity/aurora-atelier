# Aurora 5 · Atelier · Credits

Aurora’s Vela S and Vela R were modeled locally with scripts in Blender 5.2.1 LTS. The scripts that generate the editable master, shape keys, materials, glass, engine bay, driver, wheels, compact exporter and baked occlusion are part of this project. The geometry inside the offline game is rendered by WebGL 2.

The setting, course layout, Vela S and R, Nerea GT, body curves, wheels, street furniture, buildings, sails, signage, driver interface, handling, shader code, engine cycle and effects are original work for this project. No racing franchise files, commercial car models, branded liveries, stock engine sounds or music are included.

This edition builds on Aurora 4 / Volare. The Volare venue, ramps, gate art, painted asphalt, Vela bodywork and race trim, Vela team car simplifications, Salone garage, steering wheel, wipe pattern, flight and contact simulation, replay direction, impact voices and the barrel roll were made for Aurora. The race numbers and badges are original. The player car, traffic and airborne stunts are drawn by the game.

## Third-party code

[Three.js r160, npm 0.160.1](https://www.npmjs.com/package/three/v/0.160.1) is vendored in src/three.min.js with the [MIT license](src/LICENSE-three.txt). Copyright 2010–2023 Three.js authors. The game loads the local copy. Browser APIs handle graphics, input, storage and audio. Building the game uses Node.js. Rebuilding the Vela also uses Blender. These tools are not shipped as part of the game.

## Photography

All photography and scanned materials in the game come from [Poly Haven](https://polyhaven.com/license) under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Source metadata and download checksums were obtained through its API. Credits are provided for provenance. These credits imply no endorsement.

| Packed key | Source | Creator credits and use |
| --- | --- | --- |
| cloud | [Kloppenheim 06 Pure Sky](https://polyhaven.com/a/kloppenheim_06_puresky) | Greg Zaal, sky edits by Jarod Guest. 4K HDR tonemapped to JPEG for daylight and reflection samples. |
| road | [Aerial Asphalt 01](https://polyhaven.com/a/aerial_asphalt_01) | Rob Tuytel. Includes 2K colour, normal, roughness and displacement data for the BC3 surfaces. |
| scrub | [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock) | Rob Tuytel. Hillside ground cover. |
| stone | [Rock Face 03](https://polyhaven.com/a/rock_face_03) | Dario Barresi, photography. Rico Cilliers, processing. Cliffs and boulders. |
| wall | [Stone Wall 02](https://polyhaven.com/a/stone_wall_02) | Charlotte Baglioni, photography. Dario Barresi, processing. Paving, stonework and tunnel. |
| tile | [Roof Tiles 14](https://polyhaven.com/a/roof_tiles_14) | Rob Tuytel. Tinted roof surfaces. |
| grass | [Grass Path 2](https://polyhaven.com/a/grass_path_2) | Rob Tuytel. Gravel and verge detail. |
| day | [Kloofendal 38d Partly Cloudy](https://polyhaven.com/a/kloofendal_38d_partly_cloudy_puresky) | Greg Zaal, original. Jarod Guest, sky edits. Midday panorama. |
| light | [Wasteland Clouds](https://polyhaven.com/a/wasteland_clouds_puresky) | Sergej Majboroda, original. Jarod Guest, sky edits. Break in the cloud. |
| squall | [Kloofendal Overcast](https://polyhaven.com/a/kloofendal_overcast_puresky) | Greg Zaal. Rainy conditions. |
| dusk | [Belfast Sunset](https://polyhaven.com/a/belfast_sunset_puresky) | Dimitrios Savva, photography. Greg Zaal, processing. Jarod Guest, sky edits. Blue hour. |
| night | [Qwantani Moonrise](https://polyhaven.com/a/qwantani_moonrise_puresky) | Greg Zaal, photography. Jarod Guest, processing. Moonlit sky. |

The 1K diffuse maps were transcoded to WebP. Other skies and materials were auditioned and left out of the release. The two vegetation atlases, trees and garden, were made for Aurora with OpenAI image generation. See [the prompts and process](assets/ART.md). They are stored in the game as WebP with alpha and used on instanced geometry. All other texture work is procedural, including the facade, shop windows, instruments, plates and signs.

## Original audio and footage

The engine pressure pulses, intake voices, transmission, road, weather, collision sounds and echoes are synthesized for Aurora. The fast-start cache contains only waveforms computed from these sources. Showcase frames come from the local game. Scripted inputs drive the vehicle simulation. Some shots use the game’s own highlight camera and variable replay rate. The uninterrupted clip records a live drive. Edited sequences can use fixed-step capture and an offline Web Audio mix from the same game state. There is no generative driving footage, external music or recorded engine soundtrack.
