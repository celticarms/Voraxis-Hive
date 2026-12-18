# Voraxis Hive 0.7.1

## Voraxis infection

Any Hive attack that costs a soldier HP infects them. Repeated hits do not stack. Check **Ctrl+Shift+H** for infected soldiers and remaining treatment time. Extract them, including anyone still able to walk. Treatment takes at least 90 campaign seconds after evacuation (about 22.5 seconds at 4×). Other injuries or waiting for a bed can delay release. Check the reserve roster after treatment. Infection causes no extra combat damage.

All six species show a red health bar above their model in infestations and army battles. The bar drains from the right and disappears on death or when the model leaves sight.

Spinecasters deal 6 base damage. Quills against the squad use torso damage with no headshot bonus. They retain base rifle range and use the rifle's targeting range scaled by visibility. At 65% visibility they must close to 20.8 metres and appear in squad vision before firing. All six species have brighter shells for night battles and remain hidden in fog.

**Spore Arks** carry the Hive between planets and raid ships over mature Hive worlds. Each living ship has 850 hull, three guns, a violet carapace, paired tusks and pulsing amber spore sacs.

Press **Ctrl+Shift+H** to see the destination and countdown. Drag the **Voraxis Hive** heading to move the tracker. It remembers its position when reopened during the same session and stays inside the game window when resized. Be in orbit above that planet when the Ark arrives. Destroy it or force it to flee to stop that delivery. If you withdraw, are forced to retreat, or miss the interception, a surviving Ark can seed the planet. Destroying a patrol leaves existing nests and ground creatures intact. An interception costs the Hive that delivery. Its next launch still has to wait for production.

Skitterlings now deal 1 base damage and Riftclaws deal 9. Campaign waves keep their pack sizes and arrive twice as often as in 0.7.0.

Galaxy Options shows Voraxis Hive alongside the extra powers. The 3, 4 and 5 buttons select base powers only. The Hive joins automatically at all three settings.

Enable Voraxis Hive and allow its script in Dropnauts. Leave standalone Riftclaw Brood disabled to avoid duplicate encounters. The Spore Ark update targets build BvNZvVKJ. Keep a separate pre-mod save. First activation launches a founding Ark and saving records faction and ownership changes. Removing the mod does not undo a campaign.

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

The first Ark approaches from deep space for 60 campaign seconds. Stopping it prevents the founding outbreak. Existing saves keep their colonies. On the first load after updating, existing Hive countdowns lose half their remaining time. Colonies without saved timers receive the new full stage duration. Subsequent saves preserve time remaining. Flights resume with their remaining travel time after loading. The war log records incoming Arks and outbreaks.

Voraxis refuses truces and ceasefires. Relations with other powers show hostile while either side lacks both systems and armies, then war once both have forces. Existing Hive agreements are cleared when the campaign loads. Old news stays in the log.

Each planet follows its own clock from the moment spores land. Press **Ctrl+Shift+H** to see time remaining in campaign minutes.

| Stage | Duration |
| --- | --- |
| Spores | 30 minutes |
| Nest | 60 more minutes |
| Hive world | Until the Broodmother is killed |

The first Hive world starts a shared 120-minute production timer. The first expansion Ark can launch three and a half campaign hours after the founding spores land. Each launch starts another two hours of production for the whole faction. If no route is available, the Hive holds one ready Ark and checks again every 150 seconds. Ordinary orbital patrols do not spread spores.

The flight clock starts at launch. Travel takes 45 seconds within a system or 90 seconds across one lane. Spores only land after arrival. Losing the source colony or travel lane cancels the delivery. The Hive claims a system when it holds more than half its planets. Anchor systems and systems containing protected worlds cannot be claimed automatically. Starting worlds and active player outposts are exempt from infestation.

## Unlocking the Broodmother

Open the infected planet's **Site List** and land at a numbered **Voraxis Outpost**. Destroy its Hive Spire and all guards. Each site counts once until it regrows. Player settlements and other factions' camps never count.

| Stage | Skitterlings | Riftclaws | Warriors | Spinecasters | Siege Behemoths | Total guards |
|---|---:|---:|---:|---:|---:|---:|
| Spores | 8 | 2 | 1 | 0 | 0 | 11 |
| Nest | 14 | 4 | 2 | 2 | 0 | 22 |
| Hive World | 20 | 6 | 3 | 3 | 1 | 33 |

An active outpost keeps its losses across visits and gains eleven reinforcements each time the infestation advances. A rebuilt outpost gets the full garrison for the current stage.

**Ctrl+Shift+H** shows the cleared count and the next rebuild. Each planet starts its own 60-minute campaign countdown on the first clear. When it expires, the oldest cleared outpost regrows. The next rebuild takes another 60 minutes. Clearing other sites preserves the current countdown. For example, if you clear two sites 30 minutes apart, the first returns at minute 60 and the second at minute 120.

Clears carry forward as the infestation matures. A new infestation starts from zero. If an outpost regrows or the stage increases during the assault, clear the remaining targets to unlock a fresh fight. An old Broodmother can no longer purge the planet.

After the last clear, stay outdoors for the first wave or deploy at another outdoor site on that planet. Old saves with existing colonies receive the new outposts on load. Previously spawned bosses cannot bypass this requirement.

## Fighting the waves

The following times start when the fight unlocks and the squad is deployed outdoors. Squad deployment time pauses during native waves and extraction. Blocked spawn terrain may delay reinforcements.

Each stage adds three waves. The warning shows the current wave and total. Times below count active deployment time. Surviving creatures can overlap with later waves.

| Stage | Outposts required | Waves | Broodmother arrival |
| --- | ---: | ---: | ---: |
| Spores | 3 | 3 | 50 sec |
| Nest | 6 | 6 | 2 min 5 sec |
| Hive World | 12 | 9 | 3 min 20 sec |

Each set starts 75 seconds after the previous set. The first set begins at deployment.

* 5 seconds into the set, four Riftclaws arrive with up to 8, 16 or 24 Skitterlings depending on the stage.
* At 25 seconds, a Hive Warrior arrives with three Spinecasters and up to 4, 8 or 12 Skitterlings.
* At 50 seconds, the earlier sets send a Hive Warrior, four Riftclaws and up to 8 or 12 Skitterlings. The final set sends the Broodmother instead. Hive Worlds also send a Siege Behemoth.

The Broodmother hatches up to ten Skitterlings every 6 seconds. Infestation hatches stop at 42 active Skitterlings.

Broodmothers have 35% armour and deal 20 base melee damage. Their starting health depends on the planet when they spawn. Spores give 650 HP, a Nest gives 900 HP and a Hive World gives 1,200 HP. Away from an infestation they have 650 HP. Army brood carriers share these stats and hatch up to ten Skitterlings every 6 seconds with a target, subject to the army cap.

Kill the Broodmother to purge the whole planet. Surviving creatures remain dangerous. A purge restores prior ownership where the Hive still holds the planet and prevents reinfection for four 150-second maintenance cycles. A rival can take a mature world and stop its launches, but the infestation remains until purged. Clearing the final infestation stops all future spread in that campaign.

Standalone noncampaign encounters use waves at 10, 37.5 and 72.5 seconds.

## Learn from the code

**Why are the comments so long?** This mod doubles as a tutorial for first-time modders. The comments explain why the code works the way it does and help you predict what will happen when you change it. If you already know the basics, use the section guide at the top of `main.js` to jump straight to the part you want to edit.

Open `main.js` in a text editor. The numbered comments explain how the mod works. Keep a copy of the original file, try one change at a time and restart Dropnauts after each edit.

- **Follow a flight.** Section 12 saves the origin, destination and time remaining. Follow the battle ID through the encounter ending to see why a patrol cannot deliver spores. Section 17 builds the living hull from mirrored shapes.
- **Tune the campaign.** Look for sporesTime, nestTime and arkTime in main.js. Each uses campaign minutes. Section 12a explains why a new colony gets a full stage even if its Ark arrives during fast-forward.
- **Tune a wave.** In section 1, change the first Skitterling count from 24 to 12. Section 5 scales that count for each campaign stage. On a fresh spore world, expect up to four instead of eight.
- **Change the model.** In section 6, change the last palette color from `0xff922b` to `0x33ffcc`. Look for color slot 4 in section 7 to predict which parts change. The separate emissive color adds a warm glow.
- **Trace a victory.** Start at `seed` in section 10. Follow `postRole`, `bossRole` and `faunaKilled`. The outbreak number and rebuild history keep old kills from counting twice. Follow `purge` back to section 11 to see how the previous owner gets the planet back.

