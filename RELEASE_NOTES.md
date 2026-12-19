# Voraxis Hive 1.0.10

**Balance passes are ongoing.** Ironclad can overrun a fortified base even with endgame equipment. [Tell us how your squad fared](https://github.com/celticarms/Voraxis-Hive/issues/new) and include the difficulty, infestation stage and loadout.

## What's new since 1.0.6

- **Build your own creatures.** Edit the ten JSON models to change shapes and colours. Parts follow the existing animation joints, so a new horn follows the bite without changing combat. [Try the eye-colour and horn examples](https://github.com/celticarms/Voraxis-Hive/blob/v1.0.10/local.voraxis/models/README.md).
- **Skitterlings animate on the GPU** on the tested Windows build. Their models share matching vertices while keeping all 35 pieces, 880 triangles and moving shadows. The swarm sizes are unchanged.
- **Scouts can reach the squad sooner.** They take a direct route when the way is clear. Blocked routes still use the game's navigation system.
- **Creature health bars follow the game settings.** The Hive respects fog and the Auto and Always display options.

In two pairs of Ironclad replays, the GPU took about 44% less time to draw groups of 500 or more visible Skitterlings compared with the 1.0.9 test build. The game averaged about 66 FPS on both builds after loading settled. [Short stalls can still happen after loading](https://github.com/celticarms/Voraxis-Hive/blob/v1.0.10/docs/rendering-1.0.10.md).

## Updating

Back up your campaign and any custom models. Choose [Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=3858662106) or the [Windows ZIP](https://github.com/celticarms/Voraxis-Hive/releases/download/v1.0.10/Voraxis-Hive-1.0.10.zip). Keep one copy installed. For a manual update, close Dropnauts, move the old folder outside `mods` and extract the ZIP into `%APPDATA%\Dropnauts\mods`. Keep the entire `models` folder. In **Mods**, enable Voraxis Hive, approve **Run Code** for the updated files and select **Reload mods**. Beyond Mk III is optional and distributed separately.

Tested in single-player on Dropnauts for Windows `0.1.0+20261219.0438.0bd3b852`. Live co-op remains untested. Keep a pre-mod save if you plan to remove the faction.

**Looking for a graphic designer (GD) or 3D artist** to help update the creatures and Spore Ark. [Share your portfolio and the model you’d like to work on](https://github.com/celticarms/Voraxis-Hive/issues/new).

[Field guide](https://github.com/celticarms/Voraxis-Hive/blob/v1.0.10/local.voraxis/README.md) · [Tests and limitations](https://github.com/celticarms/Voraxis-Hive/blob/v1.0.10/TESTING.md)
