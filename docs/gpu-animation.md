# GPU animation in Voraxis Hive 1.0.11

The GPU now animates the ten editable JSON models, including both Broodmother forms. This work stays in the drawing code. The CPU still handles the simulation, including damage, visibility, movement, aiming and deciding when a shot is active. The orbital Spore Ark and inspection portraits are separate artwork.

The mod uses private Three.js r170 shader hooks. If the WebGL 2 renderer, relevant classes or shader entry points are missing, it selects the earlier CPU animation at setup. A driver failure after compilation starts may still require a compatibility fix. Live co-op remains untested.

## Live Eldeth comparison

![Both Broodmother forms and Skyreavers at the Eldeth landing pad](eldeth-lineup.jpg)

The smaller 1× viewing encounter above kept the creatures apart so we could check the models. The timed runs below used the full mixed swarm.

Four isolated Windows replays on Ironclad ran at 4× for 40 game seconds after a 30-second warmup. The viewport was 1584 × 891. A test observer gave six Atlas soldiers stock single-fire rifles and immunity so they could stay in the fight. The opening included 760 Skitterlings, 80 Riftclaws, 40 Hive Warriors, 32 Spinecasters, eight Siege Behemoths, both Broodmothers, 16 Skyreavers and all three rooted structures. Orbital raids stayed enabled. No raid arrived during these samples.

| Run | Build | FPS | 95th percentile frame time | Longest frame |
| --- | --- | ---: | ---: | ---: |
| 1 | 1.0.10 | 53.0 | 32.1 ms | 118.6 ms |
| 2 | 1.0.11 | 71.3 | 21.2 ms | 148.4 ms |
| 3 | 1.0.11 | 66.9 | 22.7 ms | 186.8 ms |
| 4 | 1.0.10 | 52.0 | 29.5 ms | 142.0 ms |

The mean increased from 52.5 to 69.1 FPS in this staged encounter. The two new runs still had longer worst frames. Each drew every model and its shadows, with both mother forms visible together, quills in flight and Behemoths bracing. All 14 observed Hive shader programs linked. A separate 1× viewing run confirmed the lineup on screen. With two samples per build and invulnerable troops, these results apply only to this rendering test.

## What changed

Wildlife submits one mesh per visible species. The GPU reads a small set of animation values per animal. A drone or army unit already has its own moving parent, so each of those models keeps one mesh with its own values. Both paths share the same joint math across the colour, directional shadow and point-light shadow passes. See sections 8 and 8a of [main.js](../local.voraxis/main.js) for the two implementations.

The Spinecaster calculates an aim vector once per active frame. Its quill travels independently of body recoil. A crowned mother scales up, carries the crest on the moving head and can swap other JSON parts when her form changes. Skyreavers get altitude from the drone controller. The three rooted structures pulse and collapse in place.

## Offline results

All eight Node suites passed against Windows build `0.1.0+20261219.0438.0bd3b852`. The stock CPU models also matched 1.0.10 in six poses. The checks include artist edits, slot reuse, hiding behind fog, scene teardown, fallback selection, game drone updates, army combat and campaign save migrations.

The offscreen test compiled and linked 60 shader pairs on each software renderer. These cover ten models, two ways of drawing each model and three passes. The pose test compared 1,122 joint transforms per renderer against the CPU reference, including custom Broodmother parts. It checked the matrix columns and translation before rasterization. Hidden parts were checked for zero output.

| Software renderer | Maximum absolute component error | Limit |
| --- | ---: | ---: |
| D3D11 WARP | 0.00000406 or less | 0.00002 |
| Vulkan SwiftShader | 0.001178 or less | 0.0015 |

The original 1.0.10 Skitterling shader on the same 132 samples had a maximum error of 0.00117725 on SwiftShader. The new shader matched it. Moving the quill aim calculation out of the shader brought the worst Spinecaster error on SwiftShader down from 0.00425529 to 0.00117725.

## CPU preparation benchmark

One run compared the previous CPU animation with GPU animation inputs for the same visible group of 80 Riftclaws, 40 Hive Warriors, 32 Spinecasters and 8 Siege Behemoths. This is an illustrative mix. The campaign wave definitions are unchanged.

| Across 300 frames after warmup | CPU animation | GPU animation |
| --- | ---: | ---: |
| Median CPU preparation | 0.393 ms | 0.022 ms |
| 95th percentile CPU preparation | 0.706 ms | 0.066 ms |
| Wildlife mesh batches per pass | 26 | 4 |
| Active instance bytes mid-shot | 429,056 | 15,264 |
| Triangles mid-shot | 167,808 | 167,808 |

The benchmark times preparing the animation in Node. It excludes drawing, AI, navigation, the HUD and the rest of the game. An idle Spinecaster still submits the quill triangles on the GPU path, where the shader collapses them to a point. The geometry comparison uses an active shot. This test cannot establish a frame rate gain or resolve the loading hitch.

## Repeat the checks offline

From the repository root, use Node 24 and 64-bit PowerShell 7. The renderer tests use the local Steam Chromium ANGLE libraries and a 1×1 offscreen surface. They never launch Dropnauts or use a save. The helper reads Steam's default installation path. Adjust the library directory in `tools/validate.ps1` for a custom install.

```powershell
$game = 'C:/Program Files (x86)/Steam/steamapps/common/Dropnauts/resources/app.asar'
$poses = Join-Path $env:TEMP ('voraxis-' + [guid]::NewGuid() + '.json')
node test-voraxis-gpu.mjs $game $poses
node tools/link.mjs $game
pwsh -NoProfile -File tools/validate.ps1 $poses -Backend Warp -Tolerance 0.00002
pwsh -NoProfile -File tools/validate.ps1 $poses -Backend SwiftShader -Tolerance 0.0015
node bench-voraxis-models.mjs
```

The test scripts, software renderer helpers and generated pose data stay outside the player ZIP.
