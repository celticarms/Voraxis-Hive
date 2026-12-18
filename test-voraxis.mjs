import fs from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {install} from './local.voraxis/main.js'
const b=fs.readFileSync(process.argv[2] || 'C:/Program Files (x86)/Steam/steamapps/common/Dropnauts/resources/app.asar')
const h=JSON.parse(b.toString('utf8',16,16+b.readUInt32LE(12)))
const entries=h.files.dist.files.assets.files
function source(prefix){
  const k=Object.keys(entries).find(k=>k.startsWith(prefix)&&k.endsWith('.js'))
  const v=entries[k], i=8+b.readUInt32LE(4)+Number(v.offset)
  return b.toString('utf8',i,i+v.size)
}
const s=source('boot-')
// The bundler can rename the wildlife table on every game update.
// Match its public export and check that it still contains wildDog.
const wildlife=s.match(/([\w$]+) as za,/)[1]
assert(s.includes(wildlife+'={wildDog:') && s.includes('window.__sys[e.name]=e'))
const T=await import('data:text/javascript;base64,'+Buffer.from(source('three-')).toString('base64'))
const species={wildDog:vm.runInNewContext('('+s.split(wildlife+'={wildDog:')[1].split(',wildBoar:')[0]+')')}
const code=source('fauna-life').split('web-shared-BlHqzAWE.js";')[1].split('export{')[0]
const {World,attack}=vm.runInNewContext(code+';({World:Ht,attack:P})',{
  B:species,Y:()=>()=>.5,W:String,J:T.V,rt:()=>true,tt:()=>false,g:{cap:30},Z:()=>1,
  nt:{on:false},b:0,et:()=>0,st:()=>1
})
const scene=new T.J()
let hits=0
let zone
const soldier={alive:true,pos:{x:1,z:3},damage(n,source,g,opts){hits+=n;zone=opts?.zone}}
const game={scene,site:{mode:'mission'},L:{},squad:[soldier],time:0,
  nav:{minX:0,minZ:0,los:()=>true,nearestFree:(x,z)=>[Math.floor(x),Math.floor(z)]}}
const wild={W:new World(game),rigs:new Map()}
let sys
const cars=[]
install({registerSystem(o){sys=o;o.name='mod:local.voraxis:hive'},log:console.log},species,T,()=>wild,()=>cars)
const tick=dt=>sys.update(game,dt)
const list=wild.W.list
sys.siteLoaded(game,null)
game.waveLive=true
tick(100)
game.waveLive=false
tick(9)
assert.equal(list.length,0)
tick(1)
assert.equal(list.length,28)
assert.equal(species.vxSkitter.damage,1)
assert.equal(species.vxClaw.damage,9)
const ext={[sys.name]:sys.snapshot(game)}
sys.siteLoaded(game,{ext})
tick(26.5)
assert.equal(list.length,28)
tick(1)
assert.equal(list.length,44)
const find=sp=>list.find(a=>a.sp===sp)
const shooter=find('vxSpine')
tick(.1)
assert(shooter.def.bite<2.6)
find('vxGuard').alive=false
tick(.1)
assert.equal(shooter.def.bite,2.6)
shooter.target=soldier
game.fog={sightK:.65,seen:()=>true}
assert.equal(shooter.def.reach,20.8)
const distant={sp:'vxSpine',pos:{x:1,z:29}}
soldier.damage(6,distant,game)
assert.equal(hits,0)
assert.equal(distant.lastShot,undefined)
game.fog.seen=()=>false
assert(shooter.def.reach<0)
soldier.damage(6,shooter,game)
assert.equal(hits,0)
game.fog.seen=()=>true
game.fog.sightK=1
assert.equal(shooter.def.reach,32)
delete game.fog
const isolated=new World(game)
const gun=isolated.make('vxSpine',1,26,{role:'enc'})
isolated.update(.25)
assert.equal(hits,6)
assert.equal(gun.lastShot,game.time)
assert.equal(zone,'torso')
assert.equal(shooter.def.reach,32)
assert.equal(gun.target,soldier)
isolated.update(.1)
assert.equal(hits,6)
soldier.damage(0,gun,game,{zone:'head'})
assert.equal(zone,'torso')
assert.equal(shooter.def.reach,32)
soldier.damage(0,find('vxClaw'),game,{zone:'head'})
assert.equal(zone,'head')
sys.liveRestore(game,sys.liveSnapshot(game))
tick(35)
assert.equal(list.length,46)
const ram=find('vxSiege')
const car={alive:true,pos:{x:ram.pos.x,z:ram.pos.z+14},damage(n){hits+=n}}
cars.push(car)
tick(.1)
assert.equal(ram.target,car)
assert(ram.def.speed[2]<1)
tick(1.2)
assert.equal(ram.def.speed[2],12)
car.pos.z=ram.pos.z+3
attack(wild.W,ram,car,.1,12)
assert.equal(hits,50)
for(const a of list.slice(0,5))a.alive=false
tick(6)
assert.equal(list.length,56)
tick(5)
assert.equal(list.length,56)
tick(1)
assert.equal(list.length,57)
tick(16)
assert.equal(list.length,57)
find('vxMother').alive=false
list[6].alive=false
tick(16)
assert.equal(list.length,57)
assert.equal(wild.rigs.size,7)
list.push(wild.W.make('vxCore',5,6,{role:'test'}))
for(const [id,rig] of wild.rigs){
 const a=find(id),slot=rig.alloc()
 assert(!a.neutral)
 rig.put(slot,a,false)
 assert(!slot.root.visible)
 a.atk=.3
 a.target=soldier
 rig.put(slot,a,true)
 if(id==='vxSpine')assert(slot.dart.visible)
 const peer=rig.alloc()
 const sample={...a,alive:true,hp:a.def.hp}
 rig.put(peer,sample,true)
 rig.put(slot,{...sample,hp:sample.hp/2},true)
 assert.equal(peer.fill.scale.x,peer.width)
 assert.equal(slot.fill.scale.x,slot.width/2)
 assert.equal(slot.fill.center.x*slot.fill.scale.x,slot.width/2)
 assert(slot.track.visible&&slot.fill.visible)
 rig.put(slot,sample,false)
 assert(!slot.root.visible&&slot.fill.parent===slot.root)
 rig.put(slot,{...sample,alive:false},true)
 assert(!slot.track.visible&&!slot.fill.visible)
 scene.updateMatrixWorld()
 let meshes=0
 scene.traverse(o=>{assert(o.matrixWorld.elements.every(Number.isFinite));if(o.isMesh)meshes++})
 console.log(a.name,a.hp,meshes)
 rig.dispose()
 assert.equal(scene.children.length,0)
}
console.log('Passed wave, restore, aura, shooting, vehicle, charge, brood and model checks')

import {campaignLayer} from './local.voraxis/main.js'
for(const token of ['aJa as $z','Du as Oa','ce as jP','flipWorld:OF','joinWar:qje','flipSystem:pP','worldHolder:jje','wardHeld:Ml'])assert(s.includes(token),token)
assert(source('live-tables').includes('FACTIONS:U'))
assert(source('wildlife-system').includes('Ft("faunaKilled",n,r||null,t)'))
const key='local.voraxis:hive'
const ce={lost:{},colonial:{name:'Colonial',short:'Col',col:'blue'},frontier:{}}
const logs=[]
const holder=p=>p.ward?.kind!=='none'&&p.ward?.faction||null
const ctx={ce,woe:[],Q1:()=> 'local.voraxis',Da:(x,y)=>[x,y].sort().join('|'),Ml:holder,
  jje:p=>holder(p)||p.held||null,bd:s=>s.owner,dse:()=>false,C_o:()=>1,
  Sl:(c,k,msg)=>logs.push(msg),og:(c,id)=>c.war.members.includes(id),Uc:String,
  h:String,we(){},w5o:()=>null,kd:()=>[],nl:()=>false}
const fn=name=>{
  const start=s.indexOf('function '+name+'(')
  assert(start>=0,name)
  const open=s.indexOf('{',s.indexOf(')',start))
  let i=open,depth=0
  do{depth+=Number(s[i]==='{')-Number(s[i]==='}');i++}while(depth)
  return s.slice(start,i)
}
vm.runInNewContext(['v5','Wje','Kje','qje','Du','OF','pP'].map(fn).join('\n'),ctx)
const cls='local.voraxis:sporeArk'
const mockSpace={start(c,faction,opts){
 assert.deepEqual(opts.fleet,[[cls,1]])
 assert.equal(opts.landers,0)
 return c.encounter={id:42,faction,foes:[{cls,alive:true}]}
}}
let death,flip,ended
const api={on(event,f){if(event==='encounterEnded')ended=f;else if(event==='systemFlipped')flip=f;else{assert.equal(event,'faunaKilled');death=f}},
 patchTable({table,add}){if(table==='ROSTERS'){assert(add[key].weights.runner);return};assert.equal(table,'FACTIONS');ctx.v5(key,add[key])},
 registerSystem(o){sys=o;o.name='mod:local.voraxis:hive'},log:console.log}
const layer=campaignLayer(api,{UW:{corvette:{}},jP:ce,Oa:ctx.Du,$z:{joinWar:ctx.qje,flipWorld:ctx.OF,
 flipSystem:ctx.pP,wardHeld:holder,worldHolder:ctx.jje,warNote:ctx.Sl}},T,()=>mockSpace)
install(api,species,T,()=>wild,()=>[],layer)
const planet=(id,more={})=>({id,name:id,sites:[{mode:'mission',id:id+'1'}],...more})
const system=(p,owner='lost')=>({id:p.id,name:p.id,planets:[p],owner})
let c={factions:{},time:0,systems:[system(planet('home',{start:true})),system(planet('A')),
 system(planet('B',{ward:{kind:'state',faction:'colonial',control:.9}}),'colonial'),
 system(planet('out',{sites:[{mode:'outpost'},{mode:'mission'}]})),system(planet('isolated'))],
 lanes:[['A','B'],['B','home'],['A','out']],war:{members:['colonial','frontier'],player:[],rel:{},armies:[],occ:{},flips:0}}
const hives=()=>c.factions[key].brood.worlds
const advance=dt=>{c.time+=dt;sys.campaignUpdate(c,dt)}
sys.campaignInit(c)
assert.equal(c.war.raise[key],false)
assert.equal(c.war.rel['colonial|'+key].st,'hostile')
advance(59)
assert.deepEqual(Object.keys(hives()),[])
advance(1)
assert.deepEqual(Object.keys(hives()),['A'])
const freshPosts=c.systems[1].planets[0].sites.filter(s=>s.vxPost)
assert.equal(freshPosts.length,3)
freshPosts[0].status='active'
advance(30*60-1)
assert.equal(hives().A.stage,1)
freshPosts[0].status='unknown'
advance(1)
assert.equal(hives().A.stage,2)
assert.equal(c.systems[1].planets[0].sites.filter(s=>s.vxPost).length,6)
advance(60*60-1)
assert.equal(hives().A.stage,2)
c=JSON.parse(JSON.stringify(c))
sys.campaignInit(c)
sys.campaignLoaded(c)
assert.equal(c.war.members.length,3)
advance(1)
assert.equal(hives().A.stage,3)
advance(120*60-1)
assert(!c.factions[key].brood.ark)
advance(1)
assert.equal(c.factions[key].brood.ark.left,90)
assert.equal(c.systems[1].owner,key)
assert.equal(c.war.rel['colonial|'+key].st,'war')
assert(!hives().B)
advance(89)
const snapshot=JSON.stringify(c)
// A second load must preserve the converted timers, including a flight
// already underway and a soldier already receiving treatment.
{
 const old=JSON.parse(snapshot),h=old.factions[key].brood
 delete h.fastTimers
 Object.assign(h,{clock:232,arkWait:8100,infections:{42:{until:old.time+140}}})
 Object.assign(h.ark,{duration:180,left:38})
 Object.assign(h.worlds.A,{stage:2,left:600,rebuildLeft:500,cleared:[1]})
 for(let i=0;i<2;i++){
   sys.campaignLoaded(old)
   assert.deepEqual([h.clock,h.arkWait,h.ark.duration,h.ark.left,h.worlds.A.left,h.worlds.A.rebuildLeft,h.infections[42].until-old.time],
     [116,4050,90,19,300,250,70])
 }
 const u={id:42,recoverAt:190},ward={time:50,squad:[u],medbay:[u]}
 old.time++
 ward.time++
 sys.campaignUpdate(old,1,ward)
 assert.equal(u.recoverAt,120)
 console.log('Existing campaign timers halved exactly once across two loads')
}
for(const result of ['victory','escaped','withdrew','destroyed','protected']){
 c=JSON.parse(snapshot)
 sys.campaignLoaded(c)
 c.ship={planet:'A',system:'A',state:'orbit'}
 const patrol={kind:'raid',landers:2}
 assert.notEqual(sys.canEncounter(c,key,patrol),false)
 assert.deepEqual(patrol.fleet,[[cls,1]])
 c.ship.planet=c.ship.system='B'
 assert.equal(sys.canEncounter(c,key,{kind:'raid'}),false)
 if(result==='protected')c.systems[2].owner='player'
 advance(1)
 assert(!hives().B)
 if(result!=='protected'){
   const battle=c.encounter
   ended(c,{...battle,id:41,result:'withdrew'})
   assert(!hives().B)
   battle.result=result
   battle.foes[0].alive=result!=='destroyed'
   ended(c,battle)
 }
 assert.equal(!!hives().B,result==='withdrew')
 assert(!c.factions[key].brood.ark)
 assert.equal(hives().A.stage,3)
 if(result==='escaped'){
   advance(120*60-91)
   assert(!c.factions[key].brood.ark)
   advance(1)
   assert.equal(c.factions[key].brood.ark.left,90)
 }
}
c=JSON.parse(snapshot)
sys.campaignLoaded(c)
advance(1)
assert.equal(hives().B.stage,1)
advance(90*60-1)
assert.equal(hives().B.stage,2)
advance(1)
assert.equal(hives().B.stage,3)
advance(24*60*60)
assert.equal(hives().A.stage,3)
assert.equal(hives().B.stage,3)
console.log('30/60 minute stages, permanent hive worlds and 120 minute launch spacing passed')
{
 const h=new T.J(),view=sys.shipView(),scene={campaign:{encounter:{}},t:1,ext:[{ships:new Map([[1,{h,e:{cls}}]])}]}
 view.update(.1,scene)
 view.update(.1,scene)
 assert.equal(h.children.length,1)
 assert(h.children[0].children.length>10)
 h.updateMatrixWorld()
 h.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)))
}
console.log('Ark model, transit, interceptions, patrols and established colonies passed')
assert.deepEqual(Object.keys(hives()),['A','B'])
assert.equal(c.systems[2].planets[0].ward.faction,key)
game.campaign=c
// Use a separate campaign copy so time spent in the ward does not move
// the next outpost or Ark test across a campaign boundary.
{
 const trial=structuredClone(c)
 const patient={id:123,name:'Test',hp:100,alive:true,pos:soldier.pos,damage(n){this.hp-=n}}
 game.squad.push(patient)
 tick(.01)
 game.squad.pop()
 const ward={squad:[patient],time:50,medbay:[],campaign:trial,ship:{state:'landed'}}
 const brood=trial.factions[key].brood
 patient.damage(3,{faction:'colonial'},ward)
 patient.damage(0,{sp:'vxClaw'},ward)
 assert(!brood.infections)
 patient.damage(2,{sp:'vxSkitter'},ward)
 patient.damage(1,{faction:key},ward)
 assert.equal(Object.keys(brood.infections).length,1)
 patient.extracted=true
 const step=n=>{ward.time+=n;trial.time+=n;sys.campaignUpdate(trial,n,ward)}
 step(1)
 assert(!ward.medbay.length)
 ward.ship.state='outbound'
 step(1)
 assert.equal(ward.medbay[0],patient)
 assert.equal(patient.recoverAt,ward.time+90)
 patient.recoverAt=ward.time+10
 brood.infections=JSON.parse(JSON.stringify(brood.infections))
 step(89)
 assert.equal(patient.recoverAt,ward.time+1)
 patient.recoverAt=ward.time+50
 step(1)
 assert.equal(patient.recoverAt,ward.time+49)
 assert(!brood.infections[123])
 // A casualty is already in the game's medbay list on the pad. Keep the
 // flight separate from treatment and never add a second copy of the unit.
 Object.assign(patient,{hp:1,downed:false,extracted:false,boarded:false})
 ward.medbay.length=0
 patient.damage(1,{faction:key},ward)
 Object.assign(patient,{kestrelAt:ward.time,downed:true,boarded:true,extracted:true,recoverAt:ward.time+90})
 ward.medbay.push(patient)
 step(100)
 assert.equal(brood.infections[123].until,undefined)
 patient.kestrelAt=null
 step(1)
 assert.equal(ward.medbay.length,1)
 assert.equal(patient.recoverAt,ward.time+90)
 patient.recoverAt=ward.time+10
 step(2)
 assert.equal(patient.recoverAt,ward.time+88)
 step(88)
 assert(!brood.infections[123])
 console.log('Infection, extraction, treatment minimum and longer injuries passed')
}
function enter(i,n){
 game.planet=c.systems[i].planets[0]
 game.site=n?game.planet.sites.find(x=>x.vxPost===n):game.planet.sites[0]
 assert(game.site)
 list.length=0
 sys.siteLoaded(game,null)
}
function clearSite(i,n){
 enter(i,n)
 tick(5)
 const stage=hives()[game.planet.id].stage
 const size=1+11*stage
 assert.equal(list.length,size)
 assert.deepEqual(['vxCore','vxSkitter','vxClaw','vxGuard','vxSpine','vxSiege'].map(sp=>list.filter(x=>x.sp===sp).length),
   [1,2+6*stage,2*stage,stage,[0,0,2,3][stage],Number(stage===3)])
 const core=find('vxCore')
 assert(core)
 const a=hives()[game.planet.id],before=a.cleared.length
 for(const guard of list.slice(1)){
   guard.alive=false
   death(guard,soldier,game)
 }
 tick(400)
 assert.equal(a.cleared.length,before)
 assert.equal(list.length,size)
 assert(!find('vxMother'))
 core.alive=false
 death(core,soldier,game)
 death(core,soldier,game)
 assert.equal(a.cleared.length,before+1)
 return core
}
function visit(i){
 game.planet=c.systems[i].planets[0]
 game.site=game.planet.sites[0]
 list.length=0
 sys.siteLoaded(game,null)
 if(!i){tick(400);return}
 const stage=hives()[game.planet.id].stage
 const times=[5,25,50,80,100,125,155,175,200].slice(0,stage*3)
 const alerts=[]
 game.alert=msg=>alerts.push(msg)
 let elapsed=0
 for(const [index,due] of times.entries()){
   tick(due-elapsed-1)
   assert.equal(sys.snapshot(game).wave,index)
   assert(!find('vxMother'))
   assert(!find('vxSiege'))
   const before=list.length
   tick(1)
   assert(list.length>before)
   assert.equal(sys.snapshot(game).wave,index+1)
   assert(alerts.at(-1).includes('Wave '+(index+1)+'/'+times.length))
   if(index===1)assert(find('vxGuard'))
   elapsed=due
   sys.liveRestore(game,JSON.parse(JSON.stringify(sys.liveSnapshot(game))))
 }
 assert.equal(list.filter(a=>a.sp==='vxMother').length,1)
 assert.equal(list.filter(a=>a.sp==='vxSiege').length,stage===3?1:0)
 delete game.alert
}
visit(0)
assert.equal(list.length,0)
enter(1)
tick(1000)
assert.equal(list.length,0)
death({sp:'vxMother',vxSerial:hives().A.serial,role:'vx'+hives().A.serial},soldier,game)
assert(hives().A)
assert.equal(game.planet.sites.filter(x=>x.vxPost).length,12)
const stale=clearSite(1,1)
advance(30*60)
clearSite(1,2)
enter(1,1)
tick(10)
assert(!list.length)
c=JSON.parse(JSON.stringify(c))
game.campaign=c
sys.campaignLoaded(c)
advance(30*60-1)
assert.deepEqual(hives().A.cleared,[1,2])
advance(1)
assert.deepEqual(hives().A.cleared,[2])
enter(1,1)
death(stale,soldier,game)
assert(!hives().A.losses[1])
assert.equal(hives().A.rebuildLeft,3600)
advance(3600)
assert.deepEqual(hives().A.cleared,[])
assert.equal(hives().A.rebuildLeft,undefined)
assert.deepEqual(hives().B.cleared,[])
console.log('Outpost lock, duplicate kills, reload and staggered 60-minute rebuilds passed')
for(const [stage,hp] of [[1,650],[2,900],[3,1200]]){
 hives().A.stage=stage
 const total=3*2**(stage-1)
 for(let n=hives().A.cleared.length+1;n<=total;n++){
   enter(1)
   tick(500)
   assert(!list.length)
   clearSite(1,n)
 }
 assert.equal(hives().A.cleared.length,total)
 visit(1)
 assert.equal(find('vxMother').hp,hp)
 assert.equal(find('vxMother').maxHp,hp)
 assert.equal(species.vxMother.hp,650)
}
// A missing boss gets one replacement. Earlier waves stay completed.
find('vxMother').alive=false
tick(.1)
tick(6.5)
assert(!list.some(a=>a.sp==='vxMother'&&a.alive))
tick(1)
assert.equal(list.filter(a=>a.sp==='vxMother'&&a.alive).length,1)
assert.equal(list.filter(a=>a.sp==='vxSiege').length,1)
// Older saves already at the boss keep that objective.
sys.liveRestore(game,{serial:hives().A.serial,gate:hives().A.gate,elapsed:100,wave:3,motherMax:1200})
tick(400)
assert.equal(sys.snapshot(game).wave,3)
assert.equal(list.filter(a=>a.sp==='vxMother'&&a.alive).length,1)
console.log('3/6/9 waves, countdowns, reloads, boss recovery and stage health passed')
for(let n=1;n<=12;n++)clearSite(2,n)
for(const i of [2,1]){
 visit(i)
 assert(find('vxSiege'))
 const queen=find('vxMother')
 assert.equal(queen.hp,1200)
 assert.equal(queen.maxHp,1200)
 assert.equal(queen.def.armour,.35)
 assert.equal(queen.def.damage,20)
 queen.hp=431
 queen.maxHp=650
 sys.liveRestore(game,sys.liveSnapshot(game))
 delete queen.vxSerial
 tick(.1)
 assert.equal(queen.hp,431)
 assert.equal(queen.maxHp,1200)
 death(queen,soldier,game)
}
assert.equal(c.systems[2].planets[0].ward.faction,'colonial')
assert.equal(c.systems[2].planets[0].ward.control,.9)
assert.equal(c.systems[1].owner,'lost')
assert.equal(c.systems[1].planets[0].held,undefined)
advance(3000)
assert.equal(Object.keys(hives()).length,0)
assert(logs.some(l=>l.includes('last hive')))

// Run the installed game's diplomatic tick. Fail on the decision to sign,
// even if the mod would have restored the war a frame later.
Object.assign(ctx,{wf:()=>({minWar:480,peaceK:1,maxWars:2}),SNn:()=>({}),
 np:(c,k)=>c.war.armies.filter(a=>a.key===k),sA:()=>assert.fail('truce attempted'),
 DP:()=>null,V_o:(x,lo,hi)=>Math.max(lo,Math.min(hi,x)),mNn:{},lD:()=>1,bu:()=>0,Wn:()=>false})
vm.runInNewContext([fn('I5o'),fn('spa')].join('\n'),ctx)
const nox='noxian',pair=key+'|'+nox
const neutralDeal={kind:'peace',a:'colonial',b:'frontier'}
const sim={systems:[system(planet('NX'),nox),system(planet('VX'))],time:0,
 factions:{},treaties:{list:[neutralDeal,{a:nox,b:key,kind:'ceasefire'}]},
 war:{members:[nox],player:[],armies:[],stage:0,occ:{},rel:{}}}
layer.campaignInit(sim)
assert.deepEqual(sim.treaties.list,[neutralDeal])
const prior=JSON.parse(JSON.stringify(sim))
Object.assign(prior.war.rel[pair],{truce:5000,st:'neutral',wt:800})
layer.campaignLoaded(prior)
const relation=prior.war.rel[pair]
assert.equal(relation.truce,0)
for(const owner of ['lost',key,'lost']){
 prior.systems[1].owner=owner
 for(let i=0;i<200;i++){
   prior.time+=30
   ctx.I5o(prior,30)
   assert.equal(relation.st,owner===key?'war':'hostile')
   for(const kind of ['ceasefire','peace'])assert.equal(ctx.spa(prior,nox,key,kind),false)
 }
}
prior.systems[1].owner=key
prior.war.armies.push({key:nox,str:10})
ctx.we=(event,...args)=>{if(event==='systemFlipped')flip(...args)}
ctx.kd=(c,k)=>c.war.members.filter(v=>v!==k&&c.war.rel[ctx.Da(k,v)].st==='war')
ctx.pP(prior,prior.systems[0],nox,key,{worlds:false})
assert.equal(relation.st,'hostile')
layer.campaignUpdate(prior,1)
assert.equal(relation.st,'war')
ctx.we=()=>{}
ctx.kd=()=>[]
console.log('Noxian truce, ceasefire, reload and loss of territory checks passed')
console.log('Campaign registration, lanes, reload, protection, conquest, purge and extinction passed')

// Optional read-only test using a campaign slot. Deserialize in memory only.
if(process.argv[3]){
 const {gunzipSync}=await import('node:zlib')
 const body=JSON.parse(fs.readFileSync(process.argv[3])).body
 c=JSON.parse(body.startsWith('gz:')?gunzipSync(Buffer.from(body.slice(3),'base64')):body).data.campaign
 sys.campaignInit(c)
 advance(120*60*16)
 const worlds=c.systems.flatMap(s=>s.planets)
 const infected=worlds.filter(p=>hives()[p.id])
 const occupied=c.systems.filter(s=>s.owner===key)
 console.log('Simulated',worlds.length,'planets;',infected.length,'infected;',occupied.length,'systems claimed')
 assert(infected.length>1)
 assert(!infected.some(p=>p.start))
 assert(!occupied.some(s=>s.anchor))
 const recaptured=infected.find(p=>p.ward?.faction===key)
 if(recaptured){
   recaptured.ward.faction='frontier'
   advance(300)
   assert.equal(hives()[recaptured.id].stage,3)
   assert.equal(recaptured.ward.faction,'frontier')
   console.log('External recapture passed')
 }
}

let keydown,panel
globalThis.window={innerWidth:1000,innerHeight:700,addEventListener(type,cb){if(type==='keydown')keydown=cb}}
globalThis.document={body:{append(el){panel=el}},createElement(){return {
 style:{},offsetWidth:400,offsetHeight:200,getBoundingClientRect(){return {left:510,top:80}},setPointerCapture(id){this.captured=id},addEventListener(){},replaceChildren(...els){this.els=els},append(el){this.els.push(el)},remove(){panel=null}
}}}
const hud=campaignLayer(api,{UW:{corvette:{}},jP:ce,Oa:ctx.Du,$z:{joinWar:ctx.qje,flipWorld:ctx.OF,
 flipSystem:ctx.pP,wardHeld:holder,worldHolder:ctx.jje,warNote:ctx.Sl}},T,()=>mockSpace)
hud.campaignLoaded(c)
assert.equal(hud.canEncounter(c,'local.voraxis:hive',{kind:'raid'}),false)
assert.notEqual(hud.canEncounter(c,'raiders',{kind:'raid'}),false)
assert.notEqual(hud.canEncounter(c),false)
assert.notEqual(hud.canEncounter(c,'local.voraxis:hive',{kind:'war'}),false)
const toggle=()=>keydown({ctrlKey:true,shiftKey:true,code:'KeyH',preventDefault(){},stopPropagation(){}})
toggle()
assert(panel.els[1].textContent.includes('VORAXIS'))
assert.equal(panel.els[2].els.length,1+Object.keys(hives()).length+(c.factions[key].brood.ark?2:0))
const grip=panel.els[1]
grip.onpointerdown({button:0,pointerId:2,clientX:530,clientY:90,preventDefault(){}})
assert.equal(grip.captured,2)
hud.campaignUpdate(c,2)
assert.equal(panel.els[1],grip)
grip.onpointermove({pointerId:2,clientX:215,clientY:164})
assert.equal(panel.style.left,'195px')
assert.equal(panel.style.top,'154px')
grip.onpointermove({pointerId:2,clientX:1500,clientY:-42})
grip.onpointerup({pointerId:2})
assert.equal(panel.style.left,'600px')
assert.equal(panel.style.top,'0px')
toggle()
assert.equal(panel,null)
toggle()
assert.equal(panel.style.left,'600px')
panel.els[0].onclick()
assert.equal(panel,null)
console.log('Tracker toggle and world count passed')

// Exercise the actual default entry point with app URLs. Only resolve files
// present in the installed archive, and keep the renderer itself out of Node.
import setup from './local.voraxis/main.js'
import {registerHooks} from 'node:module'
const base='app://dropnauts/assets/'
globalThis.__testThree=T
globalThis.__testWar={joinWar:ctx.qje,flipWorld:ctx.OF,flipSystem:ctx.pP,
 wardHeld:holder,worldHolder:ctx.jje,warNote:ctx.Sl}
const requested=[]
const hooks=registerHooks({
 resolve(url,context,next){
   if(!url.startsWith(base))return next(url,context)
   const file=url.slice(base.length).split('?')[0]
   assert(entries[file],file)
   requested.push(url)
   return {url,shortCircuit:true}
 },
 load(url,context,next){
   if(!url.startsWith(base))return next(url,context)
   const source=url.includes('/boot-')?
     'export class hL{update(){}};export const hM={raider:{setup(){}}},eT={unarmed:{}},e1=()=>true,pT=()=>0,iq=()=>null,$y={TURRET_IX:1},$z=globalThis.__testWar,Oa=()=>{},jP={lost:{}},za={wildDog:{temper:"hostile"}}':
     'export const {ag,J,d,t,v}=globalThis.__testThree'
   return {source,format:'module',shortCircuit:true}
 }
})
const boot=base+Object.keys(entries).find(k=>/^boot-.*\.js$/.test(k))
const three=base+Object.keys(entries).find(k=>/^three-.*\.js$/.test(k))
document.baseURI='app://dropnauts/index.html'
const styles=[]
document.head={append(el){styles.push(el)}}
document.getElementById=id=>styles.find(el=>el.id===id)
assert(s.includes('id="gx-sum"')&&s.includes('id="gxv-${Te}"'))
let calls=0
for(const path of ['preload','resource','fallback']){
 const urls=[boot,three].map(u=>path==='fallback'?u:u+'?'+path)
 document.querySelectorAll=()=>path==='preload'?urls.map(href=>({href})):[]
 globalThis.performance={getEntriesByType:()=>path==='resource'?urls.map(name=>({name})):[]}
 requested.length=0
 await setup({...api,registerSystem(system){assert.equal(typeof system.campaignUpdate,'function');calls++}})
 assert.deepEqual(requested.sort(),urls.sort())
}
assert.equal(calls,3)
assert.equal(styles.length,1)
assert(styles[0].textContent.includes('#gxv-factions')&&styles[0].textContent.includes('#gx-sum'))
for(const factions of [3,4,5]){
 const members=['colonial','frontier','raiders','syndicate','cult'].slice(0,factions)
 members.push('noxian','helion')
 const sample={galaxyOpts:{factions},systems:[system(planet('seed'))],factions:{},
   war:{members,rel:{},armies:[],player:[],occ:{},flips:0}}
 layer.campaignInit(sample)
 layer.campaignLoaded(sample)
 assert.equal(sample.galaxyOpts.factions,factions)
 assert.equal(members.length,factions+3)
 assert(members.includes(key))
 layer.campaignUpdate(sample,60)
 assert.equal(sample.factions[key].brood.worlds.seed.stage,1)
}
console.log('Galaxy Options labels and all three base power settings passed')
hooks.deregister()
console.log('Startup passed via preload, resource history and fallback')

// Simulate army setup with the game's real creature meshes. In an open
// area one runner and one raider should produce four and two creatures.
// Run the whole pack again to catch accidental recursive spawning.
import {installArmy} from './local.voraxis/main.js'
{
 class Unit {
   update(){}
   stepMove(){return false}
   stepSep(){}
   setPath(){}
 }
 const setup={setup(){}}
 installArmy({}, {hL:Unit,hM:{runner:setup},za:species,eT:{unarmed:{}},pT:()=>0,e1:()=>true},T)
 const g={scene:new T.J(),units:[],time:1,nav:{...game.nav,findPath:()=>[]},_arrPut:false,
   spawnEnemy(x,z,ai,role){
     const u=Object.assign(new Unit(),{ai,role,side:'hostile',alive:true,pos:{x,z},
       mesh:new T.J(),ring:new T.J(),hp:100,maxHp:100,body:{},mods:{},yaw:0,lastHit:-10})
     setup.setup(u,this)
     this.units.push(u)
     return u
   }}
 const ai={faction:key,team:'test'}
 const add=(x,role)=>g.spawnEnemy(x,0,ai,role)
 const first=add(0,'runner'),second=add(10,'raider')
 const tickArmy=()=>{for(const u of g.units.slice())u.update(.1,g)}
 tickArmy();tickArmy()
 assert.equal(first.hp,10)
 const bars=first.mesh.children.at(-1).children.filter(child=>child.isSprite)
 assert.equal(bars.length,2)
 const full=bars[1].scale.x
 first.hp=5
 first.update(.1,g)
 assert.equal(bars[1].scale.x,full/2)
 first.alive=false
 first.update(.1,g)
 assert(bars.every(bar=>!bar.visible))
 first.alive=true
 first.hp=10
 assert.equal(second.hp,48)
 assert.equal(g.units.length,6)
 assert.equal(g.units.filter(u=>u.role==='runner').length,4)
 assert.equal(g._arrPut,false)
 // A second mother in the same frame must respect the shared limit.
 const mom=add(20,'corpsman'),other=add(20,'corpsman')
 g.units.push({alive:true,pos:{x:21,z:0},side:'friendly',damage(){}})
 for(let i=0;i<8;i++){mom.yaw=i*.7;other.yaw=i*.7+.35;mom.update(17,g);other.update(17,g)}
 const young=g.units.filter(u=>u.role==='runner')
 assert.equal(young.length,36)
 assert(young.slice(4).every(u=>Math.hypot(u.pos.x-20,u.pos.z)<6))
 assert.equal(new Set(young.map(u=>u.pos.x+','+u.pos.z)).size,36)
 assert.equal(g._arrPut,false)
 console.log('Army pack sizes, hatch locations, distinct cells and shared cap passed')
 const victim=g.units.find(u=>u.side==='friendly')
 let damage=0
 victim.damage=n=>damage+=n
 g.squad=[victim]
 g.fog={sightK:.65,seen:()=>true}
 const marksman=add(52,'marksman')
 marksman.update(.1,g)
 assert.equal(damage,0)
 marksman.pos.x=49
 marksman.update(.1,g)
 assert.equal(damage,0)
 marksman.pos.x=41
 g.fog.seen=()=>false
 marksman.update(.1,g)
 assert.equal(damage,0)
 g.fog.seen=()=>true
 marksman.update(.1,g)
 assert.equal(damage,6)
 marksman.pos.x=53
 g.fog.sightK=1
 marksman.update(3,g)
 assert.equal(damage,12)
 console.log('Army quills respect weather, squad fog and base rifle range')
}
