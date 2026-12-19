// Node 22+. From the project root, pass the mod folder and game archive
// as optional arguments. This test never starts the game or reads a save.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import vm from 'node:vm'

const [, , dir = 'local.voraxis', archive = 'C:/Program Files (x86)/Steam/steamapps/common/Dropnauts/resources/app.asar'] = process.argv
const {campaignLayer} = await import(pathToFileURL(path.resolve(dir, 'main.js')))
const data = fs.readFileSync(archive)
const assets = JSON.parse(data.toString('utf8', 16, 16 + data.readUInt32LE(12))).files.dist.files.assets.files
const boot = Object.keys(assets).find(name => /^boot-.*\.js$/.test(name))
const start = 8 + data.readUInt32LE(4) + Number(assets[boot].offset)
const code = data.toString('utf8', start, start + assets[boot].size)

// The native combat code and the mod must reference the SAME class table.
// Keep the declarations in a single context so registering the Ark through
// the exported UW table affects native spawning, steering and shooting.
function section(from, to) {
  const a = code.indexOf(from), b = code.indexOf(to, a + from.length)
  assert(a >= 0 && b > a, boot + ' changed near ' + from + '. Recheck the native test bindings.')
  return code.slice(a, b)
}
assert(code.includes('cn as UW,') && code.includes('SHIP_CLASSES:cn'))
const faction = 'local.voraxis:hive', cls = 'local.voraxis:sporeArk'
const ce = {lost:{}}
let shots = 0
const noop = () => {}
// Isolate one Ark against a stationary player ship. Leave the player's
// batteries, missiles, allies and visual effects out of the measurement.
const game = vm.runInNewContext([
  'const ' + section('cn={skiff:', ';He("space.class"'),
  'const ' + section('$me=(e,t,n)=>', 'function oqn('),
  section('const j$o=Math.PI*2', 'function oAo('),
  section('function aAo(', 'function lAo('),
  'const ' + section('oqe=15,_At=', 'function hre('),
  section('function bse(', 'function OAo('),
  section('function MAt(', 'function UAo('),
  section('function Dke(', 'const GAo={'),
  '({UW:cn, start:$Ao, tick:AAo, damage:Dke, preferred:nqn})'
].join(';\n'), {
  ce, mqn:null, h:String, pe:() => 42, rqe:() => 0,
  hre:() => ({x0:-100,x1:100,hw:50}),
  UAo:noop, IAo:noop, FAo:noop, lAo:noop, GAo:{}, gqn:noop,
  LAo:() => {shots++}
})
const war = {joinWar:noop, flipSystem:noop, flipWorld:noop, wardHeld:noop, worldHolder:noop, warNote:noop}
const layer = campaignLayer({
  on:noop,
  patchTable({table, add}) {if (table === 'FACTIONS') Object.assign(ce, add)}
}, {UW:game.UW, jP:ce, Oa:noop, war}, {ag:true})
const campaign = {
  ship:{planet:'A',state:'orbit',hull:100},
  factions:{[faction]:{brood:{worlds:{A:{stage:3}}}}}
}
const options = {kind:'raid', landers:3, threat:100}
assert.notEqual(layer.canEncounter(campaign, faction, options), false)
const battle = game.start(campaign, faction, options)
assert.equal(battle.foes.length, 1)
const [ark] = battle.foes, def = game.UW[cls]
assert.equal(battle.faction, faction)
assert.deepEqual([ark.cls, ark.hp, ark.maxHp, battle.power0], [cls, 1700, 1700, 1700])
assert.deepEqual(def.gun, {range:850,dmg:9,rof:.85,acc:.5,guns:3})
for (const key of ['speed','turn']) {
  assert(game.UW.mothership[key] < def[key] && def[key] < game.UW.frigate[key])
}
assert.equal(game.preferred(ark, def, battle), 540)
const near = (actual, expected) => assert(Math.abs(actual - expected) < 1e-7, actual + ' != ' + expected)
function move(x, hdg) {
  Object.assign(ark, {x,z:0,hdg,aim:0,tgt:'mega',tt:10,cd:0})
  shots = 0
  game.tick(campaign, 1)
  return Math.hypot(ark.x - x, ark.z)
}
near(move(1500, Math.PI / 2), 30)
near(ark.hdg, Math.PI / 2 + .2)
battle.phase = 'battle'
near(move(640, Math.PI), 15)
assert.equal(shots, 3)
near(move(1050, Math.PI), 30)
assert.equal(shots, 0)

// The game enters retreat strictly below one quarter of initial power.
// At this point the Ark moves faster and stops firing, even in range.
game.damage(campaign, battle, ark, 1275)
near(move(1050, Math.PI), 30)
assert.equal(ark.hp, 425)
assert.notEqual(ark.mode, 'flee')
game.damage(campaign, battle, ark, 1)
move(1050, Math.PI)
assert.equal(ark.mode, 'flee')
near(move(640, 0), 39)
assert.equal(shots, 0)
console.log(boot, 'Spore Ark verified with native spawn, movement, fire and damage functions')
console.log('1700 hull, 30 m/s, 0.20 rad/s, 15 m/s at preferred range, 3 guns, 39 m/s fleeing below 425 HP')
