# Eldeth I rendering comparison

Voraxis Hive 1.0.10 reduces the GPU time needed to draw the Skitterlings. At 4× speed the difference was too small to produce a measurable improvement in overall FPS.

## What changed

The stock Skitterling now stores 656 vertex records instead of 2,532. A triangle corner can refer back to an earlier record if it has the same position and lighting normal on the same moving piece. Every one of the original 880 triangles keeps its winding, colour, light emission and joint assignment. The 35 pieces, shadow passes and JSON editing workflow are unchanged.

Ground swarms using separate batches also update only the portion of the instance buffer that holds visible models when the renderer supports partial uploads. Slots can still expand to hold overlapping waves. Neither change affects the simulation, the fog check or the save format.

## Method

We ran six separate sessions in Dropnauts `0.1.0+20261219.0438.0bd3b852` using the same Slot 7 autosave checkpoint at Voraxis Outpost 1, Eldeth I. Each session loaded a fresh local profile with Beyond Mk III 0.7.7 and a test observer. We verified the Ironclad preset, 4× speed, 760 Skitterlings, 16 Riftclaws and six soldiers in Atlas armour with 500 HP and 300 shield points each. The gunner carried a Mk V minigun and the other five used Mk V plasma rifles. The squad fired at will. We kept the camera fixed, left orbital raids enabled and issued no support orders. No raid was due during these short fights.

Each trial measured 40 game seconds from the first assault. For the first four trials, the observer delayed the attack by 25 game seconds on the test copy so the scene could finish loading. The last pair used the normal attack timing. The ZIP contains no delay or test code.

We counted frame intervals between Skitterling draws against the game's frame counter. The observer used asynchronous WebGL timer queries around the Skitterling colour pass. This measures just that draw, excluding shadow passes, simulation and the rest of the scene. We left the game's shader diagnostic setting at its default. The GPU times below are the median when at least 500 Skitterling instances were rendered. Counts can include death animations. Different fights expose different numbers of creatures, so we also compared narrower ranges.

## After loading settled

| Build | Order | FPS | 95th percentile frame time | Skitterling draw | Soldiers standing at 40 s |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1.0.9 | 1 | 67.27 | 23.1 ms | 0.1659 ms | 5/6 |
| 1.0.10 | 2 | 64.31 | 26.2 ms | 0.0942 ms | 5/6 |
| 1.0.10 | 3 | 67.92 | 23.1 ms | 0.0932 ms | 6/6 |
| 1.0.9 | 4 | 65.10 | 25.5 ms | 0.1669 ms | 5/6 |

The mean run FPS changed from 66.19 to 66.11. Pooling all 1,051 original and 809 revised samples with at least 500 visible Skitterlings, the median draw time fell from 0.1669 ms to 0.0932 ms, a 44.2% reduction. The small absolute saving of 0.0737 ms explains why the overall frame rate barely moved.

| Visible Skitterlings | 1.0.9 median | 1.0.10 median | Reduction |
| --- | ---: | ---: | ---: |
| 500–549 | 0.1505 ms | 0.0840 ms | 44.2% |
| 550–599 | 0.1669 ms | 0.0911 ms | 45.4% |
| 600–649 | 0.1751 ms | 0.1014 ms | 42.1% |

## Normal first assault

With the ordinary five-second opening at this checkpoint, the original build averaged 38.3 FPS and the revised build averaged 34.8 FPS. The longest frame was 216 ms on 1.0.9 and 125 ms on 1.0.10. Median draw time with 500 or more visible Skitterlings went from 0.1905 to 0.1024 ms. Six soldiers were standing at 40 game seconds in the original trial and four in the revised trial. Neither squad had cleared the wave. This pair is too small to establish a change in FPS, startup stalls or balance.

Earlier replays also showed a long frame before the attack when the opening was delayed. The cause of that stall remains under investigation. Different graphics cards, camera positions and maps may give different results. All playtests here used single-player, an RTX 4070 SUPER and a 1584 × 891 window. Live co-op was not tested.

## Verification

The model checks compare every corner of every triangle in the stock and artist-edited Skitterling. They check position, surface normal, animation joint, colour and glow, as well as the shadow hooks, fog, deaths and graphics resource cleanup. The game build exposes private rendering interfaces that may change in future versions. Test observers, saved games and performance captures are excluded from both distributions.
