# Skitterling GPU animation test

Experimental build 1.0.8 uses a vertex shader to pose Skitterlings drawn by the wildlife system. The reference build is 1.0.7 with the same JSON models. Only the CPU path is used for Skitterlings attached to soldiers in faction battles.

We replayed the opening attack in six separate Dropnauts sessions on Windows build `0.1.0+20261219.0438.0bd3b852` with an RTX 4070 SUPER. Each run restored a separate copy of the same Eldeth I checkpoint from Slot 7, reset the outpost assault, applied the game's Ironclad preset and ran at 4× with orbital raids enabled. We kept the same six soldiers, weapons, window size (1600 × 900) and camera. Every run spawned 760 Skitterlings. Sight and combat determined how many were visible.

## Live results

An isolated test script timed the interval between consecutive wildlife draw calls for the first ten simulation seconds after the wave arrived. The frame counter agreed with the number of intervals. The CPU column measures the time in the Skitterling rig's `flush()`, including preparation and submission of instance data. It excludes execution on the graphics card. The last column counts soldiers still standing when the measurement stopped.

| Run | FPS | Mean CPU per frame | Mean visible | Squad up |
| --- | ---: | ---: | ---: | ---: |
| CPU 1 | 24.58 | 2.05 ms | 403 | 5 |
| GPU 1 | 29.14 | 0.18 ms | 439 | 4 |
| CPU 2 | 30.40 | 2.23 ms | 434 | 2 |
| GPU 2 | 27.22 | 0.16 ms | 386 | 5 |
| CPU 3 | 27.00 | 2.25 ms | 464 | 2 |
| GPU 3 | 30.16 | 0.15 ms | 386 | 5 |

Mean run FPS increased from 27.33 to 28.84 (5.5%). Across frames with at least 500 visible Skitterlings, mean CPU preparation fell from 2.86 to 0.20 ms (100 CPU frames and 91 GPU frames). The 95th percentile frame interval across all samples rose from 59.6 to 74.3 ms. Both paths had stalls when the wave arrived. These were short runs with variable combat and visibility. They show less CPU work and provide a rough FPS estimate. They cannot establish a consistent improvement in frame pacing or any change in combat balance.

## Checks

- An isolated WebGL2 transform feedback check compared all 12 joint transforms in five poses against the CPU animation. Maximum absolute difference was below 0.000001. Two checks passed after timing stopped.
- With all 760 scouts visible, the installed Three.js geometry tests counted 668,800 triangles on both paths. The GPU path uses one mesh batch per pass for their bodies and 69,920 bytes of dynamic instance data. The reference uses six and 1,702,400 bytes. Health strips are separate.
- `node test-voraxis-models.mjs` checks the geometry, artist edits, palette, shader hooks, fog, deaths, growth, disposal and CPU fallback. `node bench-voraxis-models.mjs` measures CPU preparation only.
- The shader uses private rendering hooks on Three.js r170. Other game builds, other graphics cards and live co-op remain unverified. No testing scripts or saves are included in the player ZIP.
