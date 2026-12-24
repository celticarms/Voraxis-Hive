// Node 22+. From the project root, pass the mod folder and game archive
// as optional arguments. This test never starts the game or reads a save.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import vm from 'node:vm'

const [, , dir = 'local.voraxis', archive = 'C:/Program Files (x86)/Steam/steamapps/common/Dropnauts/resources/app.asar'] = process.argv
const {campaignLayer, gameBindings} = await import(pathToFileURL(path.resolve(dir, 'main.js')))
const data = fs.readFileSync(archive)
const assets = JSON.parse(data.toString('utf8', 16, 16 + data.readUInt32LE(12))).files.dist.files.assets.files
const boot = Object.keys(assets).find(name => /^boot-.*\.js$/.test(name))
const start = 8 + data.readUInt32LE(4) + Number(assets[boot].offset)
const code = data.toString('utf8', start, start + assets[boot].size)
const three = assets[Object.keys(assets).find(name => /^three-.*\.js$/.test(name))]
const at = 8 + data.readUInt32LE(4) + Number(three.offset)
const T = await import('data:text/javascript;base64,' + data.toString('base64', at, at + three.size))

// SHIPS in the public mod guide is for selectable player megaships.
// Enemy hulls depend on an internal table, so check the actual game
// bundle and both sides of the binding whenever the game updates.
function section(from, to) {
  const a = code.indexOf(from), b = code.indexOf(to, a + from.length)
  assert(a >= 0 && b > a, boot + ' changed near ' + from + '. Recheck the native test bindings.')
  return code.slice(a, b)
}
const paths = boot === 'boot-CrqmEBoS.js' && code.includes('mn as XH,') && code.includes('SHIP_CLASSES:mn')
const nuclear = boot === 'boot-edMHXMsK.js' && code.includes('hn as W3,') && code.includes('SHIP_CLASSES:hn')
const dec20 = code.includes('hn as W2,') && code.includes('SHIP_CLASSES:hn')
const current = code.includes('fn as VK,') && code.includes('SHIP_CLASSES:fn')
const legacy = code.includes('cn as UW,') && code.includes('SHIP_CLASSES:cn')
assert(paths || nuclear || dec20 || current || legacy, 'Unknown orbital ship table in ' + boot)
const faction = 'local.voraxis:hive', cls = 'local.voraxis:sporeArk'
const ce = {lost:{}}
let shots = 0
const noop = () => {}
// Isolate one Ark against a stationary player ship. Leave the player's
// batteries, missiles, allies and visual effects out of the measurement.
// The December 20 build renamed the ship table and the functions around
// it. Keep the same native AI, projectile range check and retreat logic
// in every branch. Count the game's tracer events to observe shots.
// Build 27554675 kept the same exported ship table but moved the local
// battle functions. Check the filename before choosing the old sections.
// Keep the native hit test and count tracers at the visual effect boundary.
const game = paths ? vm.runInNewContext([
  'const ' + section('mn={skiff:', ';He("space.class"'),
  'const ' + section('K_e=(e,t,n)=>', 'function Ops('),
  section('const boa=Math.PI*2', 'function Doa('),
  'const ' + section('rst=15,$Bt=', 'function Afe('),
  section('function cce(', 'function saa('),
  section('function EBt(', 'function laa('),
  section('function tze(', 'const baa={'),
  '({ships:mn, start:taa, tick:naa, damage:tze, preferred:$ps})'
].join(';\n'), {
  fe:ce, Wps:null, h:String, ge:() => 42, lst:() => 0,
  Afe:() => ({x0:-100,x1:100,hw:50}),
  laa:noop, caa:noop, haa:noop, Doa:noop, baa:{}, jps:noop,
  raa:() => {shots++}
}) : nuclear ? vm.runInNewContext([
  'const ' + section('hn={skiff:', ';He("space.class"'),
  'const ' + section('zbe=(e,t,n)=>', 'function ros('),
  section('const bjo=Math.PI*2', 'function Djo('),
  'const ' + section('eJe=15,zUt=', 'function Lce('),
  section('function zre(', 'function oGo('),
  section('function RUt(', 'function cGo('),
  section('function d4e(', 'const wGo={'),
  '({ships:hn, start:nGo, tick:sGo, damage:d4e, preferred:oos})'
].join(';\n'), {
  le:ce, wos:null, p:String, pe:() => 42, nJe:() => 0,
  Lce:() => ({x0:-100,x1:100,hw:50}),
  cGo:noop, dGo:noop, hGo:noop, Djo:noop, wGo:{}, _os:noop,
  iGo:() => {shots++}
}) : boot === 'boot-Bz8EROwG.js' ? vm.runInNewContext([
  'const ' + section('hn={skiff:', ';He("space.class"'),
  'const ' + section('zbe=(e,t,n)=>', 'function Jss('),
  section('const ojo=Math.PI*2', 'function xjo('),
  'const ' + section('JXe=15,_Ut=', 'function Lce('),
  section('function zre(', 'function jjo('),
  section('function MUt(', 'function Yjo('),
  section('function c4e(', 'const aGo={'),
  '({ships:hn, start:Bjo, tick:Wjo, damage:c4e, preferred:Zss})'
].join(';\n'), {
  le:ce, uos:null, p:String, pe:() => 42, eJe:() => 0,
  Lce:() => ({x0:-100,x1:100,hw:50}),
  Yjo:noop, Zjo:noop, eGo:noop, xjo:noop, aGo:{}, fos:noop,
  Kjo:() => {shots++}
}) : dec20 ? vm.runInNewContext([
  'const ' + section('hn={skiff:', ';He("space.class"'),
  'const ' + section('zbe=(e,t,n)=>', 'function Yss('),
  section('const njo=Math.PI*2', 'function gjo('),
  section('function yjo(', 'function _jo('),
  'const ' + section('JXe=15,wUt=', 'function Lce('),
  section('function zre(', 'function Bjo('),
  section('function xUt(', 'function Kjo('),
  section('function c4e(', 'const sGo={'),
  '({ships:hn, start:Fjo, tick:Hjo, damage:c4e, preferred:Kss})'
].join(';\n'), {
  le:ce, los:null, p:String, pe:() => 42, eJe:() => 0,
  Lce:() => ({x0:-100,x1:100,hw:50}),
  Kjo:noop, Vjo:noop, Jjo:noop, _jo:noop, sGo:{}, cos:noop,
  Gjo:() => {shots++}
}) : current ? vm.runInNewContext([
  'const ' + section('fn={skiff:', ';Fe("space.class"'),
  'const ' + section('vye=(e,t,n)=>', 'function ges('),
  section('const MNo=Math.PI*2', 'function NNo('),
  section('function PNo(', 'function BNo('),
  'const ' + section('vZe=15,JLt=', 'function Ele('),
  section('function Eae(', 'function dPo('),
  section('function sCt(', 'function mPo('),
  section('function jMe(', 'const SPo={'),
  '({ships:fn, start:lPo, tick:cPo, damage:jMe, preferred:pes})'
].join(';\n'), {
  ce, zes:null, h:String, pe:() => 42, xZe:() => 0,
  Ele:() => ({x0:-100,x1:100,hw:50}),
  mPo:noop, gPo:noop, _Po:noop, BNo:noop, SPo:{}, $es:noop,
  hPo:() => {shots++}
}) : vm.runInNewContext([
  'const ' + section('cn={skiff:', ';He("space.class"'),
  'const ' + section('$me=(e,t,n)=>', 'function oqn('),
  section('const j$o=Math.PI*2', 'function oAo('),
  section('function aAo(', 'function lAo('),
  'const ' + section('oqe=15,_At=', 'function hre('),
  section('function bse(', 'function OAo('),
  section('function MAt(', 'function UAo('),
  section('function Dke(', 'const GAo={'),
  '({ships:cn, start:$Ao, tick:AAo, damage:Dke, preferred:nqn})'
].join(';\n'), {
  ce, mqn:null, h:String, pe:() => 42, rqe:() => 0,
  hre:() => ({x0:-100,x1:100,hw:50}),
  UAo:noop, IAo:noop, FAo:noop, lAo:noop, GAo:{}, gqn:noop,
  LAo:() => {shots++}
})
const war = {joinWar:noop, flipSystem:noop, flipWorld:noop, wardHeld:noop, worldHolder:noop, warNote:noop}
const api = {
  on:noop,
  getTable(name) {if (name === 'FACTIONS') return ce},
  patchTable({table, add}) {if (table === 'FACTIONS') Object.assign(ce, add)}
}
// Use the exported adapter that startup calls. Passing a normalized UW
// field directly would hide failures if the new alias changed again.
const loaded = paths
  ? {XH:game.ships, Ql:noop, kh:ce, war, AU:{wildDog:{}}, i5:class {update() {}}}
  : nuclear
  ? {W3:game.ships, O$:noop, jZ:ce, war, zI:{wildDog:{}}, hS:class {update() {}}}
  : dec20
  ? {W2:game.ships, O_:noop, jW:ce, war, zH:{wildDog:{}}, hP:class {update() {}}}
  : current
  ? {VK:game.ships, OJ:noop, jR:ce, war, zs:{wildDog:{}}, hM:class {update() {}}}
  : {UW:game.ships, Oa:noop, jP:ce, war}
if (paths || nuclear || dec20 || current) assert.equal(typeof gameBindings, 'function', 'This build requires the compatibility adapter')
const core = gameBindings ? gameBindings(api, loaded) : loaded
assert.equal(core.UW, game.ships)
const layer = campaignLayer(api, core, T)
const campaign = {
  ship:{planet:'A',state:'orbit',hull:100},
  factions:{[faction]:{brood:{worlds:{A:{stage:3}}}}}
}
const options = {kind:'raid', landers:3, threat:100}
assert.notEqual(layer.canEncounter(campaign, faction, options), false)
const battle = game.start(campaign, faction, options)
assert.equal(battle.foes.length, 1)
const [ark] = battle.foes, def = game.ships[cls]
assert.equal(battle.faction, faction)
assert.deepEqual([ark.cls, ark.hp, ark.maxHp, battle.power0], [cls, 1700, 1700, 1700])
assert.deepEqual(def.gun, {range:850,dmg:9,rof:.85,acc:.5,guns:3})
for (const key of ['speed','turn']) {
  assert(game.ships.mothership[key] < def[key] && def[key] < game.ships.frigate[key])
}
assert.equal(game.preferred(ark, def, battle), 540)

// Test the actual bundled Three.js classes without launching the game.
// The orbital view normally provides a moving holder and a thruster glow.
// Two frames should animate the living hull without adding a second copy.
const renderer = layer.shipView()
const h = new T.J(), glow = new T.J()
h.add(glow)
const view = {campaign,t:1,ext:[{ships:new Map([[ark.id, {e:ark,h,glow}]])}]}
renderer.update(.1, view)
assert.equal(glow.visible, false)
const hull = h.children[1]
assert.equal(hull.name, 'Voraxis Spore Ark')
const sac = hull.getObjectByName('spore'), width = sac.scale.x
view.t += .1
renderer.update(.1, view)
assert.equal(h.children.length, 2)
assert.notEqual(sac.scale.x, width)
h.updateMatrixWorld()
h.traverse(part => assert(part.matrixWorld.elements.every(Number.isFinite)))
console.log('Living hull attached and animated', hull.children.length, 'parts')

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
