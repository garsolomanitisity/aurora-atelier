# Aurora 5 · Crash edition

[Download this fork](https://github.com/garsolomanitisity/aurora-atelier/archive/refs/heads/main.zip), extract the entire ZIP and open **Aurora.html** in a desktop browser with WebGL 2. The standalone Play Atelier.html and links in the original guide below still run the original game. Run `node bundle.cjs` to rebuild the standalone version locally.

Solid impacts crush panels earlier and hard side hits can roll the car. At 21 m/s equivalent impact speed the car loses power. At 31 m/s the driver is declared dead. These are arcade thresholds based on contact speed, with a discount for landings. Speedometer readings alone do not determine the outcome. Cones and other soft props are exempt.

Press **R** to recover in free drive or restart a wrecked run. On-the-spot repairs cannot revive a wreck.

---

<a href="https://thefuturrjfhejh.github.io/aurora-atelier/"><img src="media/cover.png" width="100%" alt="Aurora 5 · Atelier — the Vela R at Costa di Sole, by sad albert"></a>

<div align="center">

**[▶  Play in browser](https://thefuturrjfhejh.github.io/aurora-atelier/Aurora.html)　 · 　[Watch both films](https://thefuturrjfhejh.github.io/aurora-atelier/#screen)　 · 　[Download offline](https://github.com/thefuturrjfhejh/aurora-atelier/releases/latest)　 · 　[Driver’s guide](https://thefuturrjfhejh.github.io/aurora-atelier/)**

</div>

# Aurora 5　/　Atelier

An original coastal driving game by **sad albert**, built with OpenAI Codex. Follow the sea road through Porto Rosa, chase a ghost up the mountain pass or line up a barrel roll at Volare. The engine sound comes from a synthesizer that follows the car all the way from idle to the limiter.

**Desktop · WebGL 2 · Keyboard or controller · Single player**

<a href="https://thefuturrjfhejh.github.io/aurora-atelier/#screen"><img src="media/Spirale.jpg" width="49%" alt="Spirale barrel roll at the Volare stunt park"></a>
<a href="https://thefuturrjfhejh.github.io/aurora-atelier/#routes"><img src="media/Luna.jpg" width="49%" alt="Night drive under the lights of Porto Rosa"></a>

### Your first minute

| Take a drive | Try this |
| --- | --- |
| **Riviera** | Hold **W** straight through the opening ramp. Brake with **S** on landing. **Enter** plays your highlight. |
| **Spirale** | Press **Shift + 6**, then hold **W**. One wheel rides the raised lip. Watch the horizon. |
| **Costa di Sole** | Press **T**, then **O** for wet roads. **Shift + C** puts you in the cockpit. **Tab** opens the map. |
| **Atelier** | Press **Home** to explore the garage. Pick a car and paint, inspect the engine or study a dent before repairing it. |

Use **A / D** to steer, **R** to recover and **Esc** to pause. On the road, **G** changes presets and **P** saves a clean PNG. [Full controls](Controls.md)

<a href="https://thefuturrjfhejh.github.io/aurora-atelier/#studio"><img src="media/Cabin.jpg" width="49%" alt="Driver instruments and steering wheel"></a>
<a href="https://thefuturrjfhejh.github.io/aurora-atelier/#studio"><img src="media/Powertrain.jpg" width="49%" alt="Engine bay underneath the raised rear cover"></a>

### Two films, one game

[**Atelier cut**](https://thefuturrjfhejh.github.io/aurora-atelier/#screen)　/　A 32.5-second montage of scripted drives, cockpit views and in-engine slow motion with synthesized audio.

[**Spirale in real time**](https://thefuturrjfhejh.github.io/aurora-atelier/?film=spirale#screen)　/　One continuous jump with the HUD, original frame timing and live game sound. Both films use the earlier lighting pass. [Drag across five scenes to see the Photo update](https://thefuturrjfhejh.github.io/aurora-atelier/Photo.html).

### Running offline

Download [**Aurora-5-Atelier.html**](https://github.com/thefuturrjfhejh/aurora-atelier/releases/download/v5.1.0/Aurora-5-Atelier.html) and open it in a hardware-accelerated desktop browser. The HTML contains the whole playable game. For the films, guide and Windows launcher, extract the [complete player pack](https://github.com/thefuturrjfhejh/aurora-atelier/releases/download/v5.1.0/Aurora-5-Atelier.zip) first. Your records and settings stay in your browser.

### Under the bodywork

The three cars share **14 connected roads** and **12.17 km** of road centreline. The Vela’s shape keys drive panel damage. A vertex shader adjusts reflections as the body folds. [Read the shader study](BENDING.md) or [compare an impact](https://thefuturrjfhejh.github.io/aurora-atelier/#contact).

<a href="https://thefuturrjfhejh.github.io/aurora-atelier/Photo.html"><img src="media/Photo-Costa.jpg" width="100%" alt="New Photo lighting on the road overlooking the Mediterranean"></a>

Start with **Coast** for smoother play. **Photo** raises the reflection resolution and aims for 60 FPS. Short adaptive Photo runs on Intel UHD graphics averaged **41.92–57.06 FPS** across scenes, including resolution changes. Some frames took over 100 ms. [Inspect the frame times](https://thefuturrjfhejh.github.io/aurora-atelier/#timing) · [Measurement notes](PERFORMANCE.md)

---

[Build from source](DEVELOPMENT.md)　·　[Engineering journal](JOURNAL.md)　·　[Asset credits and third-party licenses](CREDITS.md)
