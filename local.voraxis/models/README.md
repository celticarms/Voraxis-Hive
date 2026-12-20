# Build a Voraxis creature

Each JSON file draws one species. Like a Dropnauts weapon recipe, it has a palette called `tiles` and a list of shapes called `parts`. Each shape also has a `joint`. Attach a horn to the head and it follows the bite. Making it longer leaves attack range unchanged. The mod handles animation, health bars and combat.

## Try a new eye colour

1. Close Dropnauts. Keep one local copy in `%APPDATA%\Dropnauts\mods\local.voraxis` and a backup outside the mods folder. Workshop updates can overwrite edits to subscribed files.
2. Open [skitterling.json](skitterling.json) in a text editor. Under `tiles`, find `amber`. Set its surface `color` to `"#33ffcc"` and its `emissive` glow to `"#007755"`.
3. Save and restart Dropnauts. Look for green eyes on the next pack. Every part using `amber` in that file shares the change.

## Give it a horn

In the same file, find the last object in `parts`. Add a comma after its closing `}`, then paste this object before the closing `]`.

```json
{ "joint": "head", "op": "cone", "tile": "bone", "r": 0.09, "h": 0.5, "y": 0.32, "z": 0.25, "rx": 0.45 }
```

The cone starts upright. Its centre sits above and forward of the head joint, and `rx` tilts the tip forward. Try changing `h` to `0.7` or `rx` to `0` and watch the next bite.

## Pick an attachment point

Every model needs at least one `body` part. Several shapes can share a joint. Use the exact spelling below.

| File | Available joints beyond `body` |
| --- | --- |
| [skitterling.json](skitterling.json) | Ground joints |
| [riftclaw.json](riftclaw.json), [hive-warrior.json](hive-warrior.json), [siege-behemoth.json](siege-behemoth.json) | Ground joints plus `leftArm`, `rightArm` |
| [spinecaster.json](spinecaster.json) | Ground joints plus `dart` |
| [broodmother.json](broodmother.json) | Ground joints plus `crest` |
| [skyreaver.json](skyreaver.json) | `head`, `leftWing`, `rightWing` |
| [hive-spire.json](hive-spire.json), [spore-spire.json](spore-spire.json), [hive-lance.json](hive-lance.json) | Body only |

**Ground joints** include `head`, `leftFrontLeg`, `leftRearLeg`, `rightFrontLeg`, `rightRearLeg` and `tail1` through `tail6`. The tail bends from base to tip. A shape on `tail6` follows the whole chain.

**Spinecaster** needs exactly one `dart` part. Choose its shape, dimensions and tile. Leave off all position and rotation fields because the animation aims and moves the quill.

**Broodmother** shares one file with the Hive Broodmother. Only the Hive Broodmother wears the `crest`. On other joints, add `"form": "hive"` or `"form": "normal"` to show a part on just that variant. Omit `form` to show it on both. Keep one `body` part without `form`.

### Where the joints start

Offsets below are in model units before the game's species scale. For paired joints, use negative `x` on the left. All the pieces on a joint rotate around the same point.

| Joint | Parent | Pivot (x, y, z) |
| --- | --- | --- |
| Head | Body | 0, 0.04, 0.55 |
| Crest | Head | 0, 0.28, 0.16 |
| Front legs | Body | ±0.23, 0, 0.27 |
| Rear legs | Body | ±0.23, 0, −0.4 |
| Arms | Body | ±0.37, 0.13, 0.27 |
| Wings | Body | ±0.23, 0.12, 0 |
| Tail 1 | Body | 0, −0.09, −0.55 |
| Tail 2–3 | Previous link | 0, −0.09, −0.27 |
| Tail 4–6 | Previous link | 0, 0.075, −0.27 |

## Shape reference

Each part needs a joint, an `op` from this table and a `tile` from its own file. All shapes use their centre as the origin. You can omit `center` or set it to `true`.

| `op` | Required dimensions | Optional detail |
| --- | --- | --- |
| `shell` (faceted oval), `box` | `w`, `h`, `d` for full width, height and depth | — |
| `cone`, `cyl` | `r` for radius, `h` for height | `depthRadius` for a different front-to-back radius, `seg` from 3 to 12 |
| `sphere` | `r` for radius | `seg` from 4 to 12, `rings` from 3 to 10 |

- **Position** is relative to the joint. Positive `y` goes up, positive `z` goes forward and negative `x` goes left. To mirror a pair of eyes, give them opposite `x` values.
- **Rotation** uses radians around each axis. A quarter turn is about `1.571`. Positions and rotations (`x`, `y`, `z`, `rx`, `ry`, `rz`) default to zero and range from −8 to 8.
- **Size** must be greater than zero and at most 8 per dimension. Use whole numbers for segments and rings. Low counts and repeated shapes help keep big swarms fast.
- **Palette** entries need a `color` and can have an `emissive` glow. Write both as `"#RRGGBB"`. Use 1–16 tiles. Start each tile name with a letter and use up to 32 letters, digits, underscores or hyphens.

## Keep large swarms fast

The Hive reads each file once at startup. On supported builds, all ten recipes use GPU animation. The renderer combines each model's pieces into one mesh and moves them according to the joints you choose. A horn attached to the head follows the bite, while a crest also follows the head and appears only on the Hive Broodmother. The original CPU animation reads the same JSON. You can change colours and add parts without editing shaders.

At 760 visible Skitterlings, every triangle in an extra horn gets drawn 760 times. Keep it simple. On the CPU fallback for ground swarms, matching an existing shape, tile and segment count also lets parts share a draw batch. Size, position and angle can differ.

## If your changes don't appear

Keep the filename and `id` as shipped. The optional `name` is a label for readers. Use 1–96 parts per file. Save plain JSON with double quotes, no comments and no comma after the last entry. The Hive reads its own animated recipes from `models` and supports only the fields above.

If a file is missing or invalid, that species falls back to its original model. Look for the filename in `%APPDATA%\Dropnauts\dropnauts.log`. An error pointing to `parts[0]` means the first part in the list. Fix the file and restart. For co-op, share the edited files with everyone manually. The game's mod check can miss differences in this folder.
