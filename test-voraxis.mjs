import fs from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {install,rollRelief} from './local.voraxis/main.js'
const b=fs.readFileSync(process.argv[2] || 'C:/Program Files (x86)/Steam/steamapps/common/Dropnauts/resources/app.asar')
const h=JSON.parse(b.toString('utf8',16,16+b.readUInt32LE(12)))
const entries=h.files.dist.files.assets.files
function source(prefix){
  const k=Object.keys(entries).find(k=>k.startsWith(prefix)&&k.endsWith('.js'))
  const v=entries[k], i=8+b.readUInt32LE(4)+Number(v.offset)
  return b.toString('utf8',i,i+v.size)
}
const s=source('boot-')
// Test the actual installed game. The mod guide does not expose a table
// for wildlife, so the short names here must follow the target build.
const wildlife=s.match(/([\w$]+) as zs,/)[1]
assert(s.includes(wildlife+'={wildDog:') && s.includes('window.__sys[e.name]=e'))
const T=await import('data:text/javascript;base64,'+Buffer.from(source('three-')).toString('base64'))
const species={wildDog:vm.runInNewContext('('+s.split(wildlife+'={wildDog:')[1].split(',wildBoar:')[0]+')')}
// The Hive's private wave recipes use short names. At the boundary with
// Dropnauts each species and its rig must share the same mod-qualified ID.
const spId=id=>'local.voraxis:'+id
const postKey='mod:local.voraxis:post'
const hiveSpecies=['vxSkitter','vxClaw','vxSpine','vxGuard','vxSiege','vxMother','vxCore','vxSporePod','vxSkyreaver','vxLance']
const code=source('fauna-life').split('web-shared-BlHqzAWE.js";')[1].split('export{')[0]
const {World,attack}=vm.runInNewContext(code+';({World:Et,attack:I})',{
  K:species,st:()=>()=>.5,nt:String,et:T.V,ot:()=>true,at:()=>false,w:{cap:30},Q:()=>1,
  lt:{on:false},R:0,it:()=>0,rt:()=>1,ut:()=>{},dt:()=>{}
})
for(const [stage,min,max] of [[1,15,25],[2,30,45],[3,50,75]]){
 const totals={}
 for(let i=0;i<100;i++){
   const values=[(i+.5)/100,i%2?.99999:0]
   const wave=rollRelief(stage,()=>values.shift()??.6)
   totals[wave.name]=(totals[wave.name]||0)+1
   assert.equal(wave.size,i%2?max:min)
   assert.equal(Object.values(wave.pack).reduce((a,b)=>a+b),wave.size)
   assert.equal(wave.pack.vxMother||0,i>=95?1:0)
   assert.equal(wave.pack.vxSiege||0,i>=80&&i<95?stage:0)
 }
 assert.deepEqual(Object.values(totals),[35,25,20,15,5])
}
const scene=new T.J()
let hits=0
let zone,hitAP
const soldier={alive:true,pos:{x:1,z:3},damage(n,source,g,opts){hits+=n;zone=opts?.zone;hitAP=opts?.ap}}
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
assert.equal(species[spId('vxSkitter')].damage,1)
assert.equal(species[spId('vxClaw')].damage,9)
const ext={[sys.name]:sys.snapshot(game)}
sys.siteLoaded(game,{ext})
tick(26.5)
assert.equal(list.length,28)
tick(1)
assert.equal(list.length,44)
const find=sp=>list.find(a=>a.sp===sp)
const shooter=find(spId('vxSpine'))
tick(.1)
assert(shooter.def.bite<2.6)
find(spId('vxGuard')).alive=false
tick(.1)
assert.equal(shooter.def.bite,2.6)
shooter.target=soldier
game.fog={sightK:.65,seen:()=>true}
assert.equal(shooter.def.reach,20.8)
const distant={sp:spId('vxSpine'),pos:{x:1,z:29}}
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
const gun=isolated.make(spId('vxSpine'),1,26,{role:'enc'})
isolated.update(.25)
assert.equal(hits,6)
assert.equal(gun.lastShot,game.time)
assert.equal(hitAP,10)
assert.equal(zone,'torso')
assert.equal(shooter.def.reach,32)
assert.equal(gun.target,soldier)
isolated.update(.1)
assert.equal(hits,6)
soldier.damage(0,gun,game,{zone:'head'})
assert.equal(zone,'torso')
assert.equal(shooter.def.reach,32)
soldier.damage(0,find(spId('vxClaw')),game,{zone:'head'})
assert.equal(zone,'head')
assert.equal(hitAP,undefined)
sys.liveRestore(game,sys.liveSnapshot(game))
tick(35)
assert.equal(list.length,46)
const ram=find(spId('vxSiege'))
assert.equal(ram.w.ap,14)
soldier.damage(0,ram,game,{zone:'leg'})
assert.equal(hitAP,14)
assert.equal(zone,'leg')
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
find(spId('vxMother')).alive=false
list[6].alive=false
tick(16)
assert.equal(list.length,57)
assert.equal(wild.rigs.size,10)
for(const id of hiveSpecies){
 assert(Object.hasOwn(species,spId(id))&&wild.rigs.has(spId(id)),id)
 assert(!Object.hasOwn(species,id)&&!wild.rigs.has(id),id)
}
for(const sp of ['vxSporePod','vxSkyreaver','vxLance'].map(spId))wild.W.make(sp,5,6,{role:'test'})
list.push(wild.W.make(spId('vxCore'),5,6,{role:'test'}))
for(const [id,rig] of wild.rigs){
 const a=find(id),slot=rig.alloc()
 assert(!a.neutral)
 rig.put(slot,a,false)
 assert(!slot.root.visible)
 a.atk=.3
 a.target=soldier
 rig.put(slot,a,true)
 if(id===spId('vxSpine'))assert(slot.dart.visible)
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

import {campaignLayer,warnHive} from './local.voraxis/main.js'
for(const token of ['Ghr as a0Q','Dd as OJ','ce as jR','flipWorld:vB','joinWar:gYe','flipSystem:oH','worldHolder:pYe','wardHeld:Il','jeo as gU'])assert(s.includes(token),token)
assert(source('live-tables').includes('jR as Ee')&&source('live-tables').includes('("FACTIONS",{obj:Ee'))
assert(source('wildlife-system').includes('Dt("faunaKilled",n,r||null,t)'))
const key='local.voraxis:hive'
const ce={lost:{},colonial:{name:'Colonial',short:'Col',col:'blue'},frontier:{}}
const logs=[]
const holder=p=>p.ward?.kind!=='none'&&p.ward?.faction||null
const ctx={ce,Lre:[],bp:()=> 'local.voraxis',Fa:(x,y)=>[x,y].sort().join('|'),Il:holder,
  pYe:p=>holder(p)||p.held||null,Ed:s=>s.owner,Sae:()=>false,U$o:()=>1,
  Dl:(c,k,msg)=>logs.push(msg),Og:(c,id)=>c.war.members.includes(id),qc:String,
  h:String,xe(){},_Ao:()=>null,Id:()=>[],fl:()=>false}
const fn=name=>{
  const start=s.indexOf('function '+name+'(')
  assert(start>=0,name)
  const open=s.indexOf('{',s.indexOf(')',start))
  let i=open,depth=0
  do{depth+=Number(s[i]==='{')-Number(s[i]==='}');i++}while(depth)
  return s.slice(start,i)
}
vm.runInNewContext(['sv','hYe','yYe','gYe','Dd','vB','oH'].map(fn).join('\n'),ctx)
const cls='local.voraxis:sporeArk'
const mockSpace={start(c,faction,opts){
 assert.deepEqual(opts.fleet,[[cls,1]])
 assert.equal(opts.landers,0)
 return c.encounter={id:42,faction,foes:[{cls,alive:true}]}
}}
let death,flip,ended
const api={on(event,f){if(event==='encounterEnded')ended=f;else if(event==='systemFlipped')flip=f;else{assert.equal(event,'faunaKilled');death=f}},
 patchTable({table,add}){if(table==='ROSTERS'){assert(add[key].weights.runner);return};assert.equal(table,'FACTIONS');ctx.sv(key,add[key])},
 registerSystem(o){sys=o;o.name='mod:local.voraxis:hive'},log:console.log}
const ships={corvette:{}}
const campaignWar={joinWar:ctx.gYe,flipWorld:ctx.vB,flipSystem:ctx.oH,
 wardHeld:holder,worldHolder:ctx.pYe,warNote:ctx.Dl}
const layer=campaignLayer(api,{UW:ships,jP:ce,Oa:ctx.Dd,a0Q:campaignWar},T,()=>mockSpace)
install(api,species,T,()=>wild,()=>[],layer)
const arkShip=ships[cls]
assert.deepEqual([arkShip.hp,arkShip.speed,arkShip.turn,arkShip.pref],[1700,30,.2,540])
assert.deepEqual(arkShip.gun,{range:850,dmg:9,rof:.85,acc:.5,guns:3})
const planet=(id,more={})=>({id,name:id,sites:[{mode:'mission',id:id+'1'}],...more})
const system=(p,owner='lost')=>({id:p.id,name:p.id,planets:[p],owner})
let c={factions:{},time:0,systems:[system(planet('home',{start:true})),system(planet('A')),
 system(planet('B',{ward:{kind:'state',faction:'colonial',control:.9}}),'colonial'),
 system(planet('out',{sites:[{mode:'outpost'},{mode:'mission'}]})),system(planet('isolated'))],
 lanes:[['A','B'],['B','home'],['A','out']],war:{members:['colonial','frontier'],player:[],rel:{},armies:[],occ:{},flips:0}}
const hives=()=>c.factions[key].brood.worlds
{
 // A mid-battle save contains both the live fight and planet snapshots.
 // Migrating only the current fight would leave an old garrison broken on
 // the next landing. Check both shapes, including the original v1 field.
 const trial=structuredClone(c),p=trial.systems[1].planets[0]
 const wildlife=id=>({v:2,groups:[{kind:'pack',sp:id('vxClaw')}],
   animals:[...hiveSpecies.map((sp,i)=>({sp:id(sp),hp:42+i,role:'vxPost-1-1-0-'+i,g:0})),
     {sp:'wildDog'},{sp:'another.mod:vxMother'},{sp:spId('vxMother')}]})
 const bare=id=>id
 const live={site:p.sites[0].id,ext:{wildlife:wildlife(bare)}}
 const post={id:'A-vxpost-1',mode:'fob',vxPost:1,state:{ext:{wildlife:wildlife(bare)}}}
 const v1={v:1,animals:[{kind:'vxSkitter',hp:3},{kind:'wildDog'}]}
 p.sites.push(post,{id:'A2',state:{ext:{wildlife:v1}}})
 for(let load=0;load<2;load++){
   sys.restoreGame(trial,{live})
   assert.deepEqual(live.ext.wildlife,wildlife(spId))
   assert.deepEqual(post.state.ext.wildlife,wildlife(spId))
   assert.deepEqual(v1.animals,[{kind:spId('vxSkitter'),hp:3},{kind:'wildDog'}])
   assert.equal(post.id,'A-vxpost-1')
   assert.equal(post[postKey],1)
   assert(!Object.hasOwn(post,'vxPost'))
 }
 console.log('Live and inactive wildlife, v1 species, stable outpost IDs and repeat migration passed')
}
{
 const p=planet('Eldeth'),h={worlds:{Eldeth:{stage:3}}}
 const campaign={ship:{planet:p.id},systems:[system(p)],factions:{[key]:{brood:h}}}
 const messages=[],g={campaign,alert:text=>messages.push(text)}
 const poll=()=>warnHive(campaign,g,h)
 poll();poll()
 assert.equal(messages.length,1)
 assert.match(messages[0],/Eldeth.*75%.*50%/)
 Object.assign(g,{planet:p,site:{mode:'outpost',name:'Eldeth Base'},fob:{supply:9,colony:{food:14}},
   food:7,rationNeed:3,colonistNeed:9})
 poll();poll()
 assert.match(messages[1],/food as cargo.*Low supplies/)
 g.fob.supply=g.fob.colony.food=0
 poll();poll()
 assert.match(messages[2],/Food depleted.*Supplies depleted/)
 g.fob.supply=1;poll();g.fob.supply=0;poll()
 assert.equal(messages.length,3)
 g.fob.supply=g.fob.colony.food=50;poll()
 g.fob.colony.food=5;poll()
 assert.equal(messages.length,4)
 delete h.worlds.Eldeth
 g.fob.supply=g.fob.colony.food=0;poll()
 assert.equal(messages.length,4)
 console.log('Arrival, ration and supply warnings, recovery and purge passed')
}
{
 // Use the installed drone controller and strike craft damage functions.
 // Stand in for the terrain, sounds and props so no GPU is needed here.
 const sim={de:T.V,ft:T.J,Beo:null,Tt:{},Ds:()=>0,$t:()=>new T.J(),ln:{hSmg:{burst:3}},
   i8t:{raiderQuad:{weapon:'hSmg'}},xe:()=>{},wDn:()=>true,
   fi:(hook,...args)=>sys[hook](...args)||[]}
 const spawn=vm.runInNewContext('let Feo=1;'+s.slice(s.indexOf('class Heo{'),s.indexOf('const Beo=new'))+
   fn('jeo')+fn('h8')+fn('$Ke')+';jeo',sim)
 install(api,species,T,()=>wild,()=>[],layer,spawn)
 const planetA=planet('aa'),site=planetA.sites[0]
 const colony={stage:1,serial:3,cleared:[]}
 const worlds={aa:colony}
 Object.assign(game,{planet:planetA,site,ship:{state:'inbound'},drones:[],enemies:[],
   fx:{flash(){},tracer(){},impact(){}},campaign:{systems:[system(planetA)],time:10,
     factions:{[key]:{brood:{worlds}}}}})
 game.L.pad={x:70,z:70}
 list.length=0
 sys.siteLoaded(game,null)
 const craft={pos:{x:70,y:15,z:70},hp:200,maxHp:200,aaT:0,st:{aa:1,armour:4}}
 tick(.1)
 assert.deepEqual(Array.from(list,a=>a.sp),[spId('vxSporePod')])
 const first=game.drones.length
 assert(first>=1&&first<=2)
 const flyer=game.drones[0]
 assert.equal(flyer.sp,spId('vxSkyreaver'))
 flyer.hp=70
 list[0].hp=100
 tick(2)
 assert.equal(flyer.hp,71.7)
 assert.equal(list[0].hp,100)
 assert.equal(sys.airThreats(game,craft).length,first+1)
 game.campaign.time+=10
 assert(flyer.isDrone&&flyer.flying&&!flyer.op)
 flyer.brain(flyer,.1,game)
 const before=flyer.pos.clone()
 flyer.fly(.1,game)
 assert(flyer.pos.distanceTo(before)>0)
 colony.stage=2
 tick(.1)
 assert.equal(list.length,1)
 assert(game.drones.length>=2&&game.drones.length<=3)
 assert.equal(game.drones[0],flyer)
 colony.stage=3
 tick(.1)
 tick(.1)
 assert.equal(list.length,2)
 const count=game.drones.length
 assert(count>=3&&count<=5)
 assert.equal(new Set(game.drones.map(a=>a.role)).size,count)
 game.ship.state='landed'
 assert(!sys.airThreats(game,{...craft,isKestrel:true}))
 game.ship.state='inbound'
 sim.h8(game,craft,.5)
 assert.equal(craft.hp,200-10-7*count-30)
 assert.equal(sys.airThreats(game,craft).length,0)
 const wingman={...craft,pos:{x:71,y:15,z:70}}
 assert.equal(sys.airThreats(game,wingman)[0].dmg,6)
 assert.equal(sys.airThreats(game,wingman).length,0)
 game.campaign.time+=10
 assert.equal(sys.airThreats(game,{...craft,isKestrel:true}).length,count+2)
 flyer.kill(game,soldier)
 game.campaign.time+=30
 tick(.1)
 assert.equal(game.drones.filter(a=>a.alive).length,count-1)
 for(const a of list){a.alive=false;death(a,soldier,game)}
 for(const a of game.drones)if(a.alive)a.kill(game,soldier)
 worlds.aa=JSON.parse(JSON.stringify(colony))
 list.length=0
 sys.liveRestore(game,sys.liveSnapshot(game))
 game.campaign.time+=1769
 tick(.1)
 assert.equal(list.length,0)
 assert.equal(sys.airThreats(game,craft).length,0)
 game.campaign.time++
 tick(.1)
 assert.equal(sys.airThreats(game,craft).length,1)
 game.campaign.time+=30
 tick(.1)
 assert.equal(sys.airThreats(game,craft).length,count+2)
 const hunter=game.drones.find(a=>a.alive)
 const snack=wild.W.make(spId('vxSkitter'),hunter.pos.x,hunter.pos.z,{role:'enc'})
 list.push(snack)
 hunter.hp=10
 tick(1)
 assert(snack.dead)
 assert.equal(hunter.hp,30.85)
 list.splice(list.indexOf(snack),1)
 delete worlds.aa
 tick(.1)
 assert(!sys.airThreats(game,craft))
 assert(!game.drones.some(a=>a.alive))
 assert(!list.some(a=>a.alive))
 list.length=0
 delete game.L.pad
 game.drones=[]
 console.log('Hive AA stages, flight, armour, cooldown, Kestrel, regrowth and purge passed')
}
// Compare the actual game methods with identical weather, difficulty and
// staffing. A five-food greenhouse and two soldiers eating half a unit
// each should add four supplies per minute before the Hive arrives.
{
 const methods=s.slice(s.indexOf('get foodRate(){return Oq'),s.indexOf('updateFoodPile(t=!1)'))
 const ration=s.slice(s.indexOf('updateRations(t){'),s.indexOf('updateColony(t){'))
 const table=s.match(/ion=({camp:[^}]+})/)[1]
 const engine={jL:()=>1,K$:()=>1,Yl:()=>1,Oge:()=>1,Qa:{},lr:r=>r.def.food,
   qwo:()=>false,hxn:()=>0,jbn:.5,K8:e=>e.hold??={t:0}}
 const {Base,run}=vm.runInNewContext(`
  const ion=${table}
  class Oq{${methods} ${ration} get prodBonus(){return 2}}
  ${fn('lYe')}
  ${fn('aKn')}
  ${fn('c$o').split('const m=d.some')[0]}}
  ;({Base:Oq,run:aKn})`,engine)
 const base=id=>({id,mode:'fob',status:'active',state:{supply:20,structures:[
   {kind:'greenhouse',built:true,def:{food:5}},{kind:'garden',built:true,wrecked:true,def:{food:2}},
   {kind:'farmField',built:false,def:{food:3}}]}})
 const here=base('live'),away=base('remote'),clean=base('clean')
 const p=planet('foodA',{sites:[here,away]}),other=planet('foodB',{sites:[clean]})
 const worlds={},campaign={systems:[system(p),system(other)],factions:{[key]:{brood:{worlds}}}}
 const pair=[{alive:true},{alive:true}]
 const opt={here,hold:{ration:.5},parties:new Map([[away.id,pair],[clean.id,pair]])}
 globalThis.__director={campaign,sitesOpt:()=>opt}
 const fob=new Base(),g={planet:p,site:here,campaign,squad:pair,fob}
 Object.assign(fob,{game:g,structures:here.state.structures,supply:20})
 const update=Base.prototype.updateRations
 // Reproduce the Eldeth ration deficit with the game's own ration and
 // landing code. Keep production and population fixed to isolate cargo
 // from repairs, weather, losses and the pilot's ability to land.
 {
   const colony={pop:88,food:53},site={mode:'outpost',outpost:{},colony}
   const ship={food:2940},squad=Array.from({length:6},()=>({alive:true}))
   const active={campaign:{...campaign,ship},planet:p,site,squad,
     fob:{colony,supply:44,foodSources(){return [{v:26.02}]}}}
   worlds[p.id]={stage:3}
   active.fob.game=active
   sys.siteLoaded(active,null)
   Object.assign(engine,{nFn:()=>22,nOt:()=>0,Fb:()=>648})
   vm.runInNewContext(fn('hAt'),engine)
   const land=vm.runInNewContext([fn('XJn'),fn('QJn'),fn('PMe'),fn('_5e'),
     '(g,t,n)=>{XJn(g.campaign,"food",-n);return _5e(g,t,{food:n})}'].join('\n'),
     {$B:()=>['food'],nT:(m,k)=>m[k],bM:Math.floor,Fb:()=>648,
      NMe:t=>t.colony,_Pe:(m,k,n)=>m[k]=n,pw:m=>m.food>0})
   const minute=()=>{active._ratT=0;update.call(active,60)}
   for(let i=0;i<3;i++)minute()
   assert.equal(colony.food,0)
   assert(active.fob.supply<44)
   colony.food=53;active.fob.supply=44
   for(let i=0;i<70;i++){
     if(i%4===0)assert.equal(land(active,site,80).landed.food,80)
     minute()
     assert(colony.food>0)
     assert.equal(active.fob.supply,44)
   }
   assert.equal(ship.food,1500)
   console.log('Eldeth fixed-demand model, 70 minutes, 18 food deliveries, food left',colony.food.toFixed(2))
   // Drive the real off-site branch with no resident squad. Stop after
   // production so the governor cannot spend the result on construction.
   // Include the site's scheduling loop. It decides which settlements
   // have a live FOB, which are skipped, and when rates must be restored.
   const offsite=fn('v$o').split('if(e.occupied||(u&&!u.liveN')[0]
   assert(offsite.endsWith(';'))
   let rates,failDuringProduction=false
   function production(){
     if(failDuringProduction)throw Error('deferred production failure')
     return {food:18*rates.foodRate,supply:6*rates.supplyRate,stockCap:500}
   }
   // Small frame steps queue the work, then run a separate loop after
   // skipSite has already been checked for the last site in the galaxy.
   // Keep both branches of the game's scheduler and its frame budget.
   const scheduler=s.slice(s.indexOf('const JTe=new WeakMap;let f$o='),s.indexOf(',tKn=new WeakMap,nKn='))+
     ';'+s.slice(s.indexOf('const Frt=e=>kae.BASE'),s.indexOf('function y$o('))
   const simulate=vm.runInNewContext([scheduler,fn('aKn'),fn('aRt'),offsite+'t.stock=S}', 'm$o'].join(';'),{
     bo:()=>true,B7t:()=>false,rKn:(campaign,sys,p)=>({campaign,p}),ul:e=>e.colony,E8:()=>0,
     hY:()=>null,Sp:()=>1,Oge:()=>1,Hwo:()=>null,_$o:()=>({}),Ywo:production,
     jL:()=>1,j5:()=>({prod:1}),kP:()=>1,Yl:()=>1,K$:()=>1,jce:()=>({supply:1}),
     Do:()=>null,JO:()=>false,n1:()=>{},hxn:i=>i.herd.n,nFn:()=>0,hAt:engine.hAt,Fb:engine.Fb})
   const make=id=>({id,mode:'outpost',outpost:{stock:100,baseRate:4},colony:{food:50,pop:5,herd:{n:2}}})
   const remote=make('distant'),live=make('here'),skip=make('skipped'),normal=make('healthy')
   const original=globalThis.__director
   const simCampaign={...campaign,difficulty:{foodRate:1,supplyRate:1},
     systems:[system({...p,sites:[live,skip,remote]}),system({...other,sites:[normal]})]}
   globalThis.window={__sys:{difficultyEcon:{campaignUpdate:c=>{rates=c.difficulty}}}}
   const director=globalThis.__director={campaign:simCampaign,
     sitesOpt:()=>({here:live,hereFob:{},skipSite:site=>site===skip}),
     campaignBlock(dt=60,fail=false){
       const options=this.sitesOpt(dt,1)
       if(fail){options.skipSite(remote);throw Error('test failure')}
       simulate(simCampaign,dt,options)
     }}
   sys.siteLoaded(active,null)
   const herd=remote.colony.herd
   const fields=[live,skip,remote,normal].map(site=>[site,Object.getOwnPropertyDescriptor(site,'outpost')])
   function restored(){
     assert.equal(rates,simCampaign.difficulty)
     assert.equal(remote.colony.herd,herd)
     for(const [site,field] of fields){
       assert.deepEqual(Object.getOwnPropertyDescriptor(site,'outpost'),field,site.id+' must own a data property after the pass')
       assert.equal(site.outpost,field.value)
       assert.equal(site.outpost.baseRate,4)
     }
     for(const site of [live,skip])assert.deepEqual([site.colony.food,site.outpost.stock],[50,100])
   }
   assert.throws(()=>director.campaignBlock(60,true),/test failure/)
   restored()
   let count=0
   for(const [stage,food,supply] of [[1,18,9],[2,15,7.5],[3,5,5],[3,5,5],[0,20,10]]){
     if(stage)worlds[p.id]={stage}
     else delete worlds[p.id]
     remote.colony.food+=8
     remote.outpost.stock+=3
     const start=[remote.colony.food,remote.outpost.stock]
     director.campaignBlock()
     assert.equal(remote.colony.food,start[0]+food)
     assert.equal(remote.outpost.stock,start[1]+supply)
     restored()
     count++
     assert.equal(normal.colony.food,50+20*count)
     assert.equal(normal.outpost.stock,100+10*count)
   }
   // Small frames process the oldest waiting site first. A one-second
   // backlog may fit only the first site. A three-second backlog must run
   // both sites, even when the first used up the normal per-frame budget.
   worlds[p.id]={stage:3}
   const amounts=site=>[site.colony.food,site.outpost.stock]
   function checkYield(site,start,seconds,expected){
     const delta=amounts(site).map((n,i)=>n-start[i])
     for(const [i,value] of delta.entries())assert(Math.abs(value-expected[i]*seconds/60)<1e-8,
       site.id+' deferred '+['food','supply'][i]+' rate of '+value*60/seconds+' should equal '+expected[i])
     assert.equal(site.outpost.simT,0)
   }
   const start=amounts(remote),cleanStart=amounts(normal)
   for(let i=0;i<4;i++){director.campaignBlock(.25);restored()}
   checkYield(remote,start,1,[5,5])
   assert.deepEqual(amounts(normal),cleanStart)
   director.campaignBlock(.25)
   restored()
   checkYield(normal,cleanStart,1.25,[20,10])
   for(const [stage,food,supply] of [[1,18,9],[2,15,7.5],[3,5,5],[0,20,10]]){
     if(stage)worlds[p.id]={stage}
     else delete worlds[p.id]
     for(const [a,b] of [[3.25,3],[3,3.25]]){
       remote.outpost.simT=a-.25
       normal.outpost.simT=b-.25
       const one=amounts(remote),two=amounts(normal)
       director.campaignBlock(.25)
       restored()
       checkYield(remote,one,a,[food,supply])
       checkYield(normal,two,b,[20,10])
     }
   }
   worlds[p.id]={stage:3}
   remote.outpost.simT=.75
   failDuringProduction=true
   assert.throws(()=>director.campaignBlock(.25),/deferred production failure/)
   restored()
   failDuringProduction=false
   console.log('Deferred settlement production, both queue orders, purge and property restoration after errors passed')
   delete globalThis.window
   globalThis.__director=original
   console.log('Off-site settlements: all stages, 20/10 to 5/5, herd, deliveries, skip, exceptions and purge passed')
   delete worlds[p.id]
 }
 // A supply bonus of 2 falls to 1 on a Hive world. Check it separately
 // so a change to the harvest cannot quietly weaken the workshops too.
 for(const [stage,food,bonus] of [[0,5,2],[1,4.5,1.8],[2,3.75,1.5],[3,1.25,1],[0,5,2]]){
   if(stage)worlds[p.id]={stage}
   else delete worlds[p.id]
   sys.siteLoaded(g,null)
   sys.liveRestore(g,null)
   assert.equal(fob.supply,20)
   assert.equal(fob.foodRate,food)
   assert.equal(fob.prodBonus,bonus)
   here.mode='outpost'
   assert.equal(fob.foodRate,food)
   assert.equal(fob.prodBonus,bonus)
   here.mode='fob'
   update.call(g,60)
   assert.equal(g.food,food)
   assert.equal(g.rationNeed,1)
   assert.equal(fob.supply,19+food)
   fob.supply=20
   const pass=globalThis.__director.sitesOpt()
   run(campaign,null,p,away,60,pass)
   run(campaign,null,other,clean,60,pass)
   assert.equal(away.state.supply,19+food)
   assert.equal(clean.state.supply,24)
   assert.equal(opt.hold.ration,.5)
   away.state.supply=clean.state.supply=20
 }
 const bodies=['vxSkitter','vxSpine','vxGuard','vxClaw','vxSiege','vxMother','vxCore'].map(spId).map(sp=>({sp}))
 bodies.push({faction:key},{ident:{culture:'voraxis'}},{faction:'other'})
 const vat={kind:'soylentMachine',built:true}
 g.units=bodies.map((body,i)=>({order:{type:'colonyBurial',body,vat:i%2?undefined:vat,bury:2}}))
 sys.update(g,0)
 for(const u of g.units.slice(0,-1))assert.equal(u.order.vat,null)
 assert.equal(g.units.at(-1).order.vat,undefined)
 // Run the shipped burial handler from the hauling step. The worker is
 // already at the destination, so only the game's choice of grave or vat
 // decides whether a body becomes three supply.
 const colonyCode=source('colony-system')
 const noop=()=>{}
 const burial=vm.runInNewContext('const ct={};'+
   colonyCode.slice(colonyCode.indexOf('const Ln={SPOILS:'),colonyCode.indexOf('const On=t=>Qe'))+
   colonyCode.slice(colonyCode.indexOf('ct.colonyBurial='),colonyCode.indexOf(';const E={HP:.7'))+
   ';ct.colonyBurial',{Bn:noop,Hn:()=>null,it:()=>false,pt:()=>({}),gt:()=>true,O:noop,
     P:noop,St:noop,bo:noop,Zs:noop,Qs:()=>({y:0}),uo:noop,p:noop})
 const sim={fob:{colony:{},structures:[vat],supply:0},squad:[],enemies:[],corpses:[...bodies],alert:noop}
 for(const u of g.units){
   u.order.loaded=true
   burial(u,6,sim)
 }
 assert(bodies.slice(0,-1).every(b=>b.buried&&!b.rendered))
 assert(bodies.at(-1).rendered)
 assert.equal(sim.fob.supply,3)
 delete globalThis.__director
 console.log('FOB food passed on screen and away: 5 / 4.5 / 3.75 / 1.25 / 5 after purge')
}
for(const [pop,min,max] of [[19,50,75],[20,63,94],[40,75,113],[68,88,131],[100,100,150],[800,100,150]]){
 for(const rand of [0,.99999]){
   const wave=rollRelief(3,()=>rand,pop)
   assert.equal(wave.size,rand?max:min)
   assert.equal(Object.values(wave.pack).reduce((a,b)=>a+b),wave.size)
 }
}
const advance=dt=>{c.time+=dt;sys.campaignUpdate(c,dt)}
sys.campaignInit(c)
{
 const tuned=JSON.parse(JSON.stringify(c)),h=tuned.factions[key].brood
 h.durationScale=.75
 layer.campaignLoaded(tuned)
 layer.campaignUpdate(tuned,600)
 assert.equal(h.worlds.A.left,2700)
 h.durationScale=1.25
 layer.campaignUpdate(tuned,2700)
 assert.equal(h.worlds.A.left,9000)
 layer.campaignUpdate(tuned,9000)
 assert.equal(h.arkWait,18000)
 assert.equal(h.worlds.A.stage,3)
}
assert.equal(c.war.raise[key],false)
assert.equal(c.war.rel['colonial|'+key].st,'hostile')
assert.equal(c.factions[key].brood.ark.duration,600)
advance(599)
assert.deepEqual(Object.keys(hives()),[])
advance(1)
assert.deepEqual(Object.keys(hives()),['A'])
const freshPosts=c.systems[1].planets[0].sites.filter(s=>s[postKey])
assert.equal(freshPosts.length,3)
assert.deepEqual(freshPosts.map(s=>s.id),['A-vxpost-1','A-vxpost-2','A-vxpost-3'])
assert(freshPosts.every(s=>!Object.hasOwn(s,'vxPost')))
freshPosts[0].status='active'
advance(60*60-1)
assert.equal(hives().A.stage,1)
freshPosts[0].status='unknown'
advance(1)
assert.equal(hives().A.stage,2)
assert.equal(c.systems[1].planets[0].sites.filter(s=>s[postKey]).length,6)
advance(120*60-1)
assert.equal(hives().A.stage,2)
c=JSON.parse(JSON.stringify(c))
sys.campaignInit(c)
sys.campaignLoaded(c)
assert.equal(c.war.members.length,3)
advance(1)
assert.equal(hives().A.stage,3)
// With no lane to a second system, the only eligible target is a
// neighbour of the source planet. Test both sides of its arrival.
{
 const local=structuredClone(c)
 local.lanes=[]
 local.systems[1].planets.push(planet('neighbour'))
 const h=local.factions[key].brood
 layer.campaignUpdate(local,240*60)
 assert.equal(h.ark.to,'neighbour')
 assert.equal(h.ark.duration,600)
 layer.campaignUpdate(local,599)
 assert.equal(h.worlds.neighbour,undefined)
 const loaded=structuredClone(local)
 layer.campaignLoaded(loaded)
 assert.equal(loaded.factions[key].brood.ark.left,1)
 layer.campaignUpdate(loaded,1)
 assert.equal(loaded.factions[key].brood.worlds.neighbour.left,3600)
}
advance(240*60-1)
assert(!c.factions[key].brood.ark)
advance(1)
assert.equal(c.factions[key].brood.ark.left,1200)
assert.equal(c.systems[1].owner,key)
assert.equal(c.war.rel['colonial|'+key].st,'war')
assert(!hives().B)
advance(1199)
const snapshot=JSON.stringify(c)
// A second load must preserve the converted timers, including a flight
// already underway and a soldier already receiving treatment.
{
 const old=JSON.parse(snapshot),h=old.factions[key].brood
 delete h.fastTimers
 delete h.spreadVersion
 delete h.rebuildInterval
 Object.assign(h,{clock:232,arkWait:8100,infections:{42:{until:old.time+140}}})
 Object.assign(h.ark,{duration:180,left:38})
 Object.assign(h.worlds.A,{stage:2,left:600,rebuildLeft:500,cleared:[1]})
 for(let i=0;i<2;i++){
   sys.campaignLoaded(old)
   assert.deepEqual([h.clock,h.arkWait,h.ark.duration,h.ark.left,h.worlds.A.left,h.worlds.A.rebuildLeft,h.infections[42].until-old.time],
     [116,8100,90,19,600,125,70])
 }
 const u={id:42,recoverAt:190},ward={time:50,squad:[u],medbay:[u]}
 old.time++
 ward.time++
 sys.campaignUpdate(old,1,ward)
 assert.equal(u.recoverAt,120)
 console.log('Legacy timer migrations applied once across two loads')
}
{
 const old=JSON.parse(snapshot),h=old.factions[key].brood
 delete h.rebuildInterval
 delete h.spreadVersion
 Object.assign(h.worlds.A,{stage:2,left:600,rebuildLeft:1200,cleared:[1]})
 const clock=h.clock,flight=h.ark.left
 for(let i=0;i<2;i++){
   sys.campaignLoaded(old)
   assert.deepEqual([h.rebuildInterval,h.worlds.A.rebuildLeft,h.worlds.A.left,h.clock,h.ark.left],
     [1800,600,1200,clock,flight])
 }
 console.log('0.9.7 saves shorten rebuilds and extend growth once, leaving flights intact')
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
   advance(240*60-1201)
   assert(!c.factions[key].brood.ark)
   advance(1)
   assert.equal(c.factions[key].brood.ark.left,1200)
 }
}
c=JSON.parse(snapshot)
sys.campaignLoaded(c)
advance(1)
assert.equal(hives().B.stage,1)
advance(180*60-1)
assert.equal(hives().B.stage,2)
advance(1)
assert.equal(hives().B.stage,3)
advance(24*60*60)
assert.equal(hives().A.stage,3)
assert.equal(hives().B.stage,3)
console.log('60/120 minute stages, 240 minute production and 10/20 minute Ark transit passed')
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
 patient.damage(0,{sp:spId('vxClaw')},ward)
 assert(!brood.infections)
 patient.damage(2,{sp:spId('vxSkitter')},ward)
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
 game.site=n?game.planet.sites.find(x=>x[postKey]===n):game.planet.sites[0]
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
 assert.deepEqual(['vxCore','vxSkitter','vxClaw','vxGuard','vxSpine','vxSiege','vxMother'].map(spId).map(sp=>list.filter(x=>x.sp===sp).length),
   [1,7*stage-2,2*stage,stage,stage,1,1])
 assert.equal(find(spId('vxSiege')).maxHp,[0,200,400,800][stage])
 const sentry=find(spId('vxMother'))
 assert.equal(sentry.def.name,'Broodmother')
 assert(!sentry.vxCrowned)
 assert.equal(sentry.maxHp,[0,120,180,240][stage])
 sentry.hp=37
 sys.liveRestore(game,sys.liveSnapshot(game))
 tick(20)
 assert.equal(sentry.hp,37+sentry.maxHp*.2)
 assert.equal(list.length,size)
 const core=find(spId('vxCore'))
 assert(core)
 const a=hives()[game.planet.id],before=a.cleared.length
 for(const guard of list.slice(1)){
   guard.alive=false
   death(guard,soldier,game)
 }
 tick(400)
 assert.equal(a.cleared.length,before)
 assert.equal(list.length,size)
 assert(!list.some(a=>a.alive&&a.sp===spId('vxMother')))
 assert.equal(hives()[game.planet.id],a)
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
   assert(!find(spId('vxMother')))
   assert(!find(spId('vxSiege')))
   const before=list.length
   if(index===times.length-1){
     // Simulate a site where an escort would fit but the queen cannot
     // spawn. No false final announcement or orphaned escort is allowed.
     const spawn=wild.W.spawnAround,prior=alerts.length
     wild.W.spawnAround=function(sp,...args){
       return sp===spId('vxMother')?[]:spawn.call(this,sp,...args)
     }
     try{tick(1)}finally{wild.W.spawnAround=spawn}
     assert.equal(sys.snapshot(game).wave,index)
     assert.equal(list.length,before)
     assert.equal(alerts.length,prior)
     sys.liveRestore(game,JSON.parse(JSON.stringify(sys.liveSnapshot(game))))
     tick(2.5)
     const name=stage===3?'Hive Broodmother':'Broodmother'
     assert(alerts.at(-1).includes('Kill the '+name))
     const queen=find(spId('vxMother')),rig=wild.rigs.get(spId('vxMother')),slot=rig.alloc()
     assert.equal(queen.def.name,name)
     assert.equal(species[spId('vxMother')].name,'Broodmother')
     rig.put(slot,queen,true)
     assert.equal(slot.crest.visible,stage===3)
     const scale=slot.root.scale.x
     rig.put(slot,{...queen,vxCrowned:false},true)
     assert(!slot.crest.visible)
     assert.equal(scale,slot.root.scale.x*(stage===3?1.25:1))
     rig.release(slot)
   }else tick(1)
   assert(list.length>before)
   assert.equal(sys.snapshot(game).wave,index+1)
   assert(alerts.at(-1).includes('Wave '+(index+1)+'/'+times.length))
   if(index===1)assert(find(spId('vxGuard')))
   elapsed=due
   sys.liveRestore(game,JSON.parse(JSON.stringify(sys.liveSnapshot(game))))
 }
 assert.equal(list.filter(a=>a.sp===spId('vxMother')).length,1)
 assert.equal(list.filter(a=>a.sp===spId('vxSiege')).length,1)
 assert.equal(find(spId('vxSiege')).maxHp,[0,200,400,800][stage])
 assert.equal(new Set(list.map(a=>a.sp)).size,6)
 delete game.alert
}
visit(0)
assert.equal(list.length,0)
enter(1)
tick(1000)
assert.equal(list.length,0)
death({sp:spId('vxMother'),vxSerial:hives().A.serial,role:'vx'+hives().A.serial},soldier,game)
assert(hives().A)
assert.equal(game.planet.sites.filter(x=>x[postKey]).length,12)
// An older save may still have a Skitterling in the slot now occupied
// by the garrison mother. Its death must count once and stay counted.
enter(1,12)
tick(5)
const oldGuard=find(spId('vxMother'))
oldGuard.sp=spId('vxSkitter')
oldGuard.alive=false
death(oldGuard,soldier,game)
death(oldGuard,soldier,game)
assert.deepEqual(hives().A.losses[12],[6])
enter(1,12)
tick(5)
assert.equal(list.length,33)
assert(!find(spId('vxMother')))
delete hives().A.losses[12]
const stale=clearSite(1,1)
{
 // The time spent fighting the guards must not eat into the grace period.
 tick(119)
 assert(!list.some(a=>a.alive))
 sys.liveRestore(game,JSON.parse(JSON.stringify(sys.liveSnapshot(game))))
 game.extracting=true
 tick(1)
 const relief=list.filter(a=>a.alive)
 assert(relief.length>=50&&relief.length<=75)
 assert(relief.every(a=>a.role==='enc'&&!a.vxCrowned))
 for(const sp of ['vxSkitter','vxClaw','vxSpine','vxGuard'].map(spId))assert(relief.some(a=>a.sp===sp))
 assert(relief.some(a=>Math.hypot(a.pos.x-relief[0].pos.x,a.pos.z-relief[0].pos.z)>45))
 game.extracting=false
 for(const a of relief){a.alive=false;death(a,soldier,game)}
 assert.deepEqual(hives().A.cleared,[1])
 assert.equal(hives().A.rebuildLeft,1800)
 tick(119)
 assert(!list.some(a=>a.alive))
 tick(1)
 assert.equal(sys.snapshot(game).reliefCount,2)
 tick(120)
 tick(120)
 tick(120)
 assert(list.filter(a=>a.alive).length<=150)
 assert(sys.snapshot(game).pendingRelief)
 assert.equal(sys.snapshot(game).wave,0)
 // Simulate blocked terrain, then reload before the retry. Force the
 // rare escort here so every run checks that she cannot purge a world.
 for(const a of list)a.alive=false
 const pending=rollRelief(3,()=>.97)
 sys.liveRestore(game,{...sys.liveSnapshot(game),pendingRelief:pending})
 const nearest=game.nav.nearestFree
 game.nav.nearestFree=()=>null
 try{tick(3)}finally{game.nav.nearestFree=nearest}
 assert.deepEqual(sys.snapshot(game).pendingRelief,pending)
 sys.liveRestore(game,JSON.parse(JSON.stringify(sys.liveSnapshot(game))))
 tick(3)
 const mother=list.find(a=>a.alive&&a.sp===spId('vxMother'))
 assert(mother&&!mother.vxCrowned&&mother.role==='enc')
 assert.equal(list.filter(a=>a.alive).length,pending.size)
 mother.alive=false
 death(mother,soldier,game)
 assert.deepEqual(hives().A.cleared,[1])
 console.log('Two-minute relief packs, extraction, reload and population limit passed')
}
{
 // Claiming the camp must discard any leftover extraction timer. Use a
 // copy here so the campaign below can still revisit its original spire.
 const site=game.site,world=hives().A
 game.site={...site,mode:'outpost',status:'outpost'}
 list.length=0
 tick(599)
 assert.equal(list.length,0)
 const saved=JSON.parse(JSON.stringify(sys.liveSnapshot(game)))
 assert(saved.reliefLeft>=1&&saved.reliefLeft<=301)
 sys.liveRestore(game,saved)
 const troops=game.squad
 game.squad=[]
 tick(900)
 game.squad=troops
 game.waveLive=true
 tick(900)
 game.waveLive=false
 assert.equal(sys.snapshot(game).reliefLeft,saved.reliefLeft)
 const oldGate=world.gate
 world.gate=(oldGate||0)+1
 tick(saved.reliefLeft)
 world.gate=oldGate
 assert(list.length>=50&&list.length<=75)
 assert(list.every(a=>a.role==='enc'&&!a.vxCrowned))
 assert.deepEqual(world.cleared,[1])
 const next=sys.snapshot(game).reliefLeft
 assert(next>=600&&next<=900)
 list.length=0
 tick(next-1)
 assert(!list.length)
 tick(1)
 assert(list.length>=50&&list.length<=75)
 list.length=0
 const oldDelay=sys.snapshot(game).reliefLeft
 game.site.colony={pop:68}
 tick(1)
 assert.equal(sys.snapshot(game).reliefLeft,oldDelay*.4-1)
 tick(sys.snapshot(game).reliefLeft)
 assert(list.length>=88&&list.length<=131)
 const delay=sys.snapshot(game).reliefLeft
 assert(delay>=240&&delay<=360)
 list.length=0
 delete hives().A
 tick(1000)
 assert(!list.length)
 hives().A=world
 game.site=site
 console.log('Permanent settlement timing, save, idle, simultaneous raid, regrowth and purge passed')
}
advance(15*60)
clearSite(1,2)
enter(1,1)
tick(10)
assert(!list.length)
c=JSON.parse(JSON.stringify(c))
game.campaign=c
sys.campaignLoaded(c)
advance(15*60-1)
assert.deepEqual(hives().A.cleared,[1,2])
advance(1)
assert.deepEqual(hives().A.cleared,[2])
enter(1,1)
death(stale,soldier,game)
assert(!hives().A.losses[1])
assert.equal(hives().A.rebuildLeft,1800)
advance(1799)
assert.deepEqual(hives().A.cleared,[2])
advance(1)
assert.deepEqual(hives().A.cleared,[])
assert.equal(hives().A.rebuildLeft,undefined)
assert.deepEqual(hives().B.cleared,[])
console.log('Outpost lock, duplicate kills, reload and staggered 30-minute rebuilds passed')
for(const [stage,hp] of [[1,650],[2,900],[3,12000]]){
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
 assert.equal(find(spId('vxMother')).hp,hp)
 assert.equal(find(spId('vxMother')).maxHp,hp)
 assert.equal(species[spId('vxMother')].hp,650)
}
// A missing boss gets one replacement. Earlier waves stay completed.
find(spId('vxMother')).alive=false
tick(.1)
tick(6.5)
assert(!list.some(a=>a.sp===spId('vxMother')&&a.alive))
tick(1)
assert.equal(list.filter(a=>a.sp===spId('vxMother')&&a.alive).length,1)
assert.equal(list.filter(a=>a.sp===spId('vxSiege')).length,1)
// Older saves already at the boss keep that objective.
sys.liveRestore(game,{serial:hives().A.serial,gate:hives().A.gate,elapsed:100,wave:3,motherMax:1200})
tick(400)
assert.equal(sys.snapshot(game).wave,3)
assert.equal(list.find(a=>a.sp===spId('vxMother')&&a.alive).maxHp,1200)
assert.equal(list.filter(a=>a.sp===spId('vxMother')&&a.alive).length,1)
console.log('3/6/9 waves, countdowns, reloads, boss recovery and stage health passed')
for(let n=1;n<=12;n++)clearSite(2,n)
for(const i of [2,1]){
 visit(i)
 assert(find(spId('vxSiege')))
 const queen=find(spId('vxMother'))
 assert.equal(queen.hp,12000)
 assert.equal(queen.maxHp,12000)
 assert.equal(queen.def.armour,.35)
 assert.equal(queen.def.damage,20)
 queen.hp=4310
 queen.maxHp=650
 // Keep the reload check independent of the meal test below. Outpost
 // guards must survive even if they are standing beside a wounded queen.
 for(const a of list)if(a.sp===spId('vxSkitter'))a.role='vxPost-1'
 sys.liveRestore(game,sys.liveSnapshot(game))
 delete queen.vxSerial
 delete queen.vxCrowned
 queen.def=species[spId('vxMother')]
 tick(.1)
 assert.equal(queen.def.name,'Hive Broodmother')
 assert(queen.vxCrowned)
 assert.equal(queen.hp,4313)
 assert.equal(queen.maxHp,12000)
 // Move a soldier through the protective ring without moving the queen.
 // The real wildlife update uses "home" to walk and "chase" to bite.
 const savedPos=soldier.pos
 const approach=d=>{soldier.pos={x:queen.pos.x+d,z:queen.pos.z};tick(.1)}
 queen.hp=12000
 approach(25)
 assert.equal(queen.state,'alert')
 queen.hp=4310
 approach(25)
 assert.equal(queen.state,'home')
 assert(list.some(a=>a.sp===spId('vxGuard')&&a.state==='home'))
 approach(8)
 assert.equal(queen.state,'home')
 assert(queen.tx<queen.pos.x)
 assert.equal(sys.snapshot(game).hatch,4)
 assert(list.some(a=>a.sp===spId('vxGuard')&&a.target===soldier))
 // Stay below 25% after the approach tick restores 3 HP.
 queen.hp=2980
 queen.bite=0
 approach(2)
 assert.equal(queen.def.damage,32)
 assert.equal(queen.target,soldier)
 assert(sys.snapshot(game).hatch<=2)
 queen.bite=1
 approach(2)
 assert.equal(queen.state,'home')
 assert.equal(queen.target,null)
 // Use the real wildlife damage function. Only the particles are stubbed.
 for(const a of list)if(a.sp===spId('vxSkitter'))a.role='vxPost-1'
 const meals=list.filter(a=>a.sp===spId('vxSkitter')&&a.alive).slice(0,4)
 assert.equal(meals.length,4)
 for(const a of meals){a.role='enc';a.pos.x=queen.pos.x+6;a.pos.z=queen.pos.z}
 queen.hp=900
 meals[0].hp=5
 tick(.1)
 assert.equal(meals[0].hp,5.01)
 assert.equal(queen.hp,903)
 for(const a of meals)a.pos.x=queen.pos.x+2
 const los=game.nav.los
 game.nav.los=()=>false
 tick(.1)
 assert(Math.abs(queen.hp-906)<1e-6)
 game.nav.los=los
 tick(.1)
 assert(Math.abs(queen.hp-989)<1e-6)
 assert.equal(meals.filter(a=>a.dead).length,1)
 queen.hp=600
 sys.liveRestore(game,JSON.parse(JSON.stringify(sys.liveSnapshot(game))))
 tick(2.5)
 assert.equal(queen.hp,675)
 tick(.5)
 assert.equal(queen.hp,770)
 // Digestion must never pause passive healing. Over a full cooldown the
 // queen recovers 90 HP naturally, then gets another 80 from her prey.
 const beforeFeeding=queen.hp
 tick(3)
 assert.equal(queen.hp,beforeFeeding+queen.maxHp*.0025*3+80)
 assert.equal(meals.filter(a=>a.dead).length,3)
 sys.liveRestore(game,JSON.parse(JSON.stringify(sys.liveSnapshot(game))))
 queen.hp=12000
 tick(3)
 assert.equal(meals.filter(a=>a.dead).length,3)
 queen.hp=11980
 // Leave only one meal in reach. The guard appears earlier in the
 // wildlife list, but the queen must get first pick.
 const rival=list.find(a=>a.sp===spId('vxGuard')&&a.alive)
 rival.hp=10
 rival.pos.x=queen.pos.x
 rival.pos.z=queen.pos.z
 list.unshift(...list.splice(list.indexOf(rival),1))
 tick(.1)
 assert.equal(queen.hp,12000)
 assert.equal(rival.hp,10.18)
 assert.equal(meals.filter(a=>a.dead).length,4)
 soldier.pos=savedPos
 const greenhouse={game:{campaign:c,planet:game.planet,site:{mode:'fob'}},foodSources:()=>[{v:5}]}
 sys.siteLoaded({...greenhouse.game,fob:greenhouse},null)
 assert.equal(greenhouse.foodSources()[0].v,1.25)
 death(queen,soldier,game)
 assert.equal(greenhouse.foodSources()[0].v,5)
}
assert.equal(c.systems[2].planets[0].ward.faction,'colonial')
console.log('Mandatory boss placement, Hive Broodmother crest, reload and purge passed')
assert.equal(c.systems[2].planets[0].ward.control,.9)
assert.equal(c.systems[1].owner,'lost')
assert.equal(c.systems[1].planets[0].held,undefined)
advance(3000)
assert.equal(Object.keys(hives()).length,0)
assert(logs.some(l=>l.includes('last hive')))

// Run the installed game's diplomatic tick. Fail on the decision to sign,
// even if the mod would have restored the war a frame later.
Object.assign(ctx,{Uf:()=>({minWar:480,peaceK:1,maxWars:2}),IKn:()=>({}),
 $p:(c,k)=>c.war.armies.filter(a=>a.key===k),mO:()=>assert.fail('truce attempted'),
 TH:()=>null,nAo:(x,lo,hi)=>Math.max(lo,Math.min(hi,x)),EKn:{},YN:()=>1,Pu:()=>0,jn:()=>false})
vm.runInNewContext([fn('DAo'),fn('lxa')].join('\n'),ctx)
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
   ctx.DAo(prior,30)
   assert.equal(relation.st,owner===key?'war':'hostile')
   for(const kind of ['ceasefire','peace'])assert.equal(ctx.lxa(prior,nox,key,kind),false)
 }
}
prior.systems[1].owner=key
prior.war.armies.push({key:nox,str:10})
ctx.xe=(event,...args)=>{if(event==='systemFlipped')flip(...args)}
ctx.Id=(c,k)=>c.war.members.filter(v=>v!==k&&c.war.rel[ctx.Fa(k,v)].st==='war')
ctx.oH(prior,prior.systems[0],nox,key,{worlds:false})
assert.equal(relation.st,'hostile')
layer.campaignUpdate(prior,1)
assert.equal(relation.st,'war')
ctx.xe=()=>{}
ctx.Id=()=>[]
console.log('Noxian truce, ceasefire, reload and loss of territory checks passed')
console.log('Campaign registration, lanes, reload, protection, conquest, purge and extinction passed')

// Optional read-only test using a campaign slot. Deserialize in memory only.
if(process.argv[3]){
 const {gunzipSync}=await import('node:zlib')
 const body=JSON.parse(fs.readFileSync(process.argv[3])).body
 c=JSON.parse(body.startsWith('gz:')?gunzipSync(Buffer.from(body.slice(3),'base64')):body).data.campaign
 sys.campaignInit(c)
 const start=performance.now()
 advance(32*60*60)
 console.log('32 campaign hours in',Math.round(performance.now()-start),'ms (campaign logic only)')
 const worlds=c.systems.flatMap(s=>s.planets)
 const infected=worlds.filter(p=>hives()[p.id])
 const occupied=c.systems.filter(s=>s.owner===key)
 console.log('Simulated',worlds.length,'planets;',infected.length,'infected;',occupied.length,'systems claimed')
 assert(infected.length>1)
 assert(!infected.some(p=>p.start))
 assert(!occupied.some(s=>s.anchor))
 const clone=JSON.parse(JSON.stringify(c))
 layer.campaignLoaded(clone)
 assert.deepEqual(Object.keys(clone.factions[key].brood.worlds),Object.keys(hives()))
 const t=performance.now()
 for(let i=0;i<3600;i++){clone.time+=1;layer.campaignUpdate(clone,1)}
 console.log('3600 one-second updates with many active worlds in',Math.round(performance.now()-t),'ms')
 clone.time+=63*3600
 layer.campaignUpdate(clone,63*3600)
 console.log('96 hours without interceptions',Object.keys(clone.factions[key].brood.worlds).length,'infected of',worlds.length)
 assert(!clone.systems.some(s=>s.planets.some(p=>p.start&&clone.factions[key].brood.worlds[p.id])))
 // Run the installed missing-mod cleanup on a disposable campaign only.
 // Restored system ownership does not imply that added sites vanished.
 const cleanup=vm.runInNewContext('const '+s.slice(s.indexOf('$ls={WEAPONS:'),s.indexOf('function Ols(e,t,n,s={})'))+
   fn('Ols')+';Ols')
 const stripped=JSON.parse(JSON.stringify(c))
 const removed=cleanup(stripped,null,['local.deeprefit'])
 assert(!stripped.factions[key])
 assert(!stripped.systems.some(x=>x.owner===key))
 console.log('Missing-mod cleanup',removed.removed,'records removed, remaining numbered sites',
   stripped.systems.flatMap(x=>x.planets).flatMap(p=>p.sites).filter(x=>x[postKey]).length)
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
 els:[],querySelectorAll(){return this.els},
 style:{},offsetWidth:400,offsetHeight:200,getBoundingClientRect(){return {left:510,top:80}},setPointerCapture(id){this.captured=id},addEventListener(){},replaceChildren(...els){this.els=els},append(el){this.els.push(el)},remove(){panel=null}
}}}
const hud=campaignLayer(api,{UW:{corvette:{}},jP:ce,Oa:ctx.Dd,a0Q:campaignWar},T,()=>mockSpace)
hud.campaignLoaded(c)
assert.equal(hud.canEncounter(c,'local.voraxis:hive',{kind:'raid'}),false)
assert.notEqual(hud.canEncounter(c,'raiders',{kind:'raid'}),false)
assert.notEqual(hud.canEncounter(c),false)
assert.notEqual(hud.canEncounter(c,'local.voraxis:hive',{kind:'war'}),false)
const toggle=()=>keydown({ctrlKey:true,shiftKey:true,code:'KeyH',preventDefault(){},stopPropagation(){}})
toggle()
assert(panel.els[1].textContent.includes('VORAXIS'))
const guide=panel.els[3]
assert(guide.els.some(el=>el.textContent.includes('Skyreaver')))
const settings=c.factions[key].brood
const before=settings.arkWait
guide.els[1].els[0].onclick()
guide.els[2].els[2].onclick()
assert.equal(settings.arkWait,before)
const saved=JSON.parse(JSON.stringify(c))
layer.campaignLoaded(saved)
assert.equal(saved.factions[key].brood.packScale,.75)
assert.equal(saved.factions[key].brood.durationScale,1.25)
assert.equal(rollRelief(3,()=>0,0,.75).size,38)
assert.equal(rollRelief(3,()=>0,0,1.25).size,63)
guide.els[1].els[1].onclick()
guide.els[2].els[1].onclick()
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
globalThis.__testWar=campaignWar
for(const token of ['Wl as hM','Aa as hN','Ds as pV','JA as iq','$b as e1','fn as VK','Qn as oM','Yl as pw','lB as OD','kYo as RW'])assert(s.includes(token+','),token)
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
     'export class hM{update(){}};export const hN={raider:{setup(){}}},eT={unarmed:{}},e1=()=>true,pV=()=>0,iq=()=>null,VK={corvette:{}},a0Q=globalThis.__testWar,OJ=()=>{},jR={lost:{}},zs={wildDog:{temper:"hostile"}}':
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
 layer.campaignUpdate(sample,600)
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
 assert.equal(first.hp,5.01)
 assert(Math.abs(bars[1].scale.x-full*.501)<1e-6)
 first.alive=false
 first.update(.1,g)
 assert.equal(first.hp,5.01)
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
 const oldPath=g.nav.findPath
 let retreatX
 g.nav.findPath=(x,z,goal)=>{retreatX=goal;return []}
 victim.pos.x=26
 mom.update(1,g)
 assert(retreatX<mom.pos.x)
 assert(!mom.target)
 victim.pos.x=21
 g.nav.findPath=oldPath
 let damage=0
 victim.damage=(n,source,game,opts)=>{damage+=n;hitAP=opts?.ap}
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
 assert.equal(hitAP,10)
 assert.equal(marksman.w.ap,10)
 const heavy=add(22,'heavy')
 heavy.update(.1,g)
 assert.equal(heavy.w.ap,14)
 assert.equal(hitAP,14)
 console.log('Army quills respect weather, squad fog and base rifle range')
 // Run each converted unit through the real update hook. Keep two prey
 // in range to distinguish a cooldown from a shortage of food.
 for(const [role,threshold,hp,delay] of [
   ['raider',.4,15,5],['marksman',.4,15,5],['officer',.5,45,5],
   ['heavy',.6,100,5],['corpsman',.75,60,3],['runner',0,0,5]
 ]){
   g.units=[]
   const spawn=role=>g.spawnEnemy(10,10,{...ai,vxPack:true},role)
   const eater=spawn(role),prey=[spawn('runner'),spawn('runner')]
   for(const p of prey)p.damage=function(){this.alive=false}
   const update=dt=>{eater.update(dt,g);return prey.filter(p=>!p.alive).length}
   eater.hp=Math.max(1,eater.maxHp*threshold)
   assert.equal(update(.1),0)
   eater.hp=1
   assert.equal(update(1),hp?1:0)
   assert(Math.abs(eater.hp-(1+.01*eater.maxHp+hp))<1e-6)
   eater.hp=1
   assert.equal(update(delay-.25),hp?1:0)
   assert.equal(update(.25),hp?2:0)
 }
 console.log('Army feeding amounts, thresholds, cooldowns and Skitterling exclusion passed')
 // A company made entirely of one role still gets one of each missing
 // caste. A later reinforcement cannot replace a dead Behemoth.
 for(const role of ['runner','raider','heavy','marksman','officer','corpsman']){
   g.site={mode:'mission'}
   g.units=[]
   g.squad=[]
   add(0,role)
   tickArmy();tickArmy()
   assert.deepEqual(new Set(g.units.map(u=>u.role)),new Set(['runner','raider','heavy','marksman','officer','corpsman']))
   assert.equal(g.units.length,role==='runner'?9:role==='raider'?7:6)
   g.units.find(u=>u.role==='heavy').alive=false
   add(20,'runner')
   tickArmy()
   assert.equal(g.units.filter(u=>u.role==='heavy').length,1)
 }
 g.site={mode:'mission'}
 g.units=[]
 g.nav.nearestFree=()=>null
 add(0,'officer')
 tickArmy()
 assert.equal(g.units.length,1)
 assert.equal(g._arrPut,false)
 console.log('All six castes in fresh outposts, full assaults and opening army groups passed')
}
