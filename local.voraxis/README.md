# Voraxis Hive 1.0.19

By **celticarms** · [GitHub](https://github.com/celticarms/Voraxis-Hive) · [Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=3858662106)

Local factions could borrow the name of a Voraxis outpost. A “Voraxis Directorate” with human engineers was a separate group of Technocrats. This update prevents the mix-up and corrects saved names when the founding site confirms the connection. Troops, territory and progress stay unchanged. Press **Ctrl+Shift+H** to track the actual Hive.

**Balance passes are ongoing.** We’re still tuning swarm sizes and combat difficulty. On Ironclad, the first wave can overrun a fortified settlement even with an endgame squad. If a fight feels too easy or too hard, tell us your difficulty, infestation stage, squad gear and what happened. [Share feedback on GitHub](https://github.com/celticarms/Voraxis-Hive/issues/new) or in the [Workshop comments](https://steamcommunity.com/sharedfiles/filedetails/?id=3858662106).

**Keep a separate save from before enabling the Hive.** To return to a clean campaign, disable the mod and load that save. Dropnauts can remove the faction and still leave numbered landing sites on your planets. Avoid overwriting your original save when testing an update.

## Install or update on Windows

1. Back up your campaign and close Dropnauts. For an update, move your old `local.voraxis` folder out of the mods directory.
2. Extract `Voraxis-Hive-1.0.19.zip` into `%APPDATA%\Dropnauts\mods`. Check that `local.voraxis\mod.json` sits directly inside the mods directory. Back up any custom models before updating.
3. Enable **Voraxis Hive** and allow code in the Mods menu. Leave standalone Riftclaw Brood disabled to avoid duplicate encounters. Select **Reload mods**.
4. Open a campaign and press **Ctrl+Shift+H** to check your tracker. Beyond Mk III is optional.

Upgrading from 0.7.1 keeps cleared outposts and halves the remaining time on active outpost rebuilds once. A site that had 42 minutes left now has 21 minutes left. The update doubles the remaining time on Spore, Nest and Ark production clocks once to preserve the percentage completed. Arks already in flight keep their original arrival times. To go back to the previous version, restore both the old folder and the backup save you made before updating.

This release targets Dropnauts for Windows `0.1.0+20261229.0325.d04f608e` (module `BXxf1g9f`). After updating, check **Mods → Run Code** and approve the new files if prompted. Keep only one copy installed. A manual copy takes priority over a Workshop subscription. For co-op, match mod versions, files, load order and script permissions on every machine. Live co-op has not been tested.

The Hive uses the documented API for factions, rosters, system registration and settings orders. Wildlife, orbital enemies, combat and remote production also rely on game internals outside the supported API. Future game updates can change them. The 1.0.1 update converts older wildlife IDs when you load a save. It keeps health, outpost progress and infestation timers intact.

If an update breaks loading, check **Mods → Show Problems** and include the error and your game version in a [bug report](https://github.com/celticarms/Voraxis-Hive/issues).

## Before you land

**Fresh FOBs get 10 campaign minutes to fortify on every difficulty.** The timer starts when troops reach the surface on an infested planet. At 4× that gives you 2 minutes and 30 seconds. Watch the countdown on the battlefield or open **Ctrl+Shift+H**. Use the time to build power, place turrets and bring in ammunition.

This delay covers the site's Hive garrison, ground waves, Skyreavers and local anti-air, including a fresh landing for the Broodmother assault. Orbital raids, unrelated enemies, production losses and the planet's outpost rebuild clock remain active. The deadline stays with that landing site for the infestation. Leaving, reloading or unlocking the boss again cannot renew it. Existing forts, ongoing battles and established settlements keep their normal schedules.

Founding a permanent outpost during setup keeps the remaining time. At zero, the first attack scales with the new population. Subsequent attacks use the settlement schedule. To pursue the Broodmother, leave the assault site as a temporary FOB or land at another eligible site.

When your ship reaches an infested planet, check the arrival warning for air defences and production losses. Open **Ctrl+Shift+H** for incoming Spore Arks and outpost rebuilds. The live countdowns use campaign minutes and seconds. Expand **Field guide & campaign settings** for creature tactics.

**Bring food cargo for a permanent settlement.** Standard resupply delivers supplies. A base can go hungry while the ship has full food stores. A temporary FOB covers missing rations from its supplies.

While you are on site, the Hive warns you at three minutes of food remaining at the current deficit, at ten supplies, and when either store runs out. After a shortage, the warnings reset when food covers more than four minutes or production catches up, and when supplies climb above 15.

### How the Hive draws a swarm

On supported builds, the GPU animates all ten JSON models. That includes the two Broodmother forms, Skyreaver wings, Spinecaster shots and the three rooted structures. Wildlife shares a mesh per species. Army units and drones keep their own movement and timing. Combat, visibility, health bars and swarm sizes are unchanged. Sections 8 and 8a of `main.js` explain how the CPU and GPU use the same joints.

This experiment uses private Three.js shader hooks checked offline against the Windows build listed above. If the renderer, library version or required shader layout differs, the Hive uses its previous CPU animation. Frame rates can still drop during a large attack.

On open ground, Skitterlings can move toward the squad immediately while their first route searches are spread over roughly 1.3 game seconds. A scout can also take a straight route to the target cell when the path is clear. The game handles obstacles, weighted terrain and movement between map sections. The route checks use private game functions that can change with updates.

### Campaign difficulty

Open **Ctrl+Shift+H** to see the campaign's swarm size and creature bonuses. Each step doubles the mobile creatures in a group. Their health and attack damage rise by ten percentage points per step. The numbers below are for one scout wave.

| Preset | Group size | HP and damage | Spores Skitterlings | Nest Skitterlings | Hive World Skitterlings | Riftclaws at every stage |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Recruit | 1× | Base | 48 | 96 | 190 | 4 |
| Veteran | 2× | +10% | 96 | 192 | 380 | 8 |
| Ironclad | 4× | +20% | 192 | 384 | 760 | 16 |

**One Broodmother remains the purge target.** Her stats stay the same. Her escorts and hatchlings scale, as do outpost guards, regular brood carriers, settlement attacks, post-clear packs, army groups and Skyreaver patrols. Spires, Hive Lances, Spore Arks, campaign timers and other wildlife keep their previous rules. Terrain can limit how many creatures fit. Large waves may slow the game.

Use Recruit as the baseline for the counts, health and damage below. HP rounds to the nearest whole point. A Hive World outpost on Ironclad has one spire and 132 guards. A Skitterling has 12 HP and deals 1.2 base damage before armour. The final Hive Broodmother still has 12,000 HP.

Dropnauts applies its own combat settings to soldiers and drones. Voraxis counts the built-in Ironclad damage bonus once. Recruit's army reductions, custom combat sliders and anti-air modifiers still apply. The preset determines swarm size even if you adjust a slider. Saves without a preset use base values. Cleared outposts stay cleared and previously rolled reinforcements keep their original size.

### Optional campaign settings

Both settings start at **100%**. Choose 75%, 100% or 125% in the field guide. The highlighted value is saved with this campaign. The tables below show standard settings.

| Setting | What changes | What stays the same |
| --- | --- | --- |
| Reinforcement size | Newly rolled settlement and post-clear packs | Garrison sizes, boss waves, attack frequency and existing packs |
| Stage and Ark production time | Newly started Spore, Nest and Ark production timers. At 75% the Hive spreads faster. | Existing countdowns, flight times, outpost rebuilds and orbital raid settings |

### Leaving a settlement

Infestation penalties continue while you are away, even if you withdraw the entire squad. A Hive World that would normally produce 20 food and 10 supplies per minute now produces 5 of each before consumption and upkeep. Check food stores before leaving. Purging the planet restores normal production on the next economy update.

### Air defence on infected planets

Each outdoor landing zone gets a Spore Spire and a randomized Skyreaver patrol. Expect **1–2 Skyreavers at Stage 1**, **2–3 at Stage 2**, and **3–5 at Stage 3**. The campaign saves each site's roll for that stage. Stage 3 also adds a Hive Lance. Destroying air defences does not affect the Broodmother gate.

| First appears | Defender | Threat |
| --- | --- | --- |
| Spores | Spore Spire | Explosive spores at 80 m. Aircraft within 9 m of a burst risk splash damage. |
| Spores | Skyreaver | Independent flyer that patrols the pad, attacks ground targets and intercepts aircraft at 46 m. Anti-drone weapons can shoot it down. |
| Hive World | Hive Lance | Heavy anti-air shot at 145 m every nine seconds. |

Each kill starts its own 30-minute campaign timer at that site. Destroy all active defences to open a temporary flight corridor. The first defence you killed returns first. A stage increase can also bring a new threat. Purging stops regrowth. Other factions’ air defences still apply.

### Defending a settlement

The Hive tracks residents at permanent outposts. Crossing a population threshold scales the remaining countdown. Each attack rolls a fresh delay. Packs approach deployed troops, so keep your squad near the buildings you want to protect.

| Residents | Campaign minutes | Pack size multiplier | Hive World attackers |
| --- | ---: | ---: | ---: |
| 0–19 | 10–15 | 1× | 50–75 |
| 20–39 | 8–12 | 1.25× | 63–94 |
| 40–59 | 6–9 | 1.5× | 75–113 |
| 60–99 | 4–6 | 1.75× | 88–131 |
| 100+ | 3–5 | 2× | 100–150 |

The timer runs while your squad is outdoors at the active settlement. It pauses during the game’s own attack waves or when no troops are exposed. Saving and loading preserves the remaining time. A destroyed settlement or purged planet receives no new Hive packs. These fights do not count toward the Broodmother unlock.

Spinecaster quills have 10 armour penetration (AP). Siege Behemoth horns have 14 AP on ordinary hits and charges. AP reduces the armour counted for that hit and leaves the suit intact.

Against Beyond Mk III's AX-7 Atlas, part of the damage remaining after armour and suit protection bypasses the shield. Quills bypass 25%, normal horn strikes 50%, charges 75% and Hive Broodmother acid 50%. A nearly empty shield only absorbs what it has left. Other attacks use normal shield rules.

On stage 3 Hive Worlds, deployed soldiers recover half as much HP while the squad fights and for 10 seconds after the last shot or hit. This leaves shipboard treatment, revivals and Hive regeneration unchanged.

Only the crowned Hive Broodmother spits acid. Her first shot takes three seconds to ready. Subsequent shots have a six-second cooldown. She needs line of sight outside biting distance, up to rifle range in clear weather. Acid burns for eight seconds at 16 base torso damage per second with 14 AP, for 128 base damage before mitigation. Another hit refreshes the duration without stacking. Atlas shields cannot recharge during a burn. Their normal five-second delay starts after the last tick.

Clearing an outpost gives you two game minutes to extract (30 seconds at 4×). If troops remain outside, mixed packs arrive every two minutes, even during pickup. Packs roll 15–25 creatures at stage 1, 30–45 at stage 2 and 50–75 at stage 3. They approach from two directions (three on Hive Worlds) when terrain permits. Each attack can be a swarm (35%), hunting pack (25%), spine battery (20%), armoured assault (15%) or brood assault (5%). Armoured assaults add one Behemoth per stage. Brood assaults bring one regular Broodmother. Only the final boss wave can bring the crowned Hive Broodmother. The timer pauses while the site is empty. These attacks leave your clear credit and the 30-minute rebuild clock intact. The last clear starts the Broodmother assault instead.

The crowned Hive Broodmother recovers 0.25% of maximum HP per game second. Other active Voraxis creatures, including ordinary Broodmothers and Skyreavers, recover 1% per game second. Both rates apply in combat. Stationary defences and Spore Arks do not regenerate.

Wounded predators can eat living Skitterlings within 5 metres and in clear sight. A green flash marks a meal. Feeding stacks with passive regeneration and never exceeds maximum health. Each creature has its own cooldown and can feed repeatedly while prey lasts. The crowned Hive Broodmother gets first pick. Skitterlings cannot feed, and numbered outpost guards are protected from being eaten.

| Predator | Feeds below | HP per meal | Game seconds between meals |
| --- | ---: | ---: | ---: |
| Hive Broodmother | 100% | 80 | 3 |
| Broodmother | 75% | 60 | 3 |
| Siege Behemoth | 60% | 100 | 5 |
| Hive Warrior | 50% | 45 | 5 |
| Riftclaw or Spinecaster | 40% | 15 | 5 |
| Skyreaver | 40% | 20 | 5 |

Broodmothers try to stay 20–30 metres from your squad. They approach slowly, reposition behind the swarm and bite in self-defence within 3 metres. They stay within 14 metres of their nest after first contact. Closing within 10 metres can trigger an early hatch once every six seconds, except at outposts.

Two, four or eight Hive Warriors can screen the Hive Broodmother on Recruit, Veteran or Ironclad. Her defensive bite deals 32 base damage. Below half health she falls back toward the nest and hatches every four seconds. Below a quarter she hatches every two seconds.

On a Hive World, look for the **Hive Broodmother** in wave 9. She is 25% larger than an ordinary Broodmother and has a crown of five ivory spines with glowing amber markings. She starts with 12,000 HP and regenerates 30 HP per game second. The tracker and final wave alert identify her by name.

Every fresh outpost and full planetary assault includes all six Voraxis species. **Only the final-wave Broodmother can purge the planet.** At an outpost, kill the guarding Broodmother along with the rest of the garrison and its Spire.

## Feeding a FOB on an infested planet

You can build a forward operating base on an infested planet. Check **Ctrl+Shift+H** for the local food penalty before committing a squad. The penalty follows the planet, including when you leave a squad at a FOB and switch sites.

| Infestation | Food produced | Supplies produced | Greenhouse output per minute |
| --- | ---: | ---: | ---: |
| None or purged | 100% | 100% | 5 |
| Spores | 90% | 90% | 4.5 |
| Nest | 75% | 75% | 3.75 |
| Hive world | 25% | 50% | 1.25 |

Soldiers still eat their usual rations. The penalties affect gross production at active FOBs and permanent settlements, including off-screen colonies. Stored goods, orbital deliveries and ship farms are unaffected. Away squads at temporary FOBs keep the food penalty.

Colonists bury Voraxis bodies instead of feeding them to the Soylent Machine. This restriction survives a purge.

Section 18 of `main.js` explains why the game needs two calculations for the same greenhouse.

## Voraxis infection

Sending infected troops straight back down by pod can postpone treatment. They stay on the battlefield and still need to extract for treatment when the fight ends.

Any Hive attack that costs a soldier HP infects them. Repeated hits do not stack. Check **Ctrl+Shift+H** for infected soldiers and remaining treatment time. Extract them, including anyone still able to walk. Treatment takes at least 90 campaign seconds after evacuation (about 22.5 seconds at 4×). Other injuries or waiting for a bed can delay release. Check the reserve roster after treatment. Infection causes no extra combat damage.

**Settings → Gameplay → Unit health bars** also controls the Hive. Like other hostile units, healthy ground creatures have no bar. **Always** shows every wounded creature in sight. **Auto** shows wounded creatures on hover, when targeted by a selected soldier, or below 35% health. It also shows recent hits for five seconds outside dense fights. Above 60 on-screen Hive creatures the recent-hit rule switches off to keep swarms readable. Death and fog hide the bar. Army units and Skyreavers use the game's own unit and drone displays.

Spinecasters deal 6 base damage. Quills against the squad use torso damage with no headshot bonus. They retain base rifle range and use the rifle's targeting range scaled by visibility. At 65% visibility they must close to 20.8 metres and appear in squad vision before firing. All six species have brighter shells for night battles and remain hidden in fog.

**Spore Arks** carry the Hive between planets and raid ships over mature Hive worlds. Each living ship has 1,700 hull, three guns, a violet carapace, paired tusks and pulsing amber spore sacs. An Ark moves and turns more slowly than a frigate. Its guns reach 850 m and it tries to close to 540 m. The Battle Stations banner shows your own hull. Look at the hostile ship’s bar for Ark damage.

Press **Ctrl+Shift+H** to see the destination and countdown. Drag the **Voraxis Hive** heading to move the tracker. It remembers its position when reopened during the same session and stays inside the game window when resized. Be in orbit above that planet when the Ark arrives. Destroy it or force it to flee to stop that delivery. If you withdraw, are forced to retreat, or miss the interception, a surviving Ark can seed the planet. Destroying a patrol leaves existing nests and ground creatures intact. An interception costs the Hive that delivery. Its next launch still has to wait for production.

Skitterlings deal 1 base damage and Riftclaws deal 9. Each set of campaign waves opens with a scout rush whose size depends on the infestation stage.

Galaxy Options shows Voraxis Hive alongside the extra powers. The 3, 4 and 5 buttons select base powers only. The Hive joins automatically at all three settings.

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
| Heavy, shield, vehicle or drone army slot | Siege Behemoth |
| Independent air patrol at infected sites | Skyreaver |
| Corpsman | Broodmother |

At the start of a tactical army battle the Hive checks which species are present and sends one, two or four of each missing species by difficulty if there is room nearby. Reinforcements and hatchlings do not refill the opening group. Every army brood carrier keeps the same clutch size because each difficulty step already doubles the carriers. Strategic auto-resolution uses the game's company calculations.

## Find and fight the Hive

At stage 3, the Hive drives major powers out of military bases, invasion strongholds and staging camps. A withdrawn faction can leave an active stronghold behind in older saves. Loading the campaign now retires those bases too. Independent clans, player settlements, occupied FOBs and active missions keep their sites. Defeated bases grant no rewards or outpost progress. After liberation, major powers can establish new bases again.

The first Ark approaches from deep space for 10 campaign minutes. Stopping it prevents the founding outbreak. Existing saves keep their colonies. Flights resume with their remaining travel time after loading. The war log records incoming Arks and outbreaks.

Voraxis refuses truces and ceasefires. Relations with other powers show hostile while either side lacks both systems and armies, then war once both have forces. Existing Hive agreements are cleared when the campaign loads. Old news stays in the log.

Each planet follows its own clock from the moment spores land. Press **Ctrl+Shift+H** to see time remaining in campaign minutes.

| Stage | Duration |
| --- | --- |
| Spores | 60 minutes |
| Nest | 120 more minutes |
| Hive world | Until the Broodmother is killed |

The first Hive World starts a shared 240-minute production timer. The first expansion Ark can launch seven campaign hours after the founding spores land. That takes 1 hour 45 minutes at 4× without pauses. Each launch starts another four hours of production for the whole faction. If no route is available, the Hive holds one ready Ark and checks again every 150 seconds. Ordinary orbital patrols do not spread spores.

The flight clock starts at launch. Travel takes 10 campaign minutes within a system or 20 across one lane. At 4× that leaves 2 minutes 30 seconds or 5 minutes to intercept. Spores only land after arrival. Losing the source colony or travel lane cancels the delivery. The Hive claims a system when it holds more than half its planets. Anchor systems and systems containing protected worlds cannot be claimed automatically. Starting worlds and active player outposts are exempt from infestation.

## Unlocking the Broodmother

Open the infected planet's **Site List** and land at a numbered **VORAXIS OUTPOST**. Destroy its Hive Spire and all guards. Each site counts once until it regrows. Player settlements and other factions' camps never count.

| Stage | Skitterlings | Riftclaws | Warriors | Spinecasters | Siege Behemoths | Broodmothers | Total guards |
|---|---:|---:|---:|---:|---:|---:|---:|
| Spores | 5 | 2 | 1 | 1 | 1 | 1 | 11 |
| Nest | 12 | 4 | 2 | 2 | 1 | 1 | 22 |
| Hive World | 19 | 6 | 3 | 3 | 1 | 1 | 33 |

Guard Broodmothers have 120, 180 or 240 HP by stage and do not hatch reinforcements. Siege Behemoths in garrisons and final waves have 200, 400 or 800 HP respectively. Existing defenders in an older save can finish their original assignment.

An active outpost keeps its losses across visits and gains eleven reinforcements each time the infestation advances. A rebuilt outpost gets the full garrison for the current stage.

**Ctrl+Shift+H** shows the cleared count and the next rebuild. Each planet starts its own 30-minute campaign countdown on the first clear (7 minutes 30 seconds at 4×). The oldest cleared outpost regrows first, then one more returns every 30 minutes. Clearing other sites preserves the countdown. If you clear two sites 15 minutes apart, they return at minutes 30 and 60.

Clears carry forward as the infestation matures. A new infestation starts from zero. If an outpost regrows or the stage increases during the assault, clear the remaining targets to unlock a fresh fight. An old Broodmother can no longer purge the planet.

After the last clear, stay outdoors for the first wave or deploy at another outdoor site on that planet. Old saves with existing colonies receive the new outposts on load. Previously spawned bosses cannot bypass this requirement.

## Fighting the waves

The following times start when the fight unlocks and the squad is deployed outdoors. Squad deployment time pauses during native waves and extraction. Blocked spawn terrain may delay reinforcements.

Each stage adds three waves. The warning shows the current wave and total. The table gives the standard assault schedule. On a fresh FOB the countdown includes the first five seconds of that schedule. Surviving creatures can overlap with later waves.

| Stage | Outposts required | Waves | Broodmother arrival |
| --- | ---: | ---: | ---: |
| Spores | 3 | 3 | 50 sec |
| Nest | 6 | 6 | 2 min 5 sec |
| Hive World | 12 | 9 | 3 min 20 sec |

Each set starts 75 seconds after the previous set. At a fresh FOB the first scouts arrive at 10:00. The Hive Broodmother can arrive 3 minutes and 15 seconds later if the assault stays unlocked.

* At 5 seconds, four Riftclaws arrive with **48 Skitterlings at Spores, 96 at Nest or 190 on a Hive World**. The whole scout wave arrives at once across up to four approaches. Blocked terrain can reduce the count. On a Hive World this happens on waves 1, 4 and 7. The reinforcement slider affects settlement and post-clear packs only.
* At 25 seconds, a Hive Warrior arrives with three Spinecasters and up to 4, 8 or 12 Skitterlings.
* At 50 seconds, the earlier sets send a Hive Warrior, four Riftclaws and up to 8 or 12 Skitterlings. The final wave always starts with the objective Broodmother. A Siege Behemoth joins her where space permits. If terrain blocks the boss, the wave waits and retries.

The objective Broodmother hatches up to 10, 20 or 40 Skitterlings every 6 seconds on Recruit, Veteran or Ironclad. A wounded Hive Broodmother hatches faster. She pauses hatching at 42, 84 or 168 active Skitterlings respectively. All of the scouts can fight together.

Broodmothers have 35% armour and deal 20 base melee damage, or 32 for the crowned queen. Final bosses spawn with 650 HP at Spores, 900 HP at Nest and 12,000 HP on a Hive World. Bosses already in a saved fight keep their saved health. Regular army brood carriers on a Hive World still have 1,200 HP. Away from an infestation they have 650 HP. Army brood carriers use the regular bite and hatch up to ten Skitterlings every 6 seconds with a target, subject to the army cap.

Kill the Broodmother to purge the whole planet. Surviving creatures remain dangerous. A purge restores prior ownership where the Hive still holds the planet and prevents reinfection for four 150-second maintenance cycles. A rival can take a mature world and stop its launches, but the infestation remains until purged. Clearing the final infestation stops all future spread in that campaign.

Standalone noncampaign encounters use waves at 10, 37.5 and 72.5 seconds.

## Make your own creature models

Open the [model editing guide](models/README.md) to recolour a Skitterling or attach a horn to its head. Each creature has a JSON recipe in `models/`. The two Broodmothers share one file with optional parts for each form. Existing animation, targeting, damage and health bars work automatically. The Spore Ark and inspection portraits are separate artwork.

## Learn from the code

**Why are the comments so long?** This mod doubles as a tutorial for first-time modders. The comments explain why the code works the way it does and help you predict what will happen when you change it. If you already know the basics, use the section guide at the top of `main.js` to jump straight to the part you want to edit.

Open `main.js` in a text editor. The numbered comments explain how the mod works. Keep a copy of the original file, try one change at a time and restart Dropnauts after each edit.

- **Follow a flight.** Section 12 saves the origin, destination and time remaining. Follow the battle ID through the encounter ending to see why a patrol cannot deliver spores. Section 17 builds the living hull from mirrored shapes.
- **Tune the campaign.** Look for sporesTime, nestTime and arkTime in main.js. Each uses campaign minutes. Section 12a explains why a new colony gets a full stage even if its Ark arrives during fast-forward.
- **Tune a wave.** In section 1, find `scoutCounts`. The first entry is a placeholder for stage zero. Change 48 to 32, reload the mod and start a new Spore assault. Look for 32 Skitterlings and four Riftclaws. Section 5 explains how they find separate tiles.
- **Change the model.** Edit the `amber` tile in [skitterling.json](models/skitterling.json). Search for parts using that tile to predict which details will change. Sections 6 through 8 of `main.js` explain how the Hive checks, draws and animates your recipe.
- **Trace a victory.** Start at `seed` in section 10. Follow `postRole`, `bossRole` and `faunaKilled`. The outbreak number and rebuild history keep old kills from counting twice. Follow `purge` back to section 11 to see how the previous owner gets the planet back.
