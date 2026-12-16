# Atelier · Engineering journal

### How much of the frame rate was the limiter?

I took the same Flyover approach three times with the audio context active. The starting point was the old renderer with only the Photo cap and its help text changed. Each result comes from one short scripted window.

| Configuration | Render size | Average FPS |
| --- | --- | ---: |
| Original lighting with 60 FPS target | Fixed 1080p | 43.95 |
| New lighting with 60 FPS target | Fixed 1080p | 41.26 |
| New lighting with adaptive resolution | 1080p → 900p | 49.49 |

The new lighting costs about 6% in this pair of fixed-size runs. The sample is too short to establish a stable difference. Adaptive resolution trades pixels for smoother motion. Saving a picture temporarily restores the full render scale and then returns to the driving size.

### Where the reflections come from

A fixed highlight on the body used to stay conspicuous even when the car moved into shade. The clear coat now reflects a rolling capture of the scenery. Photo uses 256 pixels along each cube face, Vista 192 and the lower presets 128. Spreading the captures over time saves work and can show stale scenery in a fast turn. [Compare the two lighting passes](https://thefuturrjfhejh.github.io/aurora-atelier/Photo.html).

### What stayed out of the live pass

In a development test the 95th percentile interval rose from 34.6 to 39.1 ms after adding local contact shading. The extra samples stayed in exterior still capture. The glow and sunlight passes run at one sixth of the width and height. The runway also revealed a shader compilation error where a shared value had accidentally been put behind the lane-marking switch. Moving that calculation restored the separate runway variant.

### What a crash costs

The Vela’s dent zones are authored in Blender. Rebuilding every normal on the CPU would stall drawing. The model compiler stores how each vertex responds to its local panel movement, and the shader evaluates those coefficients as the panel bends. [Read the measurements and limits](BENDING.md).

Aurora uses a compact world, shaped panel deformation, screen-space lighting and cutout vegetation. Severe impacts can still clip. The [12 driving samples](PERFORMANCE.md) are brief browser tests. They establish neither thermal headroom nor sustained performance.
