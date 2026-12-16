# Rendering a folded Vela panel

**The useful result is a better reflection on damaged paint.** A scratch is only part of a collision. A long light strip reflected in the bonnet has to bend with the folded panel. In an early version, it broke into silver triangles. The new path evaluates the local change of surface orientation in the vertex shader from data compiled alongside the Blender model. The undeformed car keeps the lighter shader.

Compare [the previous face-based shading](media/Facet.jpg) and [the current shading](media/Fold.jpg). The scene, Prova drive, camera, paint, simulated impact and steel marks are shared. The switch is in the private test harness.

## Why the calculation works

In a painted vertex's neighborhood the active displacement has three weights. The first two come from the left and right rails at that end of the car. The third comes from a door. The selector changes across the middle of the car. The build checks that a triangle crossing a selector boundary has zero offset in the affected key. A future model failing that check must split the relevant faces or change the basis.

Let the two edges of an indexed triangle be

    u = u0 + a u1 + b u2 + c u3
    v = v0 + a v1 + b v2 + c v3

The unnormalized face normal is their cross product. Expanding it gives a constant plus nine vector terms. In shader order these multiply

    a, b, c, a², b², c², ab, ac, bc

For instance, the coefficient of ab is the sum of u1 × v2 and u2 × v1. At each vertex, accumulate the ten coefficients over its incident faces. The weight of a face is its corner angle in the original mesh divided by its original double area. This keeps the weights fixed and causes a collapsing triangle’s contribution to shrink. The exactness of the expansion applies to this specific weighting.

Rotate and scale the result once per vertex so its constant term is the original smooth normal from Blender. The transform is linear, so it applies separately to all nine other coefficients. The compiler stores those terms with one shared power-of-two scale per vertex in eighth-stop increments. The shader reconstructs the scale with exp2, adds the nine contributions and normalizes the result. Nearly cancelled normals fall back to the original normal. Zero-area faces have no usable weight. Of 26,108 painted triangles, 282 in the quantized rest geometry were degenerate. Six vertices had no usable accumulated normal and keep their Blender value.

The implementation lives in [the compiler](workshop/fold.cjs), [the vertex shader](src/fold.js), [the material selection](src/impacts.js). Every change to the Blender mesh requires a fresh compile.

## Device and storage

14,510 vertices use 28 bytes each. The 27 signed normalized byte coefficients and one signed exponent occupy 406,280 bytes before compression. Deflate reduced those bytes to 136,534 before base64 in this build. The attached WebGL 2 buffer has seven four-component attributes. The isolated damaged paint program uses 15 of the Intel context’s 16 vertex input locations. Vehicle copies share the same coefficient buffer.

## Accuracy

The offline test rebuilt every deformed triangle and resummed its contribution on 16 poses. Uncompressed polynomial evaluation agreed within 0.000002°. Then WebGL 2 transform feedback captured the production paint vertex shader's output with identity transforms. It returned all 232,160 vertex samples. The maximum angular difference between actual Intel output and the software evaluation of the packed coefficients was 0.000083°.

Comparisons below use the **139,523** samples where the reference normal turned at least 1° from the original. The linear baseline adds the weighted full-key normal deltas to the original normal, then renormalizes.

| Method | Mean | Median | 95th percentile | Max | Over 5° |
| --- | ---: | ---: | ---: | ---: | ---: |
| Retain original normals | 12.849° | 7.602° | 42.585° | 171.950° | 87,223 |
| Linear normal blending | 0.976° | 0.394° | 3.768° | 142.292° | 4,158 |
| Baked quadratic, Intel readback | 0.081° | 0.047° | 0.272° | 4.724° | 0 |

Over all samples including the unchanged vertices, Intel output had a 95th percentile error of 0.216°. These are angular shading errors against a defined mesh calculation. They do not measure physical crash accuracy. A different weighting, model, set of impacts or normal-map treatment would give different errors.

## Cost

Two fresh Chrome sessions drew only the damaged paint over a 1280 × 720 target after 451 steps of the Prova approach. Each session alternated the face-derivative prototype and the baked shader over 38 paired camera positions. Each timed batch submitted eight copies of the same paint draw, then read a pixel to drain the queue. Exclude six warm-up pairs and divide by eight. The paired delta is the median of the per-pair differences.

| Session | Face derivatives | Baked | Paired delta |
| --- | ---: | ---: | ---: |
| First | 2.1250 ms | 2.2625 ms | −0.1625 ms |
| Repeat | 1.7625 ms | 1.6250 ms | −0.1500 ms |

The first pair of column medians favours the older method. Computing differences at the **same camera pose** gives a different result. The new shader was faster in 25 of 32 pairs on the first run and 30 of 32 on the repeat. Mean paired deltas were −0.086 and −0.134 ms. Some individual draws were slower. All figures include driver and readback overhead. The two tests use different baselines for different questions. The timing comparison measures the older, visibly faceted shader. The numerical comparison includes simple normal blending. The change in timing does not establish a factor of improvement for the whole game.

## Rebuilding the model

See the [model audit](workshop/fold-audit.json) and [build instructions](DEVELOPMENT.md). The readback study used a separate instrumented build. Rebuilding on another GPU may change the values.

## Context

The cross-product expansion is basic algebra. The engineering work here is in fitting this particular car's six dent zones into three local variables, maintaining the original Blender shading, packing the result and checking it on Intel hardware. I haven't established research priority. For other ways to handle lighting on deformed geometry, see [Tarini, Panozzo and Sorkine-Hornung on lighting skinned models](https://vcg.isti.cnr.it/deformFactors/deformFactors.pdf) and [Schäfer et al. on GPU mesh deformation](https://www.niessnerlab.org/papers/2014/3memory/schaefer2014memory.pdf).
