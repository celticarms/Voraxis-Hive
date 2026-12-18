# Voraxis Hive 0.4.5

All six species show a red health bar above their model in infestations and army battles. The bar drains from the right and disappears on death or when the model leaves sight.

Spinecasters deal 6 base damage. Quills against the squad use torso damage with no headshot bonus. They retain base rifle range and use the squad's 44 metre sight radius scaled by visibility. At 65% visibility they must close to 28.6 metres and appear in squad vision before firing. All six species have brighter shells for night battles and remain hidden in fog.

The Hive cannot start orbital raids until it has a ship of its own. Other factions can still raid, and ground invasions and infestation spread continue.

Skitterlings now deal 3 base damage and Riftclaws deal 9. Campaign waves keep their pack sizes and give the squad ten extra seconds between attacks.

Galaxy Options shows Voraxis Hive alongside the extra powers. The 3, 4 and 5 buttons select base powers only. The Hive joins automatically at all three settings.

Enable Voraxis Hive and allow its script in Dropnauts. Leave standalone Riftclaw Brood disabled to avoid duplicate encounters. The swarm update targets build BvNZvVKJ. Keep a separate pre-mod save. Loading a campaign with the mod enabled starts an outbreak and saving records faction and ownership changes. Removing the mod does not undo a campaign.

## Inspecting a creature

Select a Voraxis army unit to see its portrait, caste, attack and carapace rating. Section 16 of main.js explains how the game uses the same identity for inspection and casualty messages.

## Alien battle roster

Skitterlings have 10 HP and arrive in packs of up to four. Riftclaws have 48 HP and hunt in pairs. Extra pack members stop spawning at 36 live army Skitterlings or 12 army Riftclaws. Ordinary army arrivals still use the game's own limits. The game still uses company types for strategy and casualty accounting. Section 15 of main.js explains how each tactical unit gets a creature model and attacks instead of a firearm.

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

* 10 seconds - Up to 8, 16 or 24 Skitterlings depending on colony stage, plus four Riftclaws.
* 50 seconds - Hive Warrior, three Spinecasters and up to 4, 8 or 12 Skitterlings. Kill the Warrior to remove its nearby speed and attack-rate boost. Break line of sight to evade spines.
* 100 seconds - The Broodmother arrives. Mature hive worlds also send a Siege Behemoth. The Broodmother hatches up to six Skitterlings every 16 seconds after the first 12 seconds. Infestation hatches stop at 42 active Skitterlings.

Kill the Broodmother to purge the whole planet. Surviving creatures remain dangerous. A purge restores prior ownership where the Hive still holds the planet and prevents reinfection for four campaign cycles. Rival conquests are respected. Clearing the final infestation stops all future spread in that campaign.

Standalone noncampaign encounters retain the original 20, 75 and 145 second wave schedule.

## Learn from the code

**Why are the comments so long?** This mod doubles as a tutorial for first-time modders. The comments explain why the code works the way it does and help you predict what will happen when you change it. If you already know the basics, use the section guide at the top of `main.js` to jump straight to the part you want to edit.

Open `main.js` in a text editor. The numbered comments explain how the mod works. Keep a copy of the original file, try one change at a time and restart Dropnauts after each edit.

- **Tune a wave.** In section 1, change the first Skitterling count from 24 to 12. Section 5 scales that count for each campaign stage. On a fresh spore world, expect up to four instead of eight.
- **Change the model.** In section 6, change the last palette color from `0xff922b` to `0x33ffcc`. Look for color slot 4 in section 7 to predict which parts change. The separate emissive color adds a warm glow.
- **Trace a victory.** Start at `seed` in section 10. Search for `serial`, then `vxSerial`, then `faunaKilled`. The same number connects a new outbreak to the Broodmother that can end it. Follow `purge` back to section 11 to see how the previous owner gets the planet back.

