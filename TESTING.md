# Voraxis Hive 1.0.0 test notes

The release targets Dropnauts 0.1.0 on Windows, build `0.1.0+20261218.0441.aa7ceaa0` with game module `BvNZvVKJ`. The [player ZIP](https://github.com/celticarms/Voraxis-Hive/releases/download/v1.0.0/Voraxis-Hive-1.0.0.zip) contains the manifest, game script, ship registry and field guide. Tests and their input saves stay outside that ZIP.

## In the game

- **Clean campaign.** With only Voraxis enabled, the [campaign setup screen](docs/new-campaign.jpg) included the additional faction. The first outbreak began at 600 campaign seconds. The saved Spore clock showed the full 60 minutes minus the time since arrival. A restart and second save preserved that progress.
- **Upgrade from 0.7.1.** A copied campaign with Beyond Mk III enabled retained three cleared outposts on [Eldeth I](docs/eldeth.jpg). The outpost clock converted from 60 to 30 minutes. Another world's Nest clock and the shared Ark production clock doubled their remaining time. Both saves matched the expected countdowns after allowing for time played. The second load did not apply the conversion again.
- **Earlier balance tests.** An Atlas squad liberated Eldeth, and production recovered after the purge. A fortified base-game squad with powered cannons, air support and orbital fire brought the crowned Broodmother down to 26 HP before the squad went down. A complete base-game Hive World victory remains unconfirmed. These runs preceded the final Ark and campaign timing changes.

## Automated checks

Use the [commands in the README](README.md#compatibility-and-tests). The tests read game code from your own installation where required.

| Test | Coverage |
| --- | --- |
| [Campaign and creatures](test-voraxis.mjs) | Growth, launch timing, local and cross-system travel, interceptions, diplomacy, garrisons, settlement production, feeding, recovery, air defences, tracker and purge |
| [Shield and acid](test-voraxis-shields.mjs) | Armour penetration, partial shield charges, acid duration and refresh, shield recharge delay and combat healing |
| [Orbital combat](test-ark-combat.mjs) | Game spawn, steering, fire and damage functions against a stationary target. A lone Ark spawned with 1,700 hull, fired three guns and retreated below 425 HP. This is an isolated combat check. Player weapons and visual effects are stubbed. |
| [Save migration](test-voraxis-upgrade.mjs) | Actual 0.7.1 and 1.0.0 campaign hooks with simulated events, including existing flights, partial clears, saved injuries, shared production and a second reload |

In a separate campaign simulation with 39 planets and no interceptions, eight planets were infected at 32 campaign hours and 24 at 96 hours. Results depend on the galaxy, eligible targets and player actions.

**Keep a pre-mod backup.** The game's missing-mod cleanup can leave numbered sites behind. To remove the Hive from a campaign, disable the mod and load a save from before activation.
