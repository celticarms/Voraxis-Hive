# Eldeth swarm performance and health bars

We compared the experimental 1.0.9 build to 1.0.8 on the Windows game build `0.1.0+20261219.0438.0bd3b852` with an RTX 4070 SUPER. Both builds used GPU animation. We launched six separate sessions, alternating versions. Each restored a copy of the same Slot 7 Eldeth I checkpoint, reset the opening assault and used the game's Ironclad preset at 4× with orbital raids enabled. All six spawned 760 Skitterlings. We kept the original squad, gear, window size and starting camera. The campaign feed interrupted the first baseline before the timed window. It was closed without making a colony decision.

We measured the first ten game seconds after spawning, roughly 2.5 seconds of play per session. A separate test mod counted renderer calls, navigation requests including retries, and frame intervals between consecutive Skitterling draws. The elapsed game frame counts matched the sampled intervals. Profiling adds overhead, so compare the versions within this table. Combat, numbers in sight and timing varied.

| Build and run | FPS | Draw calls per frame | Path requests | Peak visible scouts | Squad standing |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1.0.8 A | 21.20 | 1,026 | 29,358 | 653 | 2/6 |
| 1.0.9 A | 27.65 | 287 | 22,749 | 665 | 1/6 |
| 1.0.8 B | 22.51 | 1,031 | 28,493 | 641 | 4/6 |
| 1.0.9 B | 33.17 | 302 | 22,075 | 699 | 0/6 |
| 1.0.8 C | 29.95 | 1,145 | 28,018 | 682 | 5/6 |
| 1.0.9 C | 31.18 | 296 | 21,691 | 726 | 3/6 |

## Interpretation

- Mean run FPS rose from 24.55 to 30.67, about 25%. The 95th percentile frame interval across samples fell from 72.2 to 64.3 ms. Hitches still occurred, including a 199 ms frame.
- Average renderer calls fell from 1,067 to 295 per frame. The HUD now draws only eligible bars. Army and drone health bars already have native owners. Wildlife uses the enemy bar painter and checks the game's Auto or Always setting.
- Whole-game navigation requests dropped from 28,623 to 22,172 per run. The measured time inside `findPath` fell from 45.4 to 38.7 ms per run. Total time inside the native wildlife update averaged 396.5 and 394.9 ms respectively, essentially unchanged. These timings cover portions of the simulation. The direct route check runs separately in the Hive system. We did not isolate each change's contribution to FPS.
- Every optimized run ended with fewer soldiers up than its corresponding baseline. The direct route shortcut can get scouts into contact sooner. These short encounters suggest a balance risk and cannot predict a full battle. Health, damage, speed, spawning and the number of creatures were unchanged.

## Checks and limitations

`node test-voraxis-swarm.mjs` checks hover, recent damage, selected targets, crowding, fog and the handling of blocked, weighted, stale and cross-section routes. The final in-game run used Auto and showed a wounded scout at about 2 of 12 HP. A separate check using the installed native painter confirmed the hostile colour, 16-pixel width and quarter marks. Other game builds and live co-op remain untested. The HUD helpers and deferred path request fields are private game internals. No test observers, logs or saves ship in the ZIP.
