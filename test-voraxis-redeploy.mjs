// Node 22+. Run from the project root with an optional mod directory and
// an optional path to the Eldeth regate.json checkpoint, in that order.
// No game launch or save writes. The detailed comments explain the short
// gap between picking a team and launching it in Dropnauts build 27524100.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {test} from 'node:test'
import {pathToFileURL} from 'node:url'
import {gunzipSync} from 'node:zlib'

const [, , dir = 'local.voraxis', checkpoint] = process.argv
const {campaignLayer} = await import(pathToFileURL(resolve(dir, 'main.js')))
const key = 'local.voraxis:hive'
const seconds = 90
const soldier = (id, flags = {}) => ({
  id, name: 'Marine ' + id, alive: true, dead: false, hp: 80, maxHp: 100,
  extracted: true, boarded: false, downed: false, inbound: false, away: null, ...flags
})

// Use the mod's real campaign clock and infection logic. An empty system
// keeps Ark launches and territorial changes out of the treatment tests.
function fixture(squad, medbay = [], cases = {}, campaignTime = 1000, gameTime = 50) {
  const war = {
    joinWar(c, id) { c.war.members.push(id) },
    flipSystem() {}, flipWorld() {}, worldHolder() {}, wardHeld() {}, warNote() {}
  }
  const layer = campaignLayer({on() {}, patchTable() {}}, {war, Oa() {}, jP: {lost: {}}})
  const c = {time: campaignTime, factions: {}, systems: [{id: 'A', planets: []}],
    war: {members: [], armies: [], rel: {}}}
  const g = {time: gameTime, campaign: c, squad, medbay, party: new Set(), ship: {state: 'away'}}
  layer.campaignInit(c)
  c.factions[key].brood.infections = cases
  layer.campaignLoaded(c)
  // Dropnauts stores recoverAt on the tactical clock, but infections use
  // campaign time. Keeping the clocks different catches a mistaken swap.
  function tick(dt) {
    c.time += dt
    g.time += dt
    layer.campaignUpdate(c, dt, g)
  }
  return {c, g, cases, tick}
}

test('Only selected pod riders defer admission. Cancellation restores normal treatment', () => {
  const rider = soldier(1), reserve = soldier(2)
  const {c, g, cases, tick} = fixture([rider, reserve], [], {1: {}, 2: {}})
  // During the sliced site load the party is already chosen. Inbound and
  // away are still unset until the game finishes preparing the pod picker.
  g.party.add(rider.id)
  g._podDrop = {site: {id: 'next'}}
  tick(0.2)
  assert.deepEqual(g.medbay, [reserve])
  assert.equal(rider.boarded, false)
  assert.ok(cases[1].until == null)
  const finish = cases[2].until
  assert.equal(finish, c.time + seconds)
  g._podDrop = null
  tick(1)
  assert.deepEqual(g.medbay, [reserve, rider])
  assert.equal(cases[1].until, c.time + seconds)
  assert.equal(rider.recoverAt, g.time + seconds)
  tick(1)
  assert.equal(cases[2].until, finish)
  assert.equal(g.medbay.length, 2)
})

test('Pod selection, descent and ground combat grant no treatment time', () => {
  const u = soldier(1)
  const {c, g, cases, tick} = fixture([u], [], {1: {}})
  g.party.add(u.id)
  g._podDrop = {site: {id: 'next'}}
  tick(0.2)
  g._podDrop = null
  Object.assign(u, {inbound: true, away: 'next'})
  tick(5)
  assert.equal(g.medbay.length, 0)
  Object.assign(u, {inbound: false, away: null, extracted: false})
  tick(seconds + 1)
  assert.ok(cases[1] && cases[1].until == null)
  assert.equal(g.medbay.length, 0)
  u.extracted = true
  tick(1)
  assert.equal(cases[1].until, c.time + seconds)
  assert.equal(g.medbay[0], u)
})

// The native recovery loop sends everyone still in medbay to reserve at
// recoverAt. Repair must remove only the stale entries before that loop
// runs. Waiting until the old deadline would let a soldier vanish in combat.
function checkRepair({c, g, cases, tick}, patients) {
  const oldDeadline = Math.max(...patients.map(u => cases[u.id].until))
  assert.ok(oldDeadline > c.time)
  tick(0.1)
  for (const u of patients) {
    assert.ok(!g.medbay.includes(u))
    assert.equal(u.extracted, false)
    assert.ok(cases[u.id] && cases[u.id].until == null)
  }
  tick(oldDeadline - c.time + 1)
  for (const u of patients) {
    assert.ok(cases[u.id] && !g.medbay.includes(u))
    u.extracted = true
  }
  tick(1)
  for (const u of patients) {
    assert.equal(g.medbay.filter(other => other === u).length, 1)
    assert.equal(cases[u.id].until, c.time + seconds)
    assert.ok(u.recoverAt >= g.time + seconds)
  }
  tick(seconds - 1)
  for (const u of patients) assert.ok(cases[u.id])
  tick(1)
  for (const u of patients) assert.ok(!cases[u.id])
}

test('An older save with a deployed medbay patient still requires a full course after evacuation', () => {
  const u = soldier(1, {extracted: false, inWard: true, recoverAt: 85})
  const injured = soldier(2, {extracted: false, recoverAt: 250})
  const t = fixture([u, injured], [u, injured], {1: {until: 1035}, 2: {until: 1035}})
  checkRepair(t, [u, injured])
  assert.equal(injured.recoverAt, 250)
})

test('Casualties, boarded patients, longer injuries and unrelated medbay entries stay intact', () => {
  const casualty = soldier(1, {extracted: false, downed: true, recoverAt: 250})
  const boarded = soldier(2, {extracted: false, boarded: true, recoverAt: 250})
  const ordinary = soldier(3, {extracted: false, recoverAt: 250})
  const waiting = soldier(4, {downed: true, boarded: true, kestrelAt: 50, recoverAt: 250})
  const reserved = soldier(5, {extracted: false, recoverAt: 250})
  const flying = soldier(6, {extracted: false, kestrelAt: 50, recoverAt: 250})
  const squad = [casualty, boarded, ordinary, waiting, reserved, flying]
  const {g, cases, tick} = fixture(squad, [...squad], {
    1: {until: 1080}, 2: {until: 1080}, 4: {}, 5: {until: 1080}, 6: {until: 1080}
  })
  g.wardWait = new Set([reserved])
  tick(1)
  assert.deepEqual(g.medbay, squad)
  for (const id of [1, 2, 5, 6]) assert.equal(cases[id].until, 1080)
  assert.ok(cases[4].until == null)
  for (const u of squad) assert.equal(u.recoverAt, 250)
})

if (checkpoint) test('Eldeth wave two restores all four deployed medbay patients', () => {
  // The save stores some soldiers inside another soldier's data and uses
  // references in both lists. Resolve them once so medbay.includes(unit)
  // sees the same object as the squad, just as it does in the game.
  const {body} = JSON.parse(readFileSync(checkpoint, 'utf8'))
  const units = new Map()
  const {data: {campaign, game}} = JSON.parse(
    body.startsWith('gz:') ? gunzipSync(Buffer.from(body.slice(3), 'base64')) : body,
    (_, value) => {
      if (value?.$unit) units.set(value.$id, value.$unit)
      return value
    })
  const resolveUnit = entry => units.get(entry.$id ?? entry.$ref)
  const squad = game.squad.map(resolveUnit), patients = game.medbay.map(resolveUnit)
  const active = new Set(game.live.party.map(u => u.id))
  assert.equal(squad.length, 6)
  assert.equal(patients.length, 4)
  for (const u of patients) {
    assert.ok(squad.includes(u) && active.has(u.id) && game.live.medbay.includes(u.id))
    assert.ok(!u.extracted && !u.boarded && !u.downed)
  }
  const t = fixture(squad, [...patients], campaign.factions[key].brood.infections, campaign.time, game.time)
  t.g.party = new Set(game.party)
  t.g.site = {id: game.live.site}
  checkRepair(t, patients)
})
