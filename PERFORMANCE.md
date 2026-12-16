# Frame times · Aurora 5

The Photo update raises its frame limit from 30 to 60 FPS. Use Coast for a smoother first drive. [Explore frame times](https://thefuturrjfhejh.github.io/aurora-atelier/#timing) or inspect the [intervals in milliseconds](docs/stints.json).

| Scene | Preset | Render size, start → end | FPS | p95 ms | Worst¹ ms | Worst² ms | >33.34 ms² |
| :-- | :-- | :-- | --: | --: | --: | --: | --: |
| Flyover | Eco | 960 × 540 | 30.08 | 35.3 | 39.9 | 39.5 | 51 / 107 |
| Flyover | Coast | 1280 × 720 | 59.06 | 23.0 | 31.1 | 26.8 | 0 / 209 |
| Flyover | Vista | 1600 × 900 → 1464 × 824 | 54.05 | 27.3 | 53.9 | 53.9 | 3 / 189 |
| Flyover | Photo | 1920 × 1080 → 1600 × 900 | 49.49 | 34.8 | 95.5 | 95.5 | 9 / 173 |
| Flyover fixed | Photo | 1920 × 1080 | 41.26 | 39.2 | 118.2 | 70.3 | 20 / 148 |
| Sunlit coast | Photo | 1920 × 1080 → 1600 × 900 | 57.06 | 25.2 | 64.3 | 64.3 | 3 / 196 |
| Luna village | Photo | 1920 × 1080 → 1600 × 900 | 44.17 | 36.3 | 114.2 | 105.6 | 15 / 154 |
| Rain · chase | Photo | 1920 × 1080 → 1600 × 900 | 41.92 | 37.7 | 130.8 | 100.0 | 18 / 146 |
| Rain · driver | Photo | 1920 × 1080 → 1600 × 900 | 44.08 | 34.9 | 138.5 | 123.5 | 9 / 154 |
| Domino | Photo | 1920 × 1080 → 1600 × 900 | 53.28 | 30.1 | 73.7 | 73.7 | 4 / 183 |
| Spirale | Photo | 1920 × 1080 → 1600 × 900 | 54.14 | 31.2 | 58.3 | 58.3 | 8 / 185 |
| Prova | Photo | 1920 × 1080 → 1600 × 900 | 51.72 | 29.0 | 86.4 | 80.7 | 5 / 179 |

Each row is a single short scripted drive on Intel UHD integrated graphics with WebGL 2, a 1080p viewport and an active Web Audio context. Headless Chromium ran the gameplay scheduler and HUD. Fixed disables resolution scaling. The other rows use adaptive resolution. No two drives prove a sustained frame rate. Driver version, memory pressure, window size and sustained heat all matter.

¹ Includes the final single-pixel GPU readback to finish queued work. FPS is total frames divided by elapsed time. The 95th percentile shows the slow end of the frame distribution.

² Excludes only the last interval. The count includes pauses while render size changes. Some of the largest gaps are noticeable in play. The two gameplay films are from the earlier lighting pass and are separate from these measurements.
