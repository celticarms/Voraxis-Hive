# Voraxis Hive 1.0.19 test notes

## Steam build 27749666

We reproduced the “Voraxis Directorate” name in a separate Steam campaign. With the same planet and random seed, a new band of engineers took the name “Thalidan Directorate” from the planet. We then saved the old name with one of three outposts cleared. After two quickloads and further campaign ticks, the engineers still had their original troops, territory and faction ID under the corrected name. The Hive retained all six creature types. The tracker opened with Ctrl+Shift+H and still showed one outpost cleared. Orbital raids stayed enabled.

The session used a temporary mod ID and a separate test script to isolate it from Workshop subscriptions. The desktop scanner checked all 16 original release files and reported hash 97dd3c07f9dea25a.

All 44 offline checks passed, including eight save upgrade paths, script consent, outpost placement, the 760-scout routing test, combat, orbital raids and loading alongside Guard, Ironwake and Beyond Mk III. The live test covered campaign behavior. Live co-op and a full combat playthrough remain unverified for this update.

# Voraxis Hive 1.0.18 test notes

## Steam build 27749666

In a combined Steam check with 19 mods, the Hive restored three distinct stage-one outposts. All three stayed in place after a quickload and further campaign ticks. That session used temporary mod IDs. The desktop scanner verified the 16 original release files with hash 27b6f896b910a120.

All 44 offline checks passed. Starting from a campaign with no outposts at stage one, initialization, loading and ticking each recovered the same three locations on land. Two reloads and six more ticks per case produced no duplicates. Other checks covered consent, save upgrades, previous builds, 760 scouts, fallback pathfinding, faction portraits, camps, orbital raids, food and supply penalties, and liberation.

Live co-op and a full combat playthrough remain unverified for this release. Back up your campaign before updating. The Hive still depends on internal game functions that can move between builds.

# Voraxis Hive 1.0.17 test notes

## Steam build 27744807

Voraxis Hive passed the combined Steam compatibility check for Dropnauts build 27744807. The live integration session used temporary mod IDs. The original release files passed separate checks and the desktop scanner reported 16 files with hash 31b9d3d5621833f2.

All 33 offline checks passed. They covered startup and script consent, six faction dossiers, ten models, 760 scouts, JavaScript pathfinding recovery, orbital and ground combat, production penalties, purging, save upgrades and regression tests on 27638004. Guard 0.7.1, Astartes 0.26.2, Beyond Mk III 0.9.5 and Voraxis loaded together in both tested orders.

Live multiplayer and frame rates remain unverified. Back up your campaign before updating. The game still uses private interfaces that can change with later builds.

# Voraxis Hive 1.0.16 test notes

## Steam build 27638004

Voraxis Hive loaded alongside 13 other mods on Steam build 27638004. The tracker appeared before and after a campaign reload with orbital raids enabled. The live desktop hash matched the clean package. All 14 scripts registered systems and the game log showed no renderer errors.

### Offline checks

The installed Windows game reported `0.1.0+20261223.2324.e36e86e9` and loaded `boot-CrqmEBoS.js`. The old wildlife registration failed before a campaign could start. The game still keeps wildlife, hostile ship classes and several other hooks private. This fix depends on the current build's internal names.

The desktop scanner accepted 16 files with hash `7aa27e5cabd8b492`. Two independent ZIP builds matched. All 25 checks below passed against the extracted package.

- **13 checks on 27638004** covered four startup paths, denied code consent, routing, swarm behavior and health bars, shields and acid, models, GPU pose preparation, redeployment, campaign mechanics and orbital combat.
- **Five save upgrades** covered 0.7.1 and each release from 1.0.12 through 1.0.15. The modern save tests ran through two Ark arrivals and repeated reloads.
- **Seven regression checks on 27560714** covered the same five startup and permission cases, the campaign suite and Spore Ark combat.

The [route test](test-voraxis-routes.mjs) uses the installed wildlife factory, navigation grid, path queue and JavaScript worker. It staggered 760 scouts across 32 initial search times. A scout navigating around an obstacle kept its request through a simulated native disconnect. The game also recovered when native startup was refused or the worker stopped replying. The test exposes private classes in memory only. It does not run the C++ process.

In additional checks, both mod load orders worked with Beyond Mk III 0.9.2 with and without the preload list. Two read-only simulations of the same archived test campaign produced eight infested planets of 39 at hour 32 and 24 at hour 96. The starting planet stayed clear. Removing the mod still left numbered sites. Keep a pre-mod save.

**Unverified** — A sustained live swarm battle on this build, C++ performance, frame rates and multiplayer. No player profile or installation was changed.

## Previous 1.0.15 checks on Steam build 27560714

The installed game reported `0.1.0+20261220.2320.0f1964a3` and loaded `boot-edMHXMsK.js`. The Steam Workshop and GitHub copies of 1.0.14 both failed to register wildlife with the new loader. A local adaptation already handled this build. Version 1.0.15 includes that adaptation and keeps the earlier game mappings.

### Live Steam check

In a fresh Steam campaign with orbital raids enabled, the Hive registered and Ctrl+Shift+H showed the tracker and the first Spore Ark heading to Iraek III. The live check stopped before combat. The test used a separate profile and a diagnostic script. The uninstrumented snapshot matched all 16 files in the player ZIP, with desktop hash `2e7b73a95f912378`.

### Offline checks

The tests below run the installed game modules in Node.js with simulated browser and game inputs. The public mod API does not cover all wildlife, HUD or orbital combat functions. These private names can change again with a game update.

- **Startup** passed with preload links, history alone, an empty list and an unavailable timing API. A separate test denied script permission and verified that the Hive did not alter the soldier class or register a faction. The game loader accepted the 16-file package. Beyond Mk III 0.9.1 also passed normal and fallback startup alongside the Hive.
- **Combat** covered all ten models, six ground castes in both wildlife and faction encounters, 760 simultaneous scouts, screen visibility, shields, acid and anti-air attacks. In a native orbital simulation the 1,700 HP Spore Ark fired three guns and fled below 425 HP.
- **Campaign** tests covered no-truce rules, outpost rebuilding, save migration, supply and food penalties on and off screen, purging and Ark arrivals. Two runs on a disposable 39-planet campaign produced eight infested worlds at hour 32 and 24 at hour 96 without interceptions. The starting world stayed clear. Removing the mod still leaves numbered sites. Keep a pre-mod save.
- **Saves and multiplayer** checks covered 0.7.1 migration, repeated loads from 1.0.12 through 1.0.14, repeatable spawns and queued host orders. Live co-op was not tested.

### Earlier live vehicle check

A separate Steam campaign on this game build tested four ground vehicles against Riftclaws, Hive Warriors and Siege Behemoths. All 12 weapon and target combinations passed the damage checks. The archived gameplay script matches 1.0.15 after removing comment lines, and the model files are identical. This was a controlled firing range under the earlier local version label. The live 1.0.15 check covered campaign startup and the tracker.

## Previous 1.0.14 checks on Steam build 27554675

The installed game reported `0.1.0+20261220.1918.6e445fc1` and loaded `boot-Bz8EROwG.js`. We ran its desktop scanner, JavaScript loader and game modules in isolated Node tests. These checks cover the game code with simulated browser and campaign inputs. We did not run a new live battle or a multiplayer session for this patch.

- **Startup** tested with preload links, resource history, an empty list of loaded files and the timing API unavailable. The empty list reproduced the failure in 1.0.13. All four cases passed in 1.0.14. The script stayed off when permission was denied.
- **Beyond Mk III 0.8.4** loaded with the packaged Hive in both normal and empty-list startup tests. The two mods remain separate.
- **Campaigns** from 1.0.12 and 1.0.13 matched the updated campaign after repeated saves and reloads through two Ark arrivals. The earlier 0.7.1 migration also passed. These checks used simulated campaigns.
- **Combat** covered six ground castes, 760 simultaneous scouts, all ten JSON models, shields, acid, redeployment, diplomacy, colony production and purge. The Spore Ark test used the current game's movement, shooting and damage code. All 90 hull parts animated.

## Previous 1.0.13 release

The 1.0.13 release targeted Dropnauts 0.1.0 on Windows, build `0.1.0+20261220.0734.e231ebc4` with game module `6XlmGVVQ`. The [player ZIP](https://github.com/celticarms/Voraxis-Hive/releases/download/v1.0.13/Voraxis-Hive-1.0.13.zip) contains the manifest, game script, ship registry, field guide, ten JSON models, the editing guide and the Workshop preview. Tests and their input saves stay outside that ZIP.

## Eldeth on Ironclad at 4× in 1.0.13

We tested the full-detail models and the release game script on an isolated copy of an existing Hive World campaign. The tests used the 1.0.12 manifest before the version bump. Only the release manifest and field guide changed in the player folder afterward. The ship and all ten JSON models are included. Beyond Mk III is optional and ships separately. Live co-op remains untested.

### Release checks

On the installed build, the startup checks passed for preload links, resource history, fallback loading and denied code permission. We also tested campaign upgrades, redeployment, shields, swarm placement, direct pursuit and Spore Ark combat. All 11 GPU animation cases passed on D3D11 WARP and Vulkan SwiftShader using the [renderer-specific tolerances](docs/gpu-animation.md). Their maximum absolute errors were 0.00000406 and 0.00117725 respectively, rounded up.

### Scout routing

Three pairs of fresh launches used the same checkpoint, a fixed camera and six damage-protected soldiers with ordinary rifles. Each opening contained 760 Skitterlings and 16 Riftclaws at matching scout coordinates. Each sample ran for 18 game seconds after the first render of the wave. Each launch counted equally. With the same full-detail models in both groups, the average rose from 90.7 to 105.9 FPS. Frames over 50 ms fell from eight to zero. In a separate diagnostic pair, main-thread pathfinding fallbacks in the first game second fell from 462 to zero. These measurements cover the opening rush only.

### Nine-wave defense

We replayed the unlocked assault with normal health, six Atlas suits, five Mk V plasma rifles and one Mk V minigun from Beyond Mk III 0.8.3 in Enhanced mode. Orbital raids were enabled. The original squad went down on wave three. A second run with 18 generators, a prebuilt perimeter and support reached wave nine with a power shortage. Three soldiers were still up a minute into that wave.

The table covers the last run with 25 generators. The test staged 3,961 supplies of completed defenses and facilities before the attack, including 14 cannon turrets and 16 mortar turrets. The game handled combat, air support, orbital strikes and resupply. All six soldiers survived and defeated the 12,000 HP Hive Broodmother 65.2 game seconds into wave nine.

| Wave | Arrivals | Average FPS | 95th percentile (ms) | Worst frame (ms) | Frames over 50 ms | Standing |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 776 | 36.1 | 63.9 | 82.9 | 27 | 6/6 |
| 2 | 64 | 91.4 | 17.6 | 47.3 | 0 | 6/6 |
| 3 | 68 | 101.3 | 14.7 | 39.4 | 0 | 6/6 |
| 4 | 776 | 45.2 | 38.9 | 64.7 | 6 | 6/6 |
| 5 | 64 | 58.4 | 37.8 | 71.9 | 7 | 6/6 |
| 6 | 68 | 85.9 | 18.8 | 69.4 | 1 | 6/6 |
| 7 | 776 | 35.2 | 52.4 | 65.5 | 12 | 6/6 |
| 8 | 64 | 68.0 | 27.4 | 58.5 | 2 | 6/6 |
| 9 | 13 | 58.1 | 28.6 | 92.5 | 7 | 6/6 |

The game averaged 65.8 FPS at an effective 3.93× over 260.2 game seconds. We timed frames between game renders at 1904 × 1071 and excluded paused frames during a contact alert. Each row covers the time until the next wave or the boss kill. Counts show new arrivals at the wave announcement. We saw 62 frames longer than 50 ms during active play. The test cannot separate the remaining engine, mod and rendering costs. The three combat runs used different defenses and are individual observations.

## Live compatibility check in 1.0.12

We used a separate Windows profile with an older Veteran save from Voraxis 0.2.2 and Beyond Mk III 0.6.0. The game ran Voraxis 1.0.12 with Beyond Mk III 0.8.3. The six original soldiers and the Korenth I Nest loaded. Ctrl+Shift+H showed six uncleared outposts, 25% food and supply penalties and the 120-minute countdown. Saving to a separate slot and reloading preserved the exact remaining time and all six distinct outpost markers.

After the reload, a separate test script positioned the ship over Korenth I and shortened the ten-minute FOB grace period to three seconds once the timer appeared. We left orbital raids enabled. At night, the garrison spawned a spire and 44 defenders covering all six ground types. Four soldiers were down when we paused. All 14 Hive shader programs checked at that point linked. This was a startup and combat check. It did not measure normal FOB difficulty or run a full liberation.

The 16 released files match the in-game test folder, with Dropnauts mod hash `90c9dd9af996e3b5`. The separate test helper and saves are excluded. Live co-op remains untested.

## Automated compatibility checks in 1.0.12

The [startup regression test](test-voraxis-startup.mjs) runs the installed desktop loader in Node with a simulated window. We reproduced the 1.0.11 error, then verified 1.0.12 with preload links, resource history and the fallback filename. A separate test confirmed that denying script permission prevented registration. The loader checks also exercised a first outbreak, an orbital raid, all three standalone ground waves and faction soldiers.

The model, GPU, redeployment, shield, swarm and 0.7.1 migration suites passed. Six simulated 1.0.11 campaigns retained their full state across two loads. The older campaign and orbital combat suites extract private functions by their previous names. Their historical results below apply to the builds they tested.

## GPU animation and upgrades in 1.0.11

All eight Node test suites passed. The [mixed swarm report](docs/gpu-animation.md) covers four live Ironclad runs, the separate model viewing encounter and offscreen shader checks. Each software renderer linked 60 shader pairs and checked 1,122 joint transforms. The mixed encounter used invulnerable soldiers to keep the test running. The released mod contains no test observer or immunity.

Both player packages contain 16 files and have Dropnauts mod hash `0999b07fa840493e`. Their script, model files and registry match the tested build byte for byte. Only the player guide and manifest author changed for release. We loaded six simulated 1.0.10 campaign snapshots twice with 1.0.11. The full serialized state matched after both loads. Live co-op remains untested.

## Rendering and upgrades in 1.0.10

[Six live Eldeth tests](docs/rendering-1.0.10.md) compared 1.0.9 with 1.0.10 at 4× on Ironclad. Short stalls after loading remain under investigation. Tests used private game hooks in an isolated single-player profile. Live co-op remains untested.

The 1.0.10 Windows ZIP and Workshop folder contained the same 16 files and have the same Dropnauts mod hash, `7629a22a944bec81`. The final packages include the original Workshop preview, the only file added after the six replays. The scripts and model files match the tested build byte for byte.

We loaded six simulated 1.0.6 campaign snapshots twice with the packaged update and compared the full serialized state, including a partially elapsed rebuild. The older 0.7.1 timer migration has a separate test.

## Settlement defense in 1.0.6

Balance passes are ongoing. These are individual runs with endgame equipment. They do not predict every landing.

We ran the Windows game at 4× on Eldeth I, a Hive World, using copies of one single-player checkpoint. Both runs started with a fresh FOB, 400 supplies, six Atlas soldiers from Beyond Mk III and orbital raids enabled. A separate test script issued construction, repair, passenger, resupply and combat orders. No replacement soldiers joined. The released mod does not include that script. Beyond Mk III is optional.

| Difficulty | First contact | First attack | Outcome |
| --- | --- | --- | --- |
| Veteran | 10:00 | 176 ground creatures and 8 Skyreavers | Held three attacks and grew to 43 residents. The base needed regular shipments. |
| Ironclad | 10:00 | 352 ground creatures and 16 Skyreavers | All six soldiers went down in 38.5 game seconds with four cannons still powered. The colony fell when the reclaim timer expired. |

Both settlements had 22 residents when the first wave hit. The Ironclad base still had 123 supplies and 129 food when the last defender fell. The same swarm can play out differently with other defenses, landing sites or support timing.

We also loaded six simulated 1.0.1 campaign snapshots twice using the packaged 1.0.6 script. The serialized campaigns matched their originals, including a partially elapsed outpost rebuild. These checks use campaign hooks and cover a different scenario from the 0.7.1 timer conversion below.

## Earlier 1.0.1 playtests

- **Upgrading a live battle.** With only the Hive active, the Windows game restored an older single-player Eldeth battle with a crowned Broodmother. The new save recorded 54 namespaced outpost markers and the same landing site. Loading it again brought back the fight and the six-person squad. This test used a copy of an existing campaign.
- **Earlier saves.** We tested a 1.0.0 outbreak clock through a save and restart on a preliminary 1.0.1 build. The remaining time fell by 241.53 seconds over 241.53 campaign seconds. The final build also passed the older Eldeth battle test above.

## Modding guide checks

- The folder and manifest share the ID `local.voraxis`. The faction and roster use `patchTable`. The game prefixes the registered system and the host order. The registry, enemy ship, wildlife and outpost data use the mod namespace. Older site IDs stay unchanged because the game uses them in transport and extraction commands.
- The Hive uses private game internals for wildlife, orbital opponents, combat, inspection and remote production. Those features sit outside the supported script API. Recheck them after a game update. For 1.0.11, the tested Windows depot was `9155061122762213747`, shared by builds 27524100 and 27524252.
- Host and guest must match versions, files, order and code consent. A live multiplayer session was not tested.

## Earlier 1.0.0 playtests

- **Clean campaign.** With only Voraxis enabled, the [campaign setup screen](docs/new-campaign.jpg) included the additional faction. The first outbreak began at 600 campaign seconds. The saved Spore clock showed the full 60 minutes minus the time since arrival. A restart and second save preserved that progress.
- **Upgrade from 0.7.1.** A copied campaign with Beyond Mk III enabled retained three cleared outposts on [Eldeth I](docs/eldeth.jpg). The outpost clock converted from 60 to 30 minutes. Another world's Nest clock and the shared Ark production clock doubled their remaining time. Both saves matched the expected countdowns after allowing for time played. The second load did not apply the conversion again.
- **Earlier balance tests.** An Atlas squad liberated Eldeth, and production recovered after the purge. A fortified base-game squad with powered cannons, air support and orbital fire brought the crowned Broodmother down to 26 HP before the squad went down. A complete base-game Hive World victory remains unconfirmed. These runs preceded the final Ark and campaign timing changes.

## Automated checks

Use the [commands in the README](README.md#compatibility-and-tests). The tests read game code from your own installation where required.

| Test | Coverage |
| --- | --- |
| [Campaign and creatures](test-voraxis.mjs) | Difficulty scaling, rendering, FOB protection, faction withdrawals, growth, launch timing, local and cross-system travel, interceptions, diplomacy, garrisons, settlement production, feeding, recovery, air defences, tracker and purge |
| [Creature models](test-voraxis-models.mjs) | Stock and custom models, triangle corners, animation joints, colour, fog, shadows, disposal and malformed recipes |
| [Swarm navigation and HUD](test-voraxis-swarm.mjs) | Direct paths, blocked routes, terrain cost, fog, crowding and health bar settings |
| [Pathfinding fallback](test-voraxis-routes.mjs) | Game grid, wildlife request queue, simulated native failures and a detour through the bundled JavaScript worker |
| [Shield and acid](test-voraxis-shields.mjs) | Armour penetration, partial shield charges, acid duration and refresh, shield recharge delay and combat healing |
| [Orbital combat](test-ark-combat.mjs) | Game spawn, steering, fire and damage functions against a stationary target. A lone Ark spawned with 1,700 hull, fired three guns and retreated below 425 HP. This is an isolated combat check. Player weapons are stubbed. The test also loads the bundled renderer and checks the animated 90-part model. |
| [Pod redeployment](test-voraxis-redeploy.mjs) | Cancellation, launch, old saves, longer injuries and the four affected soldiers from an Eldeth checkpoint. The live race was tested through campaign hooks. |
| [GPU animation](test-voraxis-gpu.mjs) | All ten models, both Broodmother forms, drones, army units, hidden slots, pose comparisons and the CPU fallback. [Offscreen checks](docs/gpu-animation.md) cover linking and joint transforms. |
| [Save migration](test-voraxis-upgrade.mjs) | Actual 0.7.1, 1.0.12, 1.0.13, 1.0.14 and 1.0.15 campaign hooks with simulated events, including existing flights, partial clears, saved injuries, shared production and a second reload |

In an earlier campaign simulation with 39 planets and no interceptions, eight planets were infected at 32 campaign hours and 24 at 96 hours. Results depend on the galaxy, eligible targets and player actions.

**Keep a pre-mod backup.** The game's missing-mod cleanup can leave numbered sites behind. To remove the Hive from a campaign, disable the mod and load a save from before activation.
