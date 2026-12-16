# Build Aurora

The playable build needs a desktop browser with WebGL 2 and graphics acceleration. The game has no account system or server dependency. Open **Aurora.html** for the individual scripts or **Play Atelier.html** for the bundled game. The interactive guide is **index.html**.

### Rebuild the standalone file

Use a recent Node.js release from the repository root. The release was built with Node 24. Dependencies are already in the repository.

```sh
node bundle.cjs
node lab/version.cjs
```

The first command rewrites Play Atelier.html from the script list in Aurora.html and appends the license and attribution text. The second prints its SHA-256. Keep script order intact.

### Find your way around

| Area | Start here |
| --- | --- |
| Frame scheduler and screenshots | [game.js](src/game.js) |
| World, visibility and lighting | [render.js](src/render.js) · [reflections.js](src/reflections.js) · [finish.js](src/finish.js) |
| Handling and contact | [physics.js](src/physics.js) · [impacts.js](src/impacts.js) |
| Sound and replay | [audio.js](src/audio.js) · [replay.js](src/replay.js) |
| Vehicle authoring | [Blender build script](workshop/build.py) · [compact exporter](workshop/write.py) |
| Test data | [Frame intervals](docs/stints.json) · [protocol](PERFORMANCE.md) |

### Optional Vela rebuild

The packed game assets are ready to use. The workshop scripts generate the editable Blender master locally. Back up any changes before rebuilding. This replaces the generated model and packed outputs. In PowerShell on Windows with Blender 5.2 installed in its default location, run these one at a time.

```powershell
./workshop/model.ps1 -Final
node workshop/caliper.cjs
node workshop/visibility.cjs
node --max-old-space-size=192 workshop/fold.cjs --check
node bundle.cjs
```

The Blender wrapper limits worker threads and checks available memory. After editing, inspect the doors and suspension, drive the opening jump and try the Prova impact. Review both the original drive and its replay. The public repository includes the game, model generator and curated results. The original capture harness and raw development traces are excluded.
