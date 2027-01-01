# Voraxis Hive

**Version 1.0.19** by [celticarms](https://github.com/celticarms) · [Compatibility and performance tests](TESTING.md)

![Voraxis Hive 1.0. A Spore Ark approaches a planet.](docs/spore-ark.png)

[Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=3858662106) · [Download 1.0.19 for Windows](https://github.com/celticarms/Voraxis-Hive/releases/download/v1.0.19/Voraxis-Hive-1.0.19.zip) · [Field guide](local.voraxis/README.md) · [Release notes](RELEASE_NOTES.md) · [All versions](HISTORY.md) · [Checksums](SHA256SUMS.txt)

For Dropnauts build 27749666. Press **Ctrl+Shift+H** to track the Hive.

Voraxis Hive adds a hostile faction to **Dropnauts**. The Hive refuses truces, captures systems and sends living Spore Arks to seed new worlds. You can intercept an Ark in orbit or land a squad and fight your way to the Broodmother.

**Balance passes are ongoing.** We’re still tuning swarm sizes and combat difficulty. On Ironclad, the first wave can overrun a fortified settlement even with an endgame squad. If a fight feels too easy or too hard, tell us your difficulty, infestation stage, squad gear and what happened. [Send feedback](https://github.com/celticarms/Voraxis-Hive/issues/new).

## Help update the models

All ten [creature and structure models](local.voraxis/models/README.md) are editable in JSON. Start by changing the eye colour in [skitterling.json](local.voraxis/models/skitterling.json) or attach a horn to the head. The existing animations work with the new parts. Keep the entire `models` folder when installing this build. Back up personal edits before an update.

**Looking for a graphic designer (GD) or 3D artist.** We’re updating the Voraxis creature and Spore Ark models. If you’d like to help, [open a GitHub issue](https://github.com/celticarms/Voraxis-Hive/issues/new) with a link to your portfolio and tell us which model you’d like to work on. Low-poly examples are especially welcome.

## Install on Windows

**Keep a separate save from before you enable the Hive.** Saving records faction and territory changes. Disabling the mod can leave numbered landing sites behind. To return to a clean campaign, disable the mod, restart Dropnauts and load that earlier save.

**Steam Workshop.** Open Dropnauts in the Steam client, search the Workshop for **Voraxis Hive** and subscribe. Enable the mod, approve **Run Code** for this version and select **Reload mods**. Use only one copy. If switching from a manual install, move the old `local.voraxis` folder outside the mods directory first.

**Manual installation**

1. Close Dropnauts. Download the Windows ZIP linked above.
2. Extract the ZIP into `%APPDATA%\Dropnauts\mods`. Check that you have `%APPDATA%\Dropnauts\mods\local.voraxis\mod.json` with `main.js`, `registry.json` and `README.md` beside it. Keep the entire `models` folder and back up local edits before updating.
3. In **Mods**, enable **Voraxis Hive** and allow it to run code. Disable standalone **Riftclaw Brood** to avoid duplicate encounters. Select **Reload mods**.
4. Load a campaign and press **Ctrl+Shift+H**. Drag the tracker by its heading. Open **Field guide & campaign settings** to adjust future reinforcement sizes or the time between infestation stages and Ark launches.

Under [Galaxy Options](docs/new-campaign.jpg), Voraxis joins automatically. The 3, 4 and 5 buttons select the number of base powers.

**Updating from 1.0.0?** Back up your campaign first. The update converts old wildlife IDs and outpost markers when you load. Existing timers keep their progress.

**Updating from 0.7.1?** Back up your save and move the old `local.voraxis` folder outside `mods` before extracting the new copy. To roll back, restore the old folder and your pre-update save together.

The first load doubles the time remaining on Spore, Nest and Ark production timers and halves the time remaining on outpost rebuilds. Each timer keeps its percentage of progress. For example, a rebuild with 20 minutes left out of 60 now has 10 left out of 30. This change happens once. Arks already in flight keep their arrival times.

## What changed in 1.0.19

Local engineers could call themselves the “Voraxis Directorate” after a nearby Hive outpost. New outposts now use names that Dropnauts skips when naming local factions. Load an existing save to correct a borrowed name when the founding site confirms the link. The engineers keep their troops and territory, and your outpost progress stays intact.

## What changed in 1.0.18

Fixes a campaign error in Dropnauts build 27749666 that stopped the Hive from placing outposts. Load your affected save to restore the missing sites. Existing outposts and cleared sites keep their progress. Models, balance, timers and the save format are unchanged.

## What changed in 1.0.17

Restores Hive creatures, faction battles and the Spore Ark on Dropnauts build 27744807. The renderer uses named Three.js classes so the game loads the right geometry and materials. Models, swarm sizes, balance, timers and the save format are unchanged.

## What changed in 1.0.16

Steam build 27638004 changed the internal names that Voraxis uses to register creatures, spawn ships, draw health bars and update campaigns. The Hive now recognizes this build. Dropnauts still handles pathfinding and switches back to its JavaScript worker if the C++ process fails. Swarm sizes, balance and campaign timers are unchanged.

## What changed in 1.0.15

Steam build 27560714 moved the wildlife, soldier and ship tables. Version 1.0.14 could fail with “cannot register wildlife” and disable the Hive for the session. This patch reconnects those tables and the combat, health bar and campaign functions the Hive uses. Models, balance, timers and the save format are unchanged.

## What changed in 1.0.14

Steam build 27554675 changed the name of a file the Hive needs at startup. Most launches discover the file automatically. If both the preload links and the resource history are empty, the Hive now checks the current file first. This fixes a failure that could leave the faction disabled for the session. The models, balance and save format are unchanged.

## What changed in 1.0.13

The creatures, Hive structures and Spore Ark have new full-detail models. Skitterlings still arrive together, but they spread out their first path requests on clear ground. This reduces the hitch when a swarm appears. Large battles can still cause frame drops. Swarm counts, combat stats and campaign timers are unchanged. See the [new model gallery](docs/creatures.png) and the [nine-wave test](TESTING.md).

## What changed in 1.0.12

Dropnauts build 27545097 moved the wildlife table and several combat functions. This update fixes the “cannot find compatible wildlife and rendering modules” error. Approve **Run Code** for the new version and select **Reload mods**. We verified an older campaign through a save, a reload and a [live outpost battle](TESTING.md) on Korenth I. Balance and models are unchanged.

## What changed in 1.0.11

The GPU now animates all ten JSON models on supported builds, including both Broodmother forms, flying Skyreavers and the three rooted defences. The CPU animation remains available as a fallback. The update keeps the same swarm sizes, combat stats and campaign timers.

In [four staged Ironclad runs on Eldeth](docs/gpu-animation.md), the mixed swarm averaged **69.1 FPS** on 1.0.11 and **52.5 FPS** on 1.0.10. The longest individual frame was worse on the new build. Brief stalls remain under investigation.

## What changed in 1.0.10

- All ten creature models are editable in JSON. Parts attached to a joint move with the existing animations.
- Skitterlings animate on the GPU on supported builds. They share matching vertices and keep all their original triangles and shadows. No swarm sizes were reduced.
- Scouts can take clear routes directly. Expect some packs to reach the squad sooner.
- Health bars follow the game’s display settings and fog of war.

[Six Ironclad replays](docs/rendering-1.0.10.md) showed lower GPU draw time for Skitterlings. Overall FPS after loading remained about the same. Brief stalls can still occur.

## Features introduced in 1.0.6

- **Fortify before first contact.** A fresh FOB on an infested planet gets 10 campaign minutes to prepare, or 2 minutes 30 seconds at 4×. Founding a settlement keeps the remaining time. Orbital raids stay active.
- **Difficulty changes the swarm.** Compared with Recruit, Veteran doubles mobile creature counts and adds 10% health and damage. Ironclad quadruples counts and adds 20%. The final Hive Broodmother remains a single target with unchanged stats.
- **Large swarms render more efficiently.** Creatures share drawing work while keeping their own movement, attacks and health. The optimization keeps wave sizes intact.
- **Hive Worlds drive out major factions.** Their military bases, staging camps and strongholds fall. Independent clans, player settlements, occupied FOBs and active missions keep their sites.

## Stop an outbreak

**Ctrl+Shift+H** opens a tracker you can drag by the heading. Each row lists the planet, stage, production losses and outposts cleared. When an Ark is in flight, the tracker also shows where it will land.

![The Hive tracker shows three outposts and 27 minutes remaining until the Nest stage on Koroth II](docs/tracker.jpg)

*An earlier playtest on Koroth II. “27 min to Nest” shows the time left. A fresh outbreak in 1.0 starts with 60 campaign minutes at standard settings.*

The founding Ark and flights within one system take **10 campaign minutes**. A flight across a lane takes **20 minutes**. At 4× you have 2½ or 5 real minutes to intercept. Meet the Ark above its destination and destroy it or drive it off to stop that delivery. Established infestations survive.

Each Ark has **1,700 hull** and three guns. It moves and turns more slowly than a frigate. Check the hostile’s health bar to see your damage. The hull percentage at the top belongs to your ship.

At standard settings, the first expansion Ark can launch **7 campaign hours after the founding outbreak**. That’s **1 hour 45 minutes at 4×** without pauses. Spores last 60 minutes, the Nest lasts another 120, then the first Hive World starts 240 minutes of Ark production. After that the whole faction shares one launch every 240 campaign minutes, provided a route is available.

| Stage | Duration | Outposts | Guards on Recruit | Waves | Food output | Supply output |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Spores | 60 campaign minutes | 3 | 11 | 3 | 90% | 90% |
| Nest | 120 more minutes | 6 | 22 | 6 | 75% | 75% |
| Hive World | Until purged | 12 | 33 | 9 | 25% | 50% |

Land at a numbered **Voraxis Outpost** from the **Site List**. [See the outposts on Eldeth I](docs/eldeth.jpg). Destroy its Hive Spire and all guards. The first clear starts a planet-wide clock. Every 30 campaign minutes, the oldest cleared outpost returns. At 4×, that gives you 7 minutes 30 seconds before the first rebuild. Clearing another site keeps the clock running.

Once every required outpost is clear, keep a squad outdoors for the assault. Kill the **final wave’s Broodmother** while the fight is unlocked to purge the planet. If a site regrows, clear it again to start a fresh assault.

## Survive a Hive World

![Voraxis creatures, including the Skyreaver and the crowned Hive Broodmother](docs/creatures.png)

- **Secure the landing zone.** Skyreavers and Spore Spires threaten aircraft from the first stage. Hive Worlds add a Hive Lance with a 145 m reach. Clear the air defences before calling in support.
- **Leave firing lanes.** Spinecasters and the crowned Broodmother can hit your squad at up to 32 m in clear weather. A basic powered cannon turret reaches 52 m but has a 6 m blind spot. Check the view from the gun before placing walls.
- **Deny her meals.** Look for the ivory crown on wave nine. The Hive Broodmother has 12,000 HP and recovers 30 HP per game second. She can also eat a Skitterling within 5 m for up to 80 HP every three seconds. Break line of sight to avoid another acid hit.
- **Bring food cargo.** Permanent settlements still lose production while you are away. Standard resupply delivers supplies. Once you purge the planet, production returns to normal on the next economy update.

See the [field guide](local.voraxis/README.md) for infection treatment, settlement attacks, shield penetration and creature behaviour.

## Learn from the code

Dropnauts asks for permission to run code because [main.js](local.voraxis/main.js) adds creatures, tracks outbreaks and applies combat rules during play. The long comments explain why each part works and what a change will affect. Start with the stats in section 1, follow an Ark in section 12 or see how the game calculates off-screen production in section 18.

## Compatibility and tests

Read the [mixed swarm comparison](docs/gpu-animation.md) for the 1.0.11 Ironclad runs and the [earlier swarm and HUD comparison](docs/swarm-performance.md) for balance observations. The earlier [Skitterling GPU test](docs/skitterling-gpu-test.md) covers the animation change in isolation.

This release targets Dropnauts `0.1.0+20261229.0325.d04f608e` on Windows (module `BXxf1g9f`). For co-op, match versions, gameplay files, load order and script permissions. Live co-op is unverified. Game updates can change the internal modules the Hive uses. If loading fails, include the game build and the message under **Mods → Show Problems** in a [bug report](https://github.com/celticarms/Voraxis-Hive/issues).

See [what we tested for 1.0.19](TESTING.md) for results and limitations. The repository commands below cover earlier builds. Some scripts depend on the internal names from build 27638004. The updated test tools used for 1.0.19 are separate from this release.

```powershell
node test-voraxis-startup.mjs
node test-voraxis-startup.mjs local.voraxis history
node test-voraxis-startup.mjs local.voraxis fallback
node test-voraxis-startup.mjs local.voraxis no-timing
node test-voraxis-startup.mjs local.voraxis blocked
node test-voraxis-routes.mjs
node test-voraxis-models.mjs
node test-voraxis-gpu.mjs
node test-voraxis-swarm.mjs
node test-voraxis.mjs
node test-ark-combat.mjs
node bench-voraxis-models.mjs
node test-voraxis-shields.mjs
node test-voraxis-upgrade.mjs
node test-voraxis-redeploy.mjs
```

The model tests expect the stock recipes. The benchmark reads the `v1.0.6` Git tag and times the CPU work to animate and prepare 760 visible Skitterlings for drawing. Pass a custom `app.asar` and an extracted 1.0.6 `main.js` as arguments to use different paths. The upgrade test reads the `v0.7.1` Git tag. To compare 0.7.1 or any version from 1.0.12 through 1.0.15 with this build, pass the two extracted `local.voraxis` directories as arguments, older version first. The test runs both versions in memory without touching your saves.

Game integration checks use private functions from the installed Windows build. Verify these bindings again after a Dropnauts update.

To build the player ZIP with all ten models, run `./build-release.ps1` from PowerShell 7. The script prints the SHA-256 checksum and stops if the ZIP already exists. Use `-Destination` to choose another existing folder.
