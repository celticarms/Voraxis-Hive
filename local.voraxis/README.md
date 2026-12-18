# Voraxis Hive 0.3.1

Galaxy Options shows Voraxis Hive alongside the extra powers. The 3, 4 and 5 buttons select base powers only. The Hive joins automatically at all three settings.

Enable Voraxis Hive and allow its script in Dropnauts. Leave standalone Riftclaw Brood disabled to avoid duplicate encounters. This release was tested with build BvNZvVKJ in a staged battle using a separate copy of Slot 7 and extra health on both sides. Keep a separate pre-mod save. Loading a campaign with the mod enabled starts an outbreak and saving records faction and ownership changes. Removing the mod does not undo a campaign.

## Alien battle roster

Voraxis now has its own roster. The game still uses company types for strategy and casualty accounting. Section 15 of main.js explains how each tactical unit gets a creature model and attacks instead of a firearm.

| Battle role | Voraxis creature |
| --- | --- |
| Runner, stalker | Skitterling |
| Raider, zealot, ordinary infantry | Riftclaw |
| Marksman, grenadier, rocketeer | Spinecaster |
| Officer, sapper | Hive Warrior |
| Heavy, shield, vehicle or drone spawn | Siege Behemoth |
| Corpsman | Broodmother |

The mix depends on the encounter. Only the infestation objective's Broodmother carries the colony ID that lets her death purge a planet. Other factions can still send their own soldiers to the same battlefield. Strategic auto-resolution uses the game's company calculations.

## Find and fight the Hive

Press Ctrl+Shift+H to toggle the infestation tracker. The campaign war log also reports outbreaks. Each campaign starts with one infected world. The Hive joins the war against the existing powers and expands through spores. Infestation waves use the same six species as faction battles.

Voraxis refuses truces and ceasefires. Relations with other powers show hostile while either side lacks both systems and armies, then war once both have forces. Existing Hive agreements are cleared when the campaign loads. Old news stays in the log.

Every five minutes of campaign time, spores become a nest and nests become hive worlds. Once a hive world exists, up to one new planet becomes infected each cycle, in a mature colony's system or one travel lane away. The Hive claims a system when it holds more than half its planets. Anchor systems and systems containing protected worlds cannot be claimed automatically. Starting worlds and active player outposts are exempt from infestation.

Deploy outdoors on an infected planet and remain on the ground. Squad deployment time pauses during native waves and extraction. Blocked spawn terrain may delay reinforcements.

* 10 seconds - Skitterlings and Riftclaws. Larger colonies send more Skitterlings.
* 40 seconds - Hive Warrior, Spinecasters and reinforcements. Kill the Warrior to remove its nearby speed and attack-rate boost. Break line of sight to evade spines.
* 80 seconds - The Broodmother arrives. Mature hive worlds also send a Siege Behemoth. The Broodmother hatches up to three Skitterlings every 16 seconds after the first 12 seconds, capped at 12 active Skitterlings.

Kill the Broodmother to purge the whole planet. Surviving creatures remain dangerous. A purge restores prior ownership where the Hive still holds the planet and prevents reinfection for four campaign cycles. Rival conquests are respected. Clearing the final infestation stops all future spread in that campaign.

Standalone noncampaign encounters retain the original 20, 75 and 145 second wave schedule.

## Learn from the code

**Why are the comments so long?** This mod doubles as a tutorial for first-time modders. The comments explain why the code works the way it does and help you predict what will happen when you change it. If you already know the basics, use the section guide at the top of `main.js` to jump straight to the part you want to edit.

Open `main.js` in a text editor. The numbered comments explain how the mod works. Keep a copy of the original file, try one change at a time and restart Dropnauts after each edit.

- **Tune a wave.** In section 1, change the first Skitterling count from 8 to 4. Section 5 scales that count for each campaign stage. On a fresh spore world, expect up to two instead of three.
- **Change the model.** In section 6, change the last palette color from `0xff922b` to `0x33ffcc`. Look for color slot 4 in section 7 to predict which parts change. The separate emissive color adds a warm glow.
- **Trace a victory.** Start at `seed` in section 10. Search for `serial`, then `vxSerial`, then `faunaKilled`. The same number connects a new outbreak to the Broodmother that can end it. Follow `purge` back to section 11 to see how the previous owner gets the planet back.

