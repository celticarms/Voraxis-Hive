# Voraxis Hive

Intercept a living ship before it seeds a planet, or take the fight to the surface. Voraxis Hive adds a hostile faction to Dropnauts that refuses truces, captures systems and fields six alien species. It runs independently of Beyond Mk III.

![A Spore Ark approaching a planet and the three infestation stages](docs/ark.svg)

**[Download 0.7.1 for Windows](https://github.com/celticarms/Voraxis-Hive/releases/download/v0.7.1/Voraxis-Hive-0.7.1.zip)** · [All versions](HISTORY.md) · [Field guide](local.voraxis/README.md) · [Checksums](SHA256SUMS.txt)

## Installation

1. Back up your campaign before enabling the mod. Saving records faction and ownership changes that persist after removal.
2. Close Dropnauts and extract the release ZIP into **%APPDATA%\Dropnauts\mods**. Check that **local.voraxis\mod.json** sits directly under the mods folder.
3. Start Dropnauts, enable **Voraxis Hive** and allow code. Disable standalone Riftclaw Brood to avoid duplicate encounters. Restart the game.
4. Load a campaign and press **Ctrl+Shift+H**. Drag the tracker by its heading. The founding Ark arrives after 60 campaign seconds.

For updates, replace the old local.voraxis folder while the game is closed. The first upgrade to 0.7.1 halves the remaining time on existing Hive countdowns once. Use the named ZIP from Releases. GitHub's automatic source archives include the entire project.

## How to purge a planet

Watch the tracker for the next Spore Ark. Meet it in orbit and destroy it or force it to retreat. That stops one delivery. Existing colonies survive.

| Stage | Duration in campaign minutes | Outposts | Guards per site | Waves |
| --- | --- | ---: | ---: | ---: |
| Spores | 30 | 3 | 11 | 3 |
| Nest | 60 more | 6 | 22 | 6 |
| Hive world | Until purged | 12 | 33 | 9 |

Land at a numbered Voraxis Outpost from the Site List. Destroy its Spire and every guard. The first clear starts a 60-minute rebuild clock for that planet. Clearing another site keeps the clock running. The oldest cleared site returns first.

Once all required sites are clear, deploy outdoors and survive the waves. Kill the **objective Broodmother** while the fight is unlocked to purge the planet. Killing a regular army Broodmother leaves the colony intact.

Skitterlings rush in packs. Riftclaws hunt in pairs. Spinecasters fire quills at rifle range when visibility allows. Watch for Hive Warriors and Siege Behemoths as the colony grows. Extract infected soldiers for treatment and check the reserve roster afterward.

## Learn from the code

The long comments in [main.js](local.voraxis/main.js) explain why each hook exists and what can break when you change it. Start with creature stats and combat in sections 1–5. Follow a colony in sections 9–13 or jump to section 17 for the Spore Ark. [Version history](HISTORY.md) links each change to its source so you can compare implementations.

## Compatibility and testing

Targets Dropnauts build BvNZvVKJ on Windows. Game updates can change internal module names. If loading fails, include your game version and the error from Mods → Show Problems in a [bug report](https://github.com/celticarms/Voraxis-Hive/issues).

With Node.js 24 and Dropnauts installed, run `node test-voraxis.mjs` from the repository root. For a different install location, pass the full path to resources/app.asar as the first argument. Game files and campaign saves are excluded.

The full twelve-outpost assault at 4× still needs an uninterrupted live playthrough. Balance feedback is welcome.
