# Voraxis Hive 1.0.0

The Hive now defends the skies above its colonies, hunts larger settlements more often and sends a crowned Hive Broodmother into the last wave on a Hive World. You can play with the base game or with Beyond Mk III.

**Keep a save from before you enable the mod.** Disabling the Hive can leave numbered landing sites on a campaign map. To play without the Hive again, disable it, restart Dropnauts and load your original save.

**Looking for a graphic designer (GD) or 3D artist.** We’re updating the Voraxis creature and Spore Ark models. If you’d like to help, [open a GitHub issue](https://github.com/celticarms/Voraxis-Hive/issues/new) with a link to your portfolio and tell us which model you’d like to work on. Low-poly examples are especially welcome.

## Changes since 0.7.1

- **Spore Arks.** The first Ark and local flights take 10 campaign minutes. Crossing a lane takes 20. Hull doubles from 850 to 1,700, speed falls from 58 to 30 and turn rate drops from 0.46 to 0.20. The three guns keep their damage and range.
- **Slower expansion.** At standard settings, Spores last 60 campaign minutes and the Nest lasts another 120. The first Hive World then spends 240 minutes growing an Ark. The earliest expansion launch is **7 campaign hours after the founding outbreak**, or **1 hour 45 minutes at 4×** without pauses. The Hive can launch one more Ark every 240 campaign minutes if a route is available.
- **Air defences.** Skyreaver patrols and Spore Spires guard outdoor landing zones from the first stage. Hive Worlds add a Hive Lance. Each destroyed defence grows back after 30 campaign minutes unless you purge the planet.
- **Outpost assaults.** Fresh garrisons include all six ground species. If troops linger outside after an intermediate clear, mixed packs start arriving after two game minutes. The oldest cleared outpost now returns every **30 campaign minutes**, down from 60.
- **Settlements.** Larger colonies attract bigger packs at shorter intervals while troops are exposed. Hive Worlds cut food production by 75% and supply production by 50%, even while you are away. Colonists bury Hive bodies instead of processing them for food.
- **Combat.** Wounded predators can eat nearby Skitterlings while regenerating. Spinecaster quills and Siege Behemoth horns pierce armour and can bypass part of an Atlas shield. Squad healing on a Hive World drops by half during combat and for ten seconds afterward.
- **The final fight.** Clear twelve outposts on a Hive World and reach wave nine to face the crowned Hive Broodmother. She starts at 12,000 HP, regenerates 0.25% per game second and can regain 80 HP per meal. Her acid burns for eight seconds and interrupts Atlas shield recharge.
- **Campaign controls.** Press **Ctrl+Shift+H** for rebuild and Ark countdowns, infection status, a field guide and settings for future reinforcement sizes and infestation timing.

## Install or update on Windows

1. Close Dropnauts. If updating, back up your current campaign and move the old `local.voraxis` folder outside your mods directory.
2. Download [Voraxis-Hive-1.0.0.zip](https://github.com/celticarms/Voraxis-Hive/releases/download/v1.0.0/Voraxis-Hive-1.0.0.zip) and extract it into `%APPDATA%\Dropnauts\mods`. Check for `local.voraxis\mod.json` directly inside that directory.
3. Enable **Voraxis Hive**, allow code and disable standalone **Riftclaw Brood**. Restart the game and open the tracker after loading your campaign.

Upgrading from 0.7.1 doubles the time remaining on active Spore, Nest and Ark production timers and halves the time remaining on outpost rebuilds. This one-time conversion preserves the percentage completed. Arks already in flight keep their arrival times. To return to 0.7.1, restore both the old mod folder and the save you made before updating.

This release targets Dropnauts build `BvNZvVKJ`. Future game updates may change the modules the mod uses. An orbital battle saved in progress can retain the old Ark hull. New encounters use 1,700 hull. A full Hive World victory with base-game equipment remains unconfirmed in playtesting.

[Field guide](https://github.com/celticarms/Voraxis-Hive/blob/v1.0.0/local.voraxis/README.md) · [Version history](https://github.com/celticarms/Voraxis-Hive/blob/v1.0.0/HISTORY.md) · [Report an issue](https://github.com/celticarms/Voraxis-Hive/issues)
