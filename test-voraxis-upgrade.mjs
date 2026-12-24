// Run "node test-voraxis-upgrade.mjs" from a checkout with the v0.7.1 tag.
// To compare two extracted releases, pass the old and new local.voraxis
// folders as arguments. Start from 0.7.1 to check the timer conversion,
// or from 1.0.12 through 1.0.15 to check that modern saves stay unchanged.
// No game installation or personal save is needed.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'

const [, , oldDir, newDir = 'local.voraxis'] = process.argv
async function load(dir) {
  const read = file => dir ? readFileSync(join(dir, file)) :
    execFileSync('git', ['show', 'v0.7.1:local.voraxis/' + file])
  const {id, version} = JSON.parse(read('mod.json'))
  assert.equal(id, 'local.voraxis')
  // The two scripts share the same filename. Import their actual bytes as
  // separate modules so Node cannot reuse the old code for the new build.
  const {campaignLayer} = await import('data:text/javascript;base64,' + read('main.js').toString('base64'))
  return {campaignLayer, version}
}
const old = await load(oldDir), next = await load(newDir)
assert(['0.7.1', '1.0.12', '1.0.13', '1.0.14', '1.0.15'].includes(old.version))
assert.notEqual(next.version, old.version)
const key = 'local.voraxis:hive'
const brood = c => c.factions[key].brood
const save = c => JSON.parse(JSON.stringify(c))

// Stand in for the game's war service and event bus. Both versions of
// Voraxis run their own normal initialization, migration, timers, kills
// and diplomacy. Using two planets makes the Ark's route deterministic.
function hooks(mod) {
  const events = {}
  const api = {on(name, fn) {events[name] = fn}, patchTable() {}}
  const war = {
    joinWar(c, faction) {
      c.war.members.push(faction)
      c.war.rel['colonial|' + faction] = {}
    },
    flipSystem(c, s, from, to) {assert.equal(s.owner, from); s.owner = to},
    flipWorld() {assert.fail('Neither test planet has a government')},
    worldHolder: p => p.held, wardHeld: () => null, warNote() {}
  }
  const core = {UW:{corvette:{}}, jP:{lost:{}}, Oa() {}, war}
  return {...mod.campaignLayer(api, core, {ag:true}), events}
}
const before = hooks(old)
function start() {
  const c = {
    time:0, factions:{}, war:{members:['colonial'], rel:{}, armies:[]},
    lanes:[['A','B']],
    systems:['A','B'].map(id => ({
      id, name:id, owner:'lost',
      planets:[{id, name:id, sites:[{id:id + '-landing', mode:'mission'}]}]
    }))
  }
  before.campaignInit(c)
  return c
}
function step(layer, c, dt, g) {
  c.time += dt
  if (g) g.time += dt
  layer.campaignUpdate(c, dt, g)
}
function reload(snapshot) {
  const c = save(snapshot), layer = hooks(next)
  layer.campaignInit(c)
  layer.campaignLoaded(c)
  assert.deepEqual(c.war.members, ['colonial', key])
  assert.equal(c.war.rel['colonial|' + key].truce, 0)
  return {c, layer}
}

// Modern campaigns already use the new timers and outpost identifiers.
// Run the old and new versions side by side through the same campaign.
// Reload twice at every boundary so a repeated timer conversion, a new
// target roll or an extra outpost would change the serialized save.
if (old.version !== '0.7.1') {
  const original = start()
  let current = reload(original)
  for (const seconds of [13, 587, 3600, 7200, 14399, 1, 1199, 1]) {
    step(before, original, seconds)
    step(current.layer, current.c, seconds)
    assert.deepEqual(save(current.c), save(original))
    current = reload(reload(current.c).c)
    assert.deepEqual(save(current.c), save(original))
  }
  assert.equal(brood(current.c).worlds.A.stage, 3)
  assert.equal(brood(current.c).worlds.B.stage, 1)
  console.log('Matching saves through two Ark arrivals and repeated reloads', old.version, '->', next.version)
  process.exit(0)
}

function upgrade(snapshot) {
  // Compare the entire serialized campaign, including site IDs, ownership,
  // kill credit and infection deadlines. Spreading now takes twice as long,
  // outposts rebuild in half the time and Arks already flying keep their ETA.
  // Reload twice to catch a conversion accidentally repeated on every load.
  const expected = save(snapshot)
  // The marker belongs to our mod. Only its key moves. Comparing the
  // whole campaign below also catches a changed landing site ID or name.
  for (const sys of expected.systems) for (const planet of sys.planets) {
    for (const site of planet.sites) if (site.vxPost != null) {
      site['mod:local.voraxis:post'] = site.vxPost
      delete site.vxPost
    }
  }
  const h = brood(expected)
  h.spreadVersion = 1
  h.rebuildInterval = 1800
  if (h.arkWait != null) h.arkWait *= 2
  for (const world of Object.values(h.worlds)) {
    if (world.stage < 3 && world.left != null) world.left *= 2
    if (world.rebuildLeft != null) world.rebuildLeft /= 2
  }
  const first = reload(snapshot)
  assert.deepEqual(save(first.c), expected)
  const second = reload(first.c)
  assert.deepEqual(save(second.c), expected)
  return second
}

{
  const source = start()
  step(before, source, 13)
  const {c, layer} = upgrade(source)
  assert.equal(brood(c).ark.left, 47)
  step(layer, c, 46)
  assert.deepEqual(brood(c).worlds, {})
  step(layer, c, 1)
  assert.equal(brood(c).worlds.A.left, 3600)
  console.log('Founding Ark resumed and seeded on schedule')
}

{
  // Wait through the original 30-minute spore stage and part of the nest.
  // The fraction of the nest still owed must survive the upgrade, while
  // the first Ark built under the new rules gets all 240 minutes.
  const source = start()
  step(before, source, 60 + 1800 + 900)
  assert.equal(brood(source).worlds.A.left, 2700)
  const {c, layer} = upgrade(source)
  const h = brood(c)
  assert.equal(h.worlds.A.left, 5400)
  step(layer, c, 5399)
  assert.equal(h.worlds.A.stage, 2)
  step(layer, c, 1)
  assert.equal(h.worlds.A.stage, 3)
  assert.equal(h.arkWait, 14400)
  step(layer, c, 14399)
  assert.equal(h.ark, undefined)
  step(layer, c, 1)
  assert.equal(h.ark.left, 1200)
  assert.equal(h.arkWait, 14400)
  console.log('Partly completed nest, 240-minute Ark production and 20-minute flight passed')
}

// A fight saved in 0.7.1 can still contain the old Skitterlings in slots
// 4 to 6. In a fresh game those slots now belong to three other castes.
// Send the same event records the older guards produce on death.
const guards = ['vxCore', 'vxGuard', 'vxClaw', 'vxClaw', ...Array(8).fill('vxSkitter')]
function defeat(layer, c, n, first = 0, end = guards.length) {
  const planet = c.systems[0].planets[0]
  const site = planet.sites.find(site => (site['mod:local.voraxis:post'] ?? site.vxPost) === n)
  assert.ok(site)
  for (let i = first; i < end; i++) {
    const role = 'vxPost-1-' + n + '-0-' + i
    const sp = site.vxPost ? guards[i] : 'local.voraxis:' + guards[i]
    layer.events.faunaKilled({sp, role}, null, {campaign:c, planet, site})
  }
}
{
  const source = start()
  step(before, source, 60)
  defeat(before, source, 2)
  defeat(before, source, 1)
  defeat(before, source, 3, 0, 4)
  step(before, source, 600)
  const patient = {id:7, extracted:true}
  const ward = {time:50, squad:[patient], medbay:[], ship:{state:'outbound'}}
  brood(source).infections = {7:{}}
  step(before, source, 1, ward)
  step(before, source, 14, ward)
  assert.equal(brood(source).worlds.A.rebuildLeft, 2985)
  const {c, layer} = upgrade(source)
  const h = brood(c), world = h.worlds.A
  assert.equal(world.rebuildLeft, 1492.5)
  assert.equal(world.left, 2370)
  assert.equal(h.infections[7].until - c.time, 76)
  step(layer, c, 75, ward)
  assert.equal(patient.recoverAt - ward.time, 1)
  step(layer, c, 1, ward)
  assert.equal(h.infections[7], undefined)
  defeat(layer, c, 3, 3) // Repeat the last kill before finishing the fight.
  assert.deepEqual(world.cleared, [2, 1, 3])
  assert.equal(world.losses[3].length, 12)

  // Branch at the unlocked boss. Winning should persist on reload. If the
  // player waits instead, the oldest outpost must return first.
  const win = reload(c)
  const planet = win.c.systems[0].planets[0]
  win.layer.events.faunaKilled({sp:'local.voraxis:vxMother', role:'vx1-boss-0'}, null, {campaign:win.c, planet})
  assert.deepEqual(brood(win.c).worlds, {})
  const won = reload(win.c)
  step(won.layer, won.c, 14400)
  assert.deepEqual(brood(won.c).worlds, {})
  assert.equal(brood(won.c).ark, undefined)
  assert.equal(won.c.systems[0].planets[0].sites.filter(site => site.vxPost || site['mod:local.voraxis:post']).length, 0)
  step(layer, c, world.rebuildLeft - 0.5)
  assert.deepEqual(world.cleared, [2, 1, 3])
  step(layer, c, 0.5)
  assert.deepEqual(world.cleared, [1, 3])
  assert.equal(world.rebuildLeft, 1800)
  assert.equal(world.stage, 1)
  assert.equal(world.left, 877.5)
  step(layer, c, world.left)
  assert.equal(world.stage, 2)
  assert.equal(world.left, 7200)
  assert.equal(world.rebuildLeft, 922.5)
  const again = reload(c)
  step(again.layer, again.c, 922.5)
  assert.deepEqual(brood(again.c).worlds.A.cleared, [3])
  assert.equal(brood(again.c).worlds.A.left, 6277.5)
  console.log('Old guards, partial clears, infection, stage change, 30-minute rebuilds and persistent purge passed')
}

{
  const source = start()
  step(before, source, 60 + 1800 + 3600 + 7200 + 39)
  const {c, layer} = upgrade(source)
  const h = brood(c)
  assert.equal(c.systems[0].owner, key)
  assert.equal(h.ark.left, 51)
  assert.equal(h.arkWait, 14322)
  c.ship = {state:'orbit', planet:'A', system:'A'}
  const raid = {kind:'raid'}
  assert.notEqual(layer.canEncounter(c, key, raid), false)
  assert.deepEqual(raid.fleet, [['local.voraxis:sporeArk', 1]])
  step(layer, c, 50)
  assert.equal(h.worlds.B, undefined)
  step(layer, c, 1)
  assert.equal(h.worlds.B.left, 3600)
  assert.equal(h.arkWait, 14271)
  assert.equal(h.ark, undefined)
  console.log('Occupation, orbital raid, expansion flight and production clock passed')
}

{
  // Two mature colonies share one factory clock. Doubling it once per
  // planet would quadruple the wait. A loaded Ark with no valid target
  // must also remain ready instead of restarting the production timer.
  const source = start()
  step(before, source, 60 + 1800 + 3600 + 7200 + 90 + 1800 + 3600 + 15)
  const h = brood(source)
  assert.equal(h.worlds.B.stage, 3)
  assert.equal(h.arkWait, 1695)
  assert.equal(brood(upgrade(source).c).arkWait, 3390)
  step(before, source, 1695)
  assert.equal(h.arkWait, 0)
  assert.equal(brood(upgrade(source).c).arkWait, 0)
  console.log('Shared Ark countdown converted once and ready Ark preserved')
}
console.log('Voraxis migration passed', old.version, '->', next.version)
