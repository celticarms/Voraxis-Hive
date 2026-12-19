# Voraxis Hive 1.0.1

This update restores compatibility with Dropnauts for Windows `0.1.0+20261219.0438.0bd3b852`. It keeps the 1.0 balance and campaign timers.

- Soldiers selected for an immediate pod drop stay with their squad. A stale infection treatment timer can no longer pull them out of combat. They still need treatment after extraction.
- Off-screen colonies keep the correct food and supply penalties when the game processes several settlements together. Healthy colonies keep their normal output.
- Older saves keep their creatures, outposts and progress. The Hive uses its own IDs for wildlife and outpost data. Campaign seeds now determine reinforcement rolls and Skyreaver patrol sizes.
- Changes made in the tracker use the game's host order API. Live co-op remains untested.

**Back up your campaign before updating.** Keep your pre-mod save if you ever want to remove the Hive. Disabling it can leave numbered sites on the map.

Use [Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=3858662106) or the [Windows ZIP](https://github.com/celticarms/Voraxis-Hive/releases/download/v1.0.1/Voraxis-Hive-1.0.1.zip). Install one copy. For a manual update, close the game, move the old `local.voraxis` folder outside `mods`, then extract the ZIP into `%APPDATA%\Dropnauts\mods`. In **Mods**, enable the Hive, approve **Run Code** for the updated files and select **Reload mods**. Press **Ctrl+Shift+H** in a campaign to open the tracker.

**Looking for a graphic designer (GD) or 3D artist** to update the creatures and Spore Ark. [Share your portfolio and the model you’d like to work on](https://github.com/celticarms/Voraxis-Hive/issues/new).

[Field guide](https://github.com/celticarms/Voraxis-Hive/blob/v1.0.1/local.voraxis/README.md) · [Test results and limitations](https://github.com/celticarms/Voraxis-Hive/blob/v1.0.1/TESTING.md) · [Report an issue](https://github.com/celticarms/Voraxis-Hive/issues)
