import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

// Exercise the actual hit wrapper with a shield that can run out mid-hit.
// Check both sides of the split so a bypass never adds extra damage.
const src=fs.readFileSync('local.voraxis/main.js','utf8')
const unit={armour:7,'mod:local.deeprefit:vanguard':{charge:300}}
const pack=unit['mod:local.deeprefit:vanguard']
const rules={absorb(u,n){const blocked=Math.min(n,pack.charge);pack.charge-=blocked;return n-blocked}}
const original=rules.absorb
const resolve=vm.runInNewContext(src.slice(src.indexOf('let combatRules'),src.indexOf('// Vehicle damage reads'))+'\ncombatRules=rules;resolveHiveHit',{rules})
function hit(n,source){return rules.absorb(this,n,source,{}, {soak:1})}
for(const [attack,hp] of Object.entries({quill:5,horns:10,charge:15,acid:10,bite:0})){
  for(const charge of [0,3,10,300]){
    pack.charge=charge
    const loss=resolve(unit,hit,[20,{}],attack)
    assert.equal(loss,Math.max(hp,20-charge))
    assert.equal(loss+charge-pack.charge,20)
    assert.equal(rules.absorb,original)
  }
}
assert.throws(()=>resolve(unit,()=>{throw Error('cancel')},[20,{}],'acid'),/cancel/)
assert.equal(rules.absorb,original)
console.log('Shield splits, overflow, ordinary bites and cleanup passed')

// Use the mission's real clock logic. Cross several one-second boundaries
// in a single update and reload halfway through a second burn.
const effects=vm.runInNewContext(
  src.slice(src.indexOf('const active=u=>'),src.indexOf('// 2. Loading the mod'))+
  src.slice(src.indexOf('const atlasPower='),src.indexOf('const shieldBypass='))+
  src.slice(src.indexOf('const fieldHealth='),src.indexOf('// Seeing a tile'))+
  '\n({fieldEffects,coatWithAcid})')
const ticks=[]
const soldier={id:1,alive:true,pos:{x:0,z:0},hp:200,maxHp:500,armour:7,
  'mod:local.deeprefit:vanguard':pack,
  damage(n,source,g,hit){
    assert.equal(hit.ap,14)
    assert.equal(hit.vxAttack,'acid')
    assert.equal(hit.zone,'torso')
    ticks.push(n)
    this.lastHit=g.time
  }}
const ally={id:2,alive:true,hp:90,maxHp:100,pos:{},lastShot:20}
const game={time:20,site:{},squad:[soldier,ally]}
let state={serial:1}
function step(dt,stage=3){
  game.time+=dt
  pack.wait=Math.max(0,(pack.wait||0)-dt)
  effects.fieldEffects(game,state,stage,null,dt)
}
step(.1)
soldier.hp+=30
step(.1)
assert.equal(soldier.hp,215)
soldier.hp-=25
step(.1)
assert.equal(soldier.hp,190)
soldier.hp+=10
step(10)
assert.equal(soldier.hp,200)
effects.coatWithAcid(game,state,soldier)
assert.equal(pack.wait,5)
for(let i=0;i<240;i++){
  step(1/30)
  assert.equal(pack.wait,5)
}
assert.deepEqual(ticks,Array(8).fill(16))
step(5)
assert.equal(pack.wait,0)
effects.coatWithAcid(game,state,soldier)
step(2.5)
state=structuredClone(state)
effects.coatWithAcid(game,state,soldier)
step(.5)
assert.equal(ticks.length,11)
step(7.5)
assert.equal(ticks.length,18)
assert.equal(pack.wait,5)
effects.coatWithAcid(game,state,soldier)
soldier.extracted=true
soldier.hp+=30
step(2)
assert.equal(soldier.hp,230)
assert.equal(ticks.length,18)
soldier.extracted=false
step(.1)
effects.coatWithAcid(game,state,soldier)
soldier.hp+=20
step(1,2)
assert.equal(soldier.hp,250)
assert.equal(state.burns,undefined)
assert.equal(ticks.length,18)
console.log('Hive World combat healing, acid timing, refresh, save restore, recharge, extraction and stage checks passed')
