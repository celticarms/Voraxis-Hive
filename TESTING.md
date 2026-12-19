# Voraxis Hive 1.0.1 test notes

The release targets Dropnauts 0.1.0 on Windows, build `0.1.0+20261219.0438.0bd3b852` with game module `C3iwc6_q`. The [player ZIP](https://github.com/celticarms/Voraxis-Hive/releases/download/v1.0.1/Voraxis-Hive-1.0.1.zip) contains the manifest, game script, ship registry and field guide. Tests and their input saves stay outside that ZIP.

## In the game

- **Upgrading a live battle.** With only the Hive active, the Windows game restored an older single-player Eldeth battle with a crowned Broodmother. The new save recorded 54 namespaced outpost markers and the same landing site. Loading it again brought back the fight and the six-person squad. This test used a copy of an existing campaign.
- **Earlier saves.** We tested a 1.0.0 outbreak clock through a save and restart on a preliminary 1.0.1 build. The remaining time fell by 241.53 seconds over 241.53 campaign seconds. The final build also passed the older Eldeth battle test above.

## Modding guide checks

- The folder and manifest share the ID `local.voraxis`. The faction and roster use `patchTable`. The game prefixes the registered system and the host order. The registry, enemy ship, wildlife and outpost data use the mod namespace. Older site IDs stay unchanged because the game uses them in transport and extraction commands.
- The Hive uses private game internals for wildlife, orbital opponents, combat, inspection and remote production. Those features sit outside the supported script API. Recheck them after a game update. The tested Windows depot was `9155061122762213747`, shared by builds 27524100 and 27524252.
- Host and guest must match versions, files, order and code consent. A live multiplayer session was not tested.

## Earlier 1.0.0 playtests

- **Clean campaign.** With only Voraxis enabled, the [campaign setup screen](docs/new-campaign.jpg) included the additional faction. The first outbreak began at 600 campaign seconds. The saved Spore clock showed the full 60 minutes minus the time since arrival. A restart and second save preserved that progress.
- **Upgrade from 0.7.1.** A copied campaign with Beyond Mk III enabled retained three cleared outposts on [Eldeth I](docs/eldeth.jpg). The outpost clock converted from 60 to 30 minutes. Another world's Nest clock and the shared Ark production clock doubled their remaining time. Both saves matched the expected countdowns after allowing for time played. The second load did not apply the conversion again.
- **Earlier balance tests.** An Atlas squad liberated Eldeth, and production recovered after the purge. A fortified base-game squad with powered cannons, air support and orbital fire brought the crowned Broodmother down to 26 HP before the squad went down. A complete base-game Hive World victory remains unconfirmed. These runs preceded the final Ark and campaign timing changes.

## Automated checks

Use the [commands in the README](README.md#compatibility-and-tests). The tests read game code from your own installation where required.

| Test | Coverage |
| --- | --- |
| [Campaign and creatures](test-voraxis.mjs) | Growth, launch timing, local and cross-system travel, interceptions, diplomacy, garrisons, settlement production, feeding, recovery, air defences, tracker and purge |
| [Shield and acid](test-voraxis-shields.mjs) | Armour penetration, partial shield charges, acid duration and refresh, shield recharge delay and combat healing |
| [Orbital combat](test-ark-combat.mjs) | Game spawn, steering, fire and damage functions against a stationary target. A lone Ark spawned with 1,700 hull, fired three guns and retreated below 425 HP. This is an isolated combat check. Player weapons are stubbed. The test also loads the bundled renderer and checks the animated 72-part model. |
| [Pod redeployment](test-voraxis-redeploy.mjs) | Cancellation, launch, old saves, longer injuries and the four affected soldiers from an Eldeth checkpoint. The live race was tested through campaign hooks. |
| [Save migration](test-voraxis-upgrade.mjs) | Actual 0.7.1 and 1.0.1 campaign hooks with simulated events, including existing flights, partial clears, saved injuries, shared production and a second reload |

In a separate campaign simulation with 39 planets and no interceptions, eight planets were infected at 32 campaign hours and 24 at 96 hours. Results depend on the galaxy, eligible targets and player actions.

**Keep a pre-mod backup.** The game's missing-mod cleanup can leave numbered sites behind. To remove the Hive from a campaign, disable the mod and load a save from before activation.
