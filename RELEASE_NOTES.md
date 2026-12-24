# Voraxis Hive 1.0.16

By **celticarms** · [Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=3858662106)

## Startup fix for Dropnauts build 27638004

Voraxis 1.0.15 could stop at “cannot register wildlife” before the campaign loaded. This patch reconnects the Hive to the updated creature, unit, ship, combat, health bar and campaign systems. It preserves all models, swarm sizes, balance, timers and save data.

You can leave C++ pathfinding enabled. Dropnauts handles automatic fallback. In offline tests, Skitterlings found a way around a blocked route after simulated startup refusal, disconnection and timeout. Voraxis Hive loaded alongside 13 other mods on Steam build 27638004. The tracker appeared before and after a campaign reload with orbital raids enabled. Native C++ performance and frame rates remain unverified.

Back up your campaign and custom models before updating. Check **Mods → Run Code** and select **Reload mods**. Make sure everyone in co-op has the same version and files. A manual copy takes priority over Workshop.

[Compatibility checks](https://github.com/celticarms/Voraxis-Hive/blob/v1.0.16/TESTING.md) · [Field guide](https://github.com/celticarms/Voraxis-Hive/blob/v1.0.16/local.voraxis/README.md) · [Model gallery](https://github.com/celticarms/Voraxis-Hive/blob/v1.0.16/docs/creatures.png)

**Balance passes are ongoing.** Please include your game build, difficulty and infestation stage when you [send feedback](https://github.com/celticarms/Voraxis-Hive/issues/new). Live co-op remains untested. Beyond Mk III is optional and distributed separately.

**Looking for a graphic designer (GD) or 3D artist** to update the creatures and Spore Ark. [Share your portfolio and the model you’d like to work on](https://github.com/celticarms/Voraxis-Hive/issues/new).
