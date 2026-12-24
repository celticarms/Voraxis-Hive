import fs from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {install,hiveRandom,rollRelief,mobScale,mobPower,loadCreatureModels} from './local.voraxis/main.js'
// install() normally runs after async setup. Read the actual art here too
// so the full swarm tests exercise the recipes shipped in the package.
assert.equal(await loadCreatureModels({
  url:new URL('./local.voraxis/',import.meta.url).href,log(){},warn:assert.fail
},async url=>({ok:true,json:()=>JSON.parse(fs.readFileSync(new URL(url),'utf8'))})),10)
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
// Read the species table the wildlife module actually imports. Following
// the reference catches a stale short name even if the old name now exists
// as a different export. Build 27560714 reads zI as B. The earlier zs build used K.
const fauna=source('fauna-life')
const wildlife=s.match(/([\w$]+)=\{wildDog:/)?.[1]
const wildlifeKey=fauna.match(/[{,](AU) as et[,}]/)?.[1]??fauna.match(/[{,](zI) as B[,}]/)?.[1]??fauna.match(/[{,](zs) as K[,}]/)?.[1]
assert(wildlife&&wildlifeKey,'Recheck wildlife imports for this build')
assert(s.includes(wildlife+' as '+wildlifeKey+',')&&s.includes('window.__sys[e.name]=e'))
// Build 27638004 moves the wildlife definitions to AU and uses different
// names for the same helpers. Both recent builds need sandbox aliases.
// Keep the earlier export names so the archived game can still be tested.
const paths=wildlifeKey==='AU'
const nuclear=wildlifeKey==='zI'
const needsAliases=paths||nuclear
const T=await import('data:text/javascript;base64,'+Buffer.from(source('three-')).toString('base64'))
const webgl={renderer:{isWebGLRenderer:true,capabilities:{isWebGL2:true}}}
const species={wildDog:vm.runInNewContext('('+s.split(wildlife+'={wildDog:')[1].split(',wildBoar:')[0]+')')}
// The Hive's private wave recipes use short names. At the boundary with
// Dropnauts each species and its rig must share the same mod-qualified ID.
const spId=id=>'local.voraxis:'+id
const postKey='mod:local.voraxis:post'
const hiveSpecies=['vxSkitter','vxClaw','vxSpine','vxGuard','vxSiege','vxMother','vxCore','vxSporePod','vxSkyreaver','vxLance']
// FaunaWorld is a named export. The private bite handler has no export,
// so find the function that the installed chase branch calls with its
// target, time step and running speed. Leave the actual attack intact.
const code=fauna.slice(0,fauna.lastIndexOf('export{')).replace(/^(?:import[^;]+;\s*)+/,'')
const worldName=fauna.match(/([\w$]+) as FaunaWorld\b/)?.[1]
const attackName=code.match(/case"chase":return ([\w$]+)\([\w$]+,[\w$]+,[\w$]+\.target,[\w$]+,[\w$]+\[2\]\)/)?.[1]
assert(worldName&&attackName,'Recheck FaunaWorld and its chase handler for this build')
const {World,attack}=vm.runInNewContext(code+';({World:'+worldName+',attack:'+attackName+'})',paths?{
  et:species,vt:()=>()=>.5,_t:String,Rt:T.V,$:{on:false},kt:()=>true,Mt:()=>false,O:{rev:0},
  M:{cap:30},ct:()=>1,wt:{on:false},F:0,Tt:()=>0,ht:()=>1,qt:()=>{},Ht:()=>{},y:Math.hypot,Dt:()=>false
}:{
  [nuclear?'B':'K']:species,st:()=>()=>.5,nt:String,et:T.V,ot:()=>true,at:()=>false,w:{cap:30},[nuclear?'G':'Q']:()=>1,
  lt:{on:false},[nuclear?'A':'R']:0,it:()=>0,rt:()=>1,ut:()=>{},dt:()=>{}
})
// Compare independent wave rolls from the same campaign and site.
// A restored campaign and a second player must get the same encounter
// without drawing from the game's galaxy generation stream.
{
 const sample={campaign:{seed:378382474},site:{id:'landing'}}
 const replay=(g,i)=>rollRelief(3,hiveRandom(g,{serial:5},'relief',i),68,1,4)
 const before=structuredClone(sample)
 const wave=replay(sample,2)
 assert.deepEqual(replay(structuredClone(sample),2),wave)
 assert.deepEqual(sample,before)
 assert.notEqual(replay(sample,3).angle,wave.angle)
 assert.notEqual(replay({...sample,site:{id:'other'}},2).angle,wave.angle)
 console.log('Repeatable swarm rolls across reloads and distinct site streams passed')
}
const ranks=[['recruit',1,1],['veteran',2,1.1],['ironclad',4,1.2]]
for(const [preset,copies,power] of ranks){
 const campaign={difficulty:{preset,wave:1.3}}
 assert.equal(mobScale(campaign),copies)
 assert.equal(mobPower(campaign),power)
 for(const roll of [.1,.45,.7,.89,.99]){
   const base=rollRelief(3,()=>roll,68,1.25)
   const scaled=rollRelief(3,()=>roll,68,1.25,copies)
   assert.equal(scaled.size,base.size*copies)
   for(const [sp,n] of Object.entries(base.pack))assert.equal(scaled.pack[sp],n*copies)
 }
}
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

// A shared draw call still needs a separate transform for every shell,
// leg and spine. Give each Skitterling a different square so a duplicate
// model cannot hide a missing one behind the right total instance count.
// Blender's horns include both four-sided and five-sided cones in the
// same colour. Their vertex layouts differ, so the comparison needs the
// shape parameters as well as the material and geometry type.
function matchesBatch(o,mesh){
 return o.geometry.type===mesh.geometry.type &&
   JSON.stringify(o.geometry.parameters)===JSON.stringify(mesh.geometry.parameters) &&
   o.material.color.equals(mesh.material.color) && o.material.emissive.equals(mesh.material.emissive)
}
function checkSwarmRendering(rig,sample){
 const batchCount=15,partCount=54
 const swarm=[],pending=new Set()
 function add(n){
   while(swarm.length<n){
     const i=swarm.length,slot=rig.alloc()
     const animal={...sample,pos:{x:i%32*10,z:Math.floor(i/32)*10},yaw:0,y:0,
       alive:true,dead:false,death:0,atk:0,phase:0,stride:0,head:0,flinch:0,fall:1}
     swarm.push({slot,animal})
   }
   for(const {slot,animal} of swarm)rig.put(slot,animal,true)
 }
 function flush(visible){
   rig.flush()
   assert.equal(rig.batches.length,batchCount)
   const squares=new Map(),matrix=new T.n()
   for(const {mesh} of rig.batches){
     assert(mesh.isInstancedMesh&&mesh.parent)
     if(!pending.has(mesh)){
       pending.add(mesh)
       mesh.addEventListener('dispose',()=>pending.delete(mesh))
     }
     assert(mesh.count<=mesh.instanceMatrix.count)
     if(visible.length){
       assert(mesh.visible&&mesh.count>0)
       assert.deepEqual(mesh.instanceMatrix.updateRanges,[{start:0,count:mesh.count*16}])
     }
     for(let i=0;i<mesh.count;i++){
       mesh.getMatrixAt(i,matrix)
       const e=matrix.elements
       assert(e.every(Number.isFinite))
       const key=Math.round(e[12]/10)+','+Math.round(e[14]/10)
       squares.set(key,(squares.get(key)||0)+1)
     }
   }
   assert.equal(squares.size,visible.length)
   for(const {animal:{pos}} of visible)assert.equal(squares.get(pos.x/10+','+pos.z/10),partCount)
   // When buffers grow the old meshes must stop drawing and release
   // their GPU allocations. Only the current batches may remain in use.
   assert.equal(pending.size,batchCount)
   let meshes=0
   scene.traverse(o=>{if(o.isMesh)meshes++})
   assert.equal(meshes,batchCount)
 }
 add(2)
 flush(swarm)
 add(760)
 flush(swarm)
 assert.equal(rig.slots.size,760)
 const [first,second]=swarm
 first.animal.pos={x:-30,z:40}
 first.animal.phase=.25
 first.animal.stride=1
 first.animal.yaw=1.2
 first.animal.atk=.4
 for(const [i,{slot,animal}] of swarm.entries())rig.put(slot,animal,i%2===0)
 flush(swarm.filter((_,i)=>i%2===0))
 assert(!second.slot.root.visible)
 // Compare the moving first animal against the ordinary rig used by
 // the fallback renderer. Check every rotation and scale as well as
 // translation. A frozen leg would pass the position test above.
 const Regular=wild.rigs.get(spId('vxMother')).constructor
 const reference=new Regular(new T.J(),T,'vxSkitter'),pose=reference.alloc()
 reference.put(pose,first.animal,true)
 pose.root.updateMatrixWorld(true)
 const pieces=[]
 pose.root.traverse(o=>{if(o.isMesh)pieces.push(o)})
 for(const {mesh,parts} of rig.batches){
   const expected=pieces.filter(o=>matchesBatch(o,mesh))
   assert.equal(expected.length,parts.length)
   expected.forEach((part,i)=>{
     const actual=new T.n()
     mesh.getMatrixAt(i,actual)
     assert(actual.elements.every((v,j)=>Math.abs(v-part.matrixWorld.elements[j])<1e-5))
   })
 }
 reference.dispose()
 // Dropnauts can show a body on explored terrain while hiding a live
 // creature beside it. The body remains until release, without its bar.
 for(const {slot,animal} of swarm)rig.put(slot,animal,false)
 flush([])
 Object.assign(first.animal,{dead:true,alive:false,death:1,hp:0})
 rig.put(first.slot,first.animal,true)
 rig.put(second.slot,second.animal,true)
 flush([first,second])
 assert(first.slot.animal.dead&&second.slot.animal.alive)
 assert(!first.slot.root.parent&&!second.slot.root.parent)
 for(const entry of swarm)if(entry!==second)rig.release(entry.slot)
 assert.equal(rig.slots.size,1)
 rig.put(second.slot,second.animal,true)
 flush([second])
 return pending
}
for(const [id,rig] of wild.rigs){
 const a=find(id),slot=rig.alloc()
 assert(!a.neutral)
 rig.put(slot,a,false)
 assert(!slot.root.visible)
 a.atk=.3
 a.target=soldier
 rig.put(slot,a,true)
 const peer=rig.alloc()
 const sample={...a,alive:true,hp:a.def.hp}
 rig.put(peer,sample,true)
 rig.put(slot,{...sample,hp:sample.hp/2},true)
 // The HUD owns health strips, including wounded animals. A swarm root
 // is a transform only and no longer needs two children in the scene.
 for(const s of [slot,peer])s.root.traverse(node=>assert(!node.isSprite))
 rig.put(slot,sample,false)
 assert(!slot.root.visible)
 rig.put(slot,{...sample,alive:false},true)
 assert(slot.root.visible)
 rig.flush()
 scene.updateMatrixWorld()
 let meshes=0
 scene.traverse(o=>{assert(o.matrixWorld.elements.every(Number.isFinite));if(o.isMesh)meshes++})
 assert(meshes>0,id)
 console.log(a.name,a.hp,meshes)
 let pending
 if(id===spId('vxSkitter')){
   rig.release(slot)
   rig.release(peer)
   pending=checkSwarmRendering(rig,sample)
 }
 rig.dispose()
 if(pending){
   assert.equal(pending.size,0)
   assert.equal(rig.slots.size,0)
   console.log('760 full-detail Skitterling models, movement, fog, bodies and cleanup passed')
 }
 assert.equal(scene.children.length,0)
}
// Dropnauts clears the registry after disposing a site's models. The
// next deployment should build fresh rigs instead of reusing old ones.
wild.rigs.clear()

// Draw the same mixed pack twice. The second installation stands in for
// a game update where the private InstancedMesh export has moved. The
// ordinary models then give us a reference for every joint, including
// the projectile that only appears during a Spinecaster's attack.
{
 const castes=['vxSkitter','vxClaw','vxSpine','vxGuard','vxSiege'].map(spId)
 const pack=castes.flatMap((sp,i)=>[0,1,2].map(j=>({
   ...find(sp),pos:{x:j*12,z:i*8},yaw:.3*j,y:1,phase:.2*j,stride:1,
   head:0,flinch:0,death:0,fall:1,dead:false,alive:true,hp:species[sp].hp,
   atk:j*.2,target:soldier
 })))
 function renderer(three){
   const g={...game,scene:new T.J()},rigs=new Map()
   const W={game:g,list:pack.map(a=>({...a}))}
   let system
   install({registerSystem(o){system=o},log(){}},{wildDog:species.wildDog},three,()=>({W,rigs}))
   function clear(){
     for(const rig of rigs.values())rig.dispose()
     rigs.clear()
     assert.equal(g.scene.children.length,0)
   }
   function load(){
     const save=JSON.parse(JSON.stringify(system.liveSnapshot(g)))
     clear()
     system.liveRestore(g,save)
     system.update(g,0)
     for(const a of W.list){
       assert.equal(a.slot,null,'A reload must clear stale slots')
       a.slot=rigs.get(a.sp).alloc()
     }
   }
   load()
   return {rigs,load,clear,draw(){
     W.list.forEach(({sp,slot},i)=>rigs.get(sp).put(slot,pack[i],!pack[i].hidden))
     for(const sp of castes)rigs.get(sp).flush()
     g.scene.updateMatrixWorld(true)
   }}
 }
 const fast=renderer(T),regular=renderer({...T,a5:undefined})
 function compare(darts){
   fast.draw()
   regular.draw()
   for(const sp of castes){
     const rig=fast.rigs.get(sp),reference=regular.rigs.get(sp)
     assert(rig.batches?.length&&!reference.batches,sp)
     assert.equal(rig.slots.size,3)
     const pieces=[]
     for(const {root} of reference.slots)root.traverseVisible(o=>{if(o.isMesh)pieces.push(o)})
     let count=0
     for(const {mesh} of rig.batches){
       const expected=pieces.filter(o=>matchesBatch(o,mesh))
       assert.equal(mesh.count,expected.length,sp)
       assert.equal(mesh.visible,mesh.count>0,sp)
       count+=mesh.count
       expected.forEach((part,i)=>{
         const actual=new T.n()
         mesh.getMatrixAt(i,actual)
         assert(actual.elements.every((v,j)=>Math.abs(v-part.matrixWorld.elements[j])<1e-5),sp)
       })
     }
     assert.equal(count,pieces.length,sp)
     if(sp===spId('vxSpine')){
       const quills=rig.batches.find(b=>b.parts.some(p=>p.dart))
       assert.equal(quills.mesh.count,darts)
     }
   }
 }
 compare(2)
 // Hide a shooter and kill the other one. A body still occupies a
 // drawing slot but neither quill should survive the next flush.
 for(const [i,a] of pack.entries()){
   if(i%3===1)a.hidden=true
   if(i%3===2)Object.assign(a,{alive:false,dead:true,death:1,hp:0})
 }
 compare(0)
 fast.load()
 regular.load()
 for(const a of pack)a.hidden=false
 compare(1)
 fast.clear()
 regular.clear()
 console.log('Mixed ground castes, quill flight, fog, death, reload and fallback rendering passed')
}
console.log('Passed wave, restore, aura, shooting, vehicle, charge, brood and model checks')

import {campaignLayer,warnHive,overrunBases} from './local.voraxis/main.js'
const tokens=paths
 ? ['nAr as a30','Od as Ql','fe as kh','flipWorld:fI','joinWar:Ytt','flipSystem:FW','worldHolder:Ktt','wardHeld:ji','qgo as hd']
 : nuclear
 ? ['Zbr as a19','fd as O$','le as jZ','flipWorld:w9','joinWar:VZe','flipSystem:NH','worldHolder:qZe','wardHeld:Ci','aro as g_']
 : ['Ghr as a0Q','Dd as OJ','ce as jR','flipWorld:vB','joinWar:gYe','flipSystem:oH','worldHolder:pYe','wardHeld:Il','jeo as gU']
for(const token of tokens)assert(s.includes(token),token)
assert(source('live-tables').includes(paths?'kh as Ae':nuclear?'jZ as Ee':'jR as Ee'))
assert(source('live-tables').includes(paths?'("FACTIONS",{obj:Ae':'("FACTIONS",{obj:Ee'))
assert(source('wildlife-system').includes(paths?'Ct("faunaKilled",s,i||null,t)':'Dt("faunaKilled",n,r||null,t)'))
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
// Minified names change when Dropnauts is rebuilt. Only translate the
// names on the test sandbox. This keeps each extracted game function
// intact, including the calls between functions. Forward assignments
// as well as reads so the later diplomacy tests can swap event handlers.
function bindings(scope,names){
 if(!needsAliases)return scope
 const result={}
 for(const [old,current] of Object.entries(names)){
   Object.defineProperty(result,current,{configurable:true,
     get(){return scope[old]},set(value){scope[old]=value}})
 }
 return result
}
const diplomacy=bindings(ctx,paths?{
 ce:'fe',Lre:'yde',bp:'ch',Fa:'Qa',Il:'ji',pYe:'Ktt',Ed:'uu',Sae:'sce',U$o:'iqo',
 Dl:'ul',Og:'yy',qc:'gc',h:'h',xe:'xe',_Ao:'Gqo',Id:'Ad',fl:'oi',
 Uf:'hh',IKn:'Eis',$p:'n0',mO:'$z',TH:'ij',nAo:'zqo',EKn:'$is',YN:'_H',Pu:'mf',jn:'In'
}:{
 ce:'le',Lre:'Lie',bp:'Mh',Fa:'Ga',Il:'Ci',pYe:'qZe',Ed:'Wd',Sae:'vre',U$o:'SLo',
 Dl:'al',Og:'Hg',qc:'oc',h:'p',xe:'ve',_Ao:'dCo',Id:'Kd',fl:'vi',
 Uf:'qf',IKn:'xXn',$p:'Lh',mO:'jO',TH:'rB',nAo:'qLo',EKn:'wXn',YN:'SP',Pu:'Yu',jn:'Nn'
})
const warFns=paths?['sk','Ztt','qtt','Ytt','Od','fI','FW']:
 nuclear?['hv','YZe','GZe','VZe','fd','w9','NH']:['sv','hYe','yYe','gYe','Dd','vB','oH']
vm.runInNewContext(warFns.map(fn).join('\n'),diplomacy)
if(paths)Object.assign(ctx,{sv:diplomacy.sk,gYe:diplomacy.Ytt,Dd:diplomacy.Od,vB:diplomacy.fI,oH:diplomacy.FW})
else if(nuclear)Object.assign(ctx,{sv:diplomacy.hv,gYe:diplomacy.VZe,Dd:diplomacy.fd,vB:diplomacy.w9,oH:diplomacy.NH})
const cls='local.voraxis:sporeArk'
const mockSpace={start(c,faction,opts){
 assert.deepEqual(opts.fleet,[[cls,1]])
 assert.equal(opts.landers,0)
 return c.encounter={id:42,faction,foes:[{cls,alive:true}]}
}}
let death,flip,ended
const api={on(event,f){
   if(event==='encounterEnded')ended=f
   else if(event==='systemFlipped')flip=f
   else if(event==='faunaKilled')death=f
   else assert(['footholdPlanted','footholdGrew','stagingFounded'].includes(event),event)
 },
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
 // A capital can outlive the invasion that placed it. The map holds a
 // site, the army holds a camp record, and the faction can already be
 // marked gone. Retiring only the live faction leaves a hostile base on
 // the map forever. Give the Hive all three cases on one planet.
 const p=planet('front',{sites:[]})
 const outbreak={stage:2}
 const trial={time:900,systems:[system(p)],war:{members:['frontier','colonial',key]},
   factions:{[key]:{brood:{worlds:{[p.id]:outbreak}}}},subfactions:{},
   encampments:{list:[]},ship:{credits:123,supply:40}}
 function capital(id,parent){
   const subKey='sf:'+p.id+':'+id,capId='cap-'+id
   const sub={key:subKey,home:p.id,capital:capId,holdings:[{planet:p.id}],planets:[p.id]}
   if(parent)Object.assign(sub,{parent,foothold:'invasion'})
   const camp={id:capId,planet:p.id,kind:'capital',sub:subKey,capital:subKey}
   const site={id:capId,mode:'fob',type:'encampment',status:'unknown',encamp:{id:capId,kind:'capital'}}
   trial.subfactions[subKey]=sub
   trial.encampments.list.push(camp)
   p.sites.push(site)
   return {sub,camp,site}
 }
 const stale=capital(0,'frontier'),live=capital(1,'colonial'),minor=capital(2)
 stale.sub.gone={t:300,why:'withdrawn'}
 stale.sub.holdings=[]
 minor.sub.owner='frontier'
 const barracks={id:'army',type:'army',mode:'fob',status:'unknown',census:{owner:'frontier'}}
 // A player can occupy a former army site without changing its type.
 // Protect each indication separately, including a saved construction
 // site whose current status no longer says that the player is here.
 const holdings=[
   {...barracks,id:'home',mode:'outpost',status:'outpost',outpost:{}},
   {...barracks,id:'owned',census:{owner:'player'}},
   {...barracks,id:'occupied',status:'active'},
   {...barracks,id:'built',state:{structures:[{kind:'wall'}]}}
 ].map(site=>structuredClone(site))
 p.sites.push(barracks,...holdings)
 const protectedSites=structuredClone({minor,holdings})
 const retired=[]
 const core={Oa(){},retireCamp(site,options={}){
   retired.push(site.id)
   site.exCamp={from:site.type,kind:site.encamp.kind,how:options.how,at:options.at}
   delete site.encamp
   site.type='wilderness'
   return site.exCamp
 }}
 // Nests are still contested. Only a mature infestation drives away
 // outside powers, and the player should receive no credit for that.
 const before=structuredClone(trial)
 overrunBases(trial,p,core)
 assert.deepEqual(trial,before)
 outbreak.stage=3
 overrunBases(trial,p,core)
 for(const {camp,site} of [stale,live]){
   assert.equal(camp.gone,'driven')
   assert.equal(camp.cleared,trial.time)
   assert.equal(camp.won,undefined)
   assert.equal(site.exCamp.kind,'capital')
   assert(!site.encamp)
 }
 assert.deepEqual(stale.sub.gone,{t:300,why:'withdrawn'})
 assert(live.sub.gone)
 assert.deepEqual(live.sub.holdings,[])
 assert.deepEqual(barracks.baseDown,{by:key,at:trial.time})
 assert.equal(barracks.census.stance,'razed')
 assert.deepEqual({minor,holdings},protectedSites)
 assert.deepEqual(trial.ship,before.ship)
 // A second maintenance pass must leave the original dates intact.
 trial.time+=150
 const after=structuredClone(trial)
 overrunBases(trial,p,core)
 assert.deepEqual(trial,after)
 assert.deepEqual(retired.sort(),[stale.site.id,live.site.id].sort())
 console.log('Hive World withdrawals, stale capitals, army bases and protected sites passed')
}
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
 const drone=bindings(sim,paths?{de:'me',ft:'yt',Beo:'jgo',Tt:'At',Ds:'Cs',$t:'Rt',ln:'un',
   i8t:'uLt',xe:'xe',wDn:'lJn',fi:'$i'}:{de:'de',ft:'gt',Beo:'sro',Tt:'$t',Ds:'Us',$t:'Ot',ln:'cn',
   i8t:'Szt',xe:'ve',wDn:'MBn',fi:'wi'})
 const [seq,unit,mesh,launch,intercept,impact]=paths?['Bgo','Wgo','jgo','qgo','ZT','yet']:nuclear
   ? ['tro','nro','sro','aro','C8','kYe']:['Feo','Heo','Beo','jeo','h8','$Ke']
 const spawn=vm.runInNewContext('let '+seq+'=1;'+s.slice(s.indexOf('class '+unit+'{'),s.indexOf('const '+mesh+'=new'))+
   fn(launch)+fn(intercept)+fn(impact)+';'+launch,drone)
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
 drone[intercept](game,craft,.5)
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
 // Rebuild the flyer with the GPU path. Flight calls sync directly,
 // so waiting for wildlife.flush() would leave the wings stationary.
 const wingId=spId('vxSkyreaver')
 wild.rigs.get(wingId).dispose()
 wild.rigs.delete(wingId)
 game.pr=webgl
 for(const [preset,copies,power] of ranks){
   game.campaign.difficulty={preset}
   worlds.aa={stage:3,serial:5,cleared:[],patrols:{[site.id]:{3:4}}}
   game.drones=[]
   list.length=0
   tick(.1)
   tick(.1)
   assert.equal(game.drones.length,4*copies)
   const drone=game.drones[0],root=drone.mesh.children[0]
   assert.equal(wild.rigs.get(wingId).slots.size,0)
   assert(root.isMesh&&root.customDepthMaterial&&root.customDistanceMaterial)
   assert.equal(root.rotation.y,Math.PI/2)
   const shader={...T.aD.ShaderLib.lambert,uniforms:{}}
   root.material.onBeforeCompile(shader)
   drone.t=1.5
   drone.sync()
   assert.deepEqual([...shader.uniforms.vxPulse.value],[1.5,0])
   assert.equal(worlds.aa.patrols[site.id][3],4)
   assert.equal(game.drones[0].maxHp,Math.round(85*power))
   assert.equal(game.drones[0].w.dmg,7*(preset==='ironclad'?1:power))
   assert.equal(list.length,2)
   delete worlds.aa
   tick(.1)
 }
 delete game.campaign.difficulty
 delete game.pr
 wild.rigs.get(wingId).dispose()
 wild.rigs.delete(wingId)
 // Keep the real drone controller from the AA checks above. A quiet
 // wildlife list alone would miss Skyreavers attacking the landing craft.
 // Exercise both sides of the lock on the same kind of numbered FOB.
 const squad=game.squad,alerts=[]
 game.alert=text=>alerts.push(text)
 Object.assign(site,{mode:'fob',status:'active',[postKey]:1})
 function land(saved){
   list.length=0
   game.drones=[]
   game.fob={structures:[{starter:true},{dress:true},{gov:true},{kind:'clearLZ'}]}
   sys.siteLoaded(game,saved?{ext:{[sys.name]:saved}}:null)
 }
 function quiet(){
   assert.equal(sys.snapshot(game).wave,0)
   assert.equal(list.length,0)
   assert.equal(game.drones.length,0)
   assert.equal(sys.airThreats(game,craft).length,0)
 }
 // The HUD can draw many times while the player has paused to plan
 // a wall. It must read the campaign deadline without spending time.
 function countdown(){
   const labels=[]
   globalThis.innerWidth=1000
   globalThis.innerHeight=700
   try{
     sys.hud({save(){},restore(){},fillRect(){},fillText(text){labels.push(text)}},game)
   }finally{
     delete globalThis.innerWidth
     delete globalThis.innerHeight
   }
   return labels
 }
 for(const unlocked of [false,true]){
   const cleared=unlocked?Array.from({length:12},(_,i)=>i+1):[]
   worlds.aa={stage:3,serial:6,cleared,losses:{}}
   alerts.length=0
   land()
   game.squad=[]
   tick(.1)
   quiet()
   assert.equal(worlds.aa.fobReadyAt?.[site.id],undefined)
   game.campaign.time+=30
   game.squad=squad
   tick(.1)
   const end=game.campaign.time+600
   assert.equal(worlds.aa.fobReadyAt[site.id],end)
   assert.match(countdown()[0],/FORTIFY.*10:00/)
   tick(0)
   assert.match(countdown()[0],/FORTIFY.*10:00/)
   quiet()
   // Save the planet and mission separately, just as Dropnauts does.
   // Time spent away still counts, and building during the grace period
   // must not make a returning squad look like an older, active battle.
   game.campaign.time+=120
   tick(.1)
   worlds.aa=JSON.parse(JSON.stringify(worlds.aa))
   sys.liveRestore(game,JSON.parse(JSON.stringify(sys.liveSnapshot(game))))
   game.fob.structures.push({kind:'generator',built:true})
   // A different post regrows while this squad is away. Relocking the
   // Broodmother resets tactical waves, but the FOB still has the same
   // deadline. Unlock again exactly at expiry to check the order of both
   // resets. The scouts must not get an extra five seconds of travel.
   if(unlocked){
     worlds.aa.cleared.pop()
     worlds.aa.gate=1
   }
   game.campaign.time=end-1
   tick(.1)
   quiet()
   assert.match(countdown()[0],/FORTIFY.*0:01/)
   assert.equal(worlds.aa.fobReadyAt[site.id],end)
   assert.equal(alerts.filter(text=>text.includes('10 minutes')).length,1)
   if(unlocked){
     worlds.aa.cleared.push(12)
     worlds.aa.gate=2
   }
   game.campaign.time=end
   tick(.1)
   assert.equal(worlds.aa.fobReadyAt[site.id],0)
   assert.deepEqual(countdown(),[])
   assert(game.drones.length>=3)
   assert(find(spId('vxSporePod'))&&find(spId('vxLance')))
   assert(sys.airThreats(game,craft).length>0)
   if(unlocked){
     // The first approach counts toward the ten minutes. A player who
     // cleared every post should see scouts immediately at expiry.
     assert.equal(sys.snapshot(game).wave,1)
     assert.equal(list.filter(a=>a.sp===spId('vxSkitter')).length,190)
   }else{
     tick(2.5)
     assert(find(spId('vxCore')))
     assert.equal(sys.snapshot(game).wave,0)
     assert(!list.some(a=>a.vxCrowned))
   }
   // Clear the tactical state without clearing the planet record. Even
   // an empty landing pad must not grant another ten minutes on return.
   land()
   game.campaign.time+=10
   tick(.1)
   assert.equal(worlds.aa.fobReadyAt[site.id],0)
   assert(game.drones.length>0)
 }
 // Planting a flag during construction should neither strand the colony
 // shuttle in an instant air attack nor buy another ten minutes.
 worlds.aa={stage:3,serial:7,cleared:[],losses:{}}
 land()
 tick(.1)
 const opening=game.campaign.time+600
 game.campaign.time+=180
 game.site.mode='outpost'
 game.site.colony={pop:20}
 tick(.1)
 quiet()
 assert.match(countdown()[0],/FORTIFY.*7:00/)
 game.campaign.time=opening
 tick(.1)
 assert.equal(worlds.aa.fobReadyAt[site.id],0)
 assert.equal(sys.snapshot(game).reliefCount,1)
 assert.equal(sys.snapshot(game).wave,0)
 assert(list.some(a=>a.role==='enc'))
 assert(game.drones.length>0)
 game.site.mode='fob'
 delete game.site.colony
 // An old save has no deadline yet. Either a previous attack or player
 // construction is enough evidence that the site is already in use.
 for(const battle of [false,true]){
   worlds.aa={stage:3,serial:7,cleared:[],losses:{}}
   land(battle?{serial:7,gate:0,elapsed:5,wave:1,fastTimers:true}:null)
   if(!battle)game.fob.structures.push({kind:'wall',built:false})
   tick(.1)
   assert.equal(worlds.aa.fobReadyAt[site.id],0)
   assert(game.drones.length>0)
 }
 delete game.alert
 delete game.fob
 delete worlds.aa
 tick(.1)
 console.log('Ten-minute FOB setup, save, expiry, gate, air defences and existing sites passed')
 list.length=0
 delete game.L.pad
 game.drones=[]
 console.log('Hive AA stages, flight, armour, cooldown, Kestrel, regrowth and purge passed')
}
// Compare the actual game methods with identical weather, difficulty and
// staffing. A five-food greenhouse and two soldiers eating half a unit
// each should add four supplies per minute before the Hive arrives.
{
 const methods=s.slice(s.indexOf('get foodRate(){return '),s.indexOf('updateFoodPile(t=!1)'))
 const ration=s.slice(s.indexOf('updateRations(t){'),s.indexOf('updateColony(t){'))
 const [baseType,crops,stockOf,stepSite,hold,foodChange]=paths?['sv','p0n','Ftt','nis','CGo','Q9t']:nuclear
   ? ['fK','fin','FZe','qZn','QEo','oOt']:['Oq','ion','lYe','aKn','c$o','hAt']
 const table=s.match(/=({camp:[^}]+,farmField:[^}]+})/)[1]
 const helpers={jL:()=>1,K$:()=>1,Yl:()=>1,Oge:()=>1,Qa:{},lr:r=>r.def.food,
   qwo:()=>false,hxn:()=>0,jbn:.5,K8:e=>e.hold??={t:0},nFn:()=>22,nOt:()=>0,Fb:()=>648}
 // A real FOB can cache food sources. This mock has plain structures so
 // ask the game to use its uncached branch and read all three structures.
 helpers.cache=()=>false
 const engine=bindings(helpers,paths?{jL:'iU',K$:'VO',Yl:'xc',Oge:'Qwe',Qa:'Ta',lr:'Sr',qwo:'Ezo',
   hxn:'x7n',jbn:'BSn',K8:'Sz',nFn:'_Zn',nOt:'fDt',Fb:'D2',cache:'lSe'}:{jL:'gC',K$:'xA',Yl:'cc',Oge:'Uye',Qa:'ja',lr:'hr',qwo:'Two',
   hxn:'N6n',jbn:'u5n',K8:'dT',nFn:'UFn',nOt:'kRt',Fb:'Zb'})
 const {Base,run}=vm.runInNewContext(`
  const ${crops}=${table}
  class ${baseType}{${methods} ${ration} get prodBonus(){return 2}}
  ${fn(stockOf)}
  ${fn(stepSite)}
  ${fn(hold).split('const m=d.some')[0]}}
  ;({Base:${baseType},run:${stepSite}})`,engine)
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
   vm.runInNewContext(fn(foodChange),engine)
   const [shipStock,freeSpace,addCargo,deliver]=paths?['ups','JTe','_Bt','p3e']:nuclear
     ? ['Hss','r4e','Bss','Rve']:['XJn','QJn','PMe','_5e']
   const land=vm.runInNewContext([fn(shipStock),fn(freeSpace),fn(addCargo),fn(deliver),
     `(g,t,n)=>{${shipStock}(g.campaign,"food",-n);return ${deliver}(g,t,{food:n})}`].join('\n'),
     bindings({$B:()=>['food'],nT:(m,k)=>m[k],bM:Math.floor,Fb:()=>648,
      NMe:t=>t.colony,_Pe:(m,k,n)=>m[k]=n,pw:m=>m.food>0},
      paths?{$B:'dG',nT:'UM',bM:'E6',Fb:'D2',NMe:'R0e',_Pe:'h3e',pw:'by'}:
      {$B:'iW',nT:'wT',bM:'AM',Fb:'Zb',NMe:'a4e',_Pe:'QFe',pw:'kw'}))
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
   const offsite=fn(paths?'KGo':nuclear?'uLo':'v$o').split('if(e.occupied||(u&&!u.liveN')[0]
   assert(offsite.endsWith(';'))
   let rates,failDuringProduction=false
   function production(){
     if(failDuringProduction)throw Error('deferred production failure')
     return {food:18*rates.foodRate,supply:6*rates.supplyRate,stockCap:500}
   }
   // Small frame steps queue the work, then run a separate loop after
   // skipSite has already been checked for the last site in the galaxy.
   // Keep both branches of the game's scheduler and its frame budget.
   const scheduler=paths?
     s.slice(s.indexOf('const mRe=new WeakMap;let DGo='),s.indexOf(',Jrs=new WeakMap,Qrs='))+
     ';'+s.slice(s.indexOf('const Vht=e=>ece.BASE'),s.indexOf('function BGo(')):nuclear?
     s.slice(s.indexOf('const _$e=new WeakMap;let nLo='),s.indexOf(',BZn=new WeakMap,WZn='))+
     ';'+s.slice(s.indexOf('const Olt=e=>bre.BASE'),s.indexOf('function iLo(')):
     s.slice(s.indexOf('const JTe=new WeakMap;let f$o='),s.indexOf(',tKn=new WeakMap,nKn='))+
     ';'+s.slice(s.indexOf('const Frt=e=>kae.BASE'),s.indexOf('function y$o('))
   const simulate=vm.runInNewContext([scheduler,fn(stepSite),fn(paths?'RPt':nuclear?'OLt':'aRt'),
     offsite+'t.stock=S}',paths?'FGo':nuclear?'aLo':'m$o'].join(';'),bindings({
     bo:()=>true,B7t:()=>false,rKn:(campaign,sys,p)=>({campaign,p}),ul:e=>e.colony,E8:()=>0,
     hY:()=>null,Sp:()=>1,Oge:()=>1,Hwo:()=>null,_$o:()=>({}),Ywo:production,
     jL:()=>1,j5:()=>({prod:1}),kP:()=>1,Yl:()=>1,K$:()=>1,jce:()=>({supply:1}),
     Do:()=>null,JO:()=>false,n1:()=>{},hxn:i=>i.herd.n,nFn:()=>0,hAt:engine[foodChange],Fb:helpers.Fb},
     paths?{bo:'Fs',B7t:'cPt',rKn:'sis',ul:'Pl',E8:'k4',hY:'Oeo',Sp:'Qp',Oge:'Qwe',Hwo:'iJ',_$o:'qGo',
      Ywo:'hZn',jL:'iU',j5:'j5',kP:'WH',Yl:'xc',K$:'VO',jce:'Yhe',Do:'Ds',JO:'nE',n1:'F1',hxn:'x7n',
      nFn:'_Zn',hAt:'Q9t',Fb:'D2'}:
     {bo:'ho',B7t:'dLt',rKn:'KZn',ul:'zl',E8:'b6',hY:'vwo',Sp:'Oh',Oge:'Uye',Hwo:'ZY',_$o:'dLo',
      Ywo:'Awo',jL:'gC',j5:'tv',kP:'KP',Yl:'cc',K$:'xA',jce:'Kde',Do:'Ys',JO:'T7',n1:'p1',hxn:'N6n',
      nFn:'UFn',hAt:'oOt',Fb:'Zb'}))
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
 const [rules,workers,owner,hp]=paths?['Qn','oi=t=>as','ht','I']:
   nuclear?['Wn','Nn=t=>ss','ct','z']:['Ln','On=t=>Qe','ct','E']
 const burial=vm.runInNewContext('const '+owner+'={};'+
   colonyCode.slice(colonyCode.indexOf('const '+rules+'={SPOILS:'),colonyCode.indexOf('const '+workers))+
   colonyCode.slice(colonyCode.indexOf(owner+'.colonyBurial='),colonyCode.indexOf(';const '+hp+'={HP:.7'))+
   ';'+owner+'.colonyBurial',bindings({Bn:noop,Hn:()=>null,it:()=>false,pt:()=>({}),gt:()=>true,O:noop,
     P:noop,St:noop,bo:noop,Zs:noop,Qs:()=>({y:0}),uo:noop,p:noop},
     paths?{Bn:'ii',Hn:'ei',it:'ft',pt:'yt',gt:'At',O:'B',P:'H',St:'Rt',bo:'go',Zs:'hn',Qs:'un',uo:'vo',p:'d'}:
     {Bn:'Fn',Hn:'Un',it:'it',pt:'pt',gt:'Mt',O:'O',P:'P',St:'St',bo:'bo',Zs:'rn',Qs:'nn',uo:'uo',p:'p'}))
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
function clearSite(i,n,copies=1,power=1){
 enter(i,n)
 tick(5)
 const stage=hives()[game.planet.id].stage
 const size=1+11*stage*copies
 assert.equal(list.length,size)
 assert.deepEqual(['vxCore','vxSkitter','vxClaw','vxGuard','vxSpine','vxSiege','vxMother'].map(spId).map(sp=>list.filter(x=>x.sp===sp).length),
   [1,...[7*stage-2,2*stage,stage,stage,1,1].map(n=>n*copies)])
 assert.equal(new Set(list.map(a=>a.role)).size,size)
 assert.equal(find(spId('vxSiege')).maxHp,Math.round([0,200,400,800][stage]*power))
 const sentry=find(spId('vxMother'))
 assert.equal(sentry.def.name,'Broodmother')
 assert(!sentry.vxCrowned)
 assert.equal(sentry.maxHp,Math.round([0,120,180,240][stage]*power))
 sentry.hp=37
 // The wildlife loader restores HP and the shared species definition.
 // Discard the mod's transient fields like a real reload would.
 delete sentry.vxPower
 sentry.maxHp=650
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
function visit(i,copies=1,power=1){
 game.planet=c.systems[i].planets[0]
 game.site=game.planet.sites[0]
 list.length=0
 sys.siteLoaded(game,null)
 if(!i){tick(400);return}
 const stage=hives()[game.planet.id].stage
 const times=[5,25,50,80,100,125,155,175,200].slice(0,stage*3)
 const alerts=[]
 game.alert=msg=>alerts.push(msg)
 // A blocked deployment must not use up a wave or announce an empty attack.
 // Restore from the snapshot so the clock tests below still start at zero.
 const entry=sys.liveSnapshot(game),land=game.nav.nearestFree
 game.nav.nearestFree=()=>null
 try{tick(5)}finally{game.nav.nearestFree=land}
 assert.equal(list.length,0)
 assert.equal(sys.snapshot(game).wave,0)
 assert.equal(alerts.length,0)
 sys.liveRestore(game,entry)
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
   if(index%3===0){
     // Everything in this slice arrived on the same update, including
     // the repeated scout waves at 80 and 155 seconds on a Hive World.
     const group=list.slice(before),skitters=[0,48,96,190][stage]*copies
     assert.equal(group.length,skitters+4*copies)
     assert.equal(group.filter(a=>a.sp===spId('vxSkitter')).length,skitters)
     assert.equal(group.filter(a=>a.sp===spId('vxClaw')).length,4*copies)
     assert(group.every(a=>a.hp===a.maxHp&&a.hp===Math.round(species[a.sp].hp*power)))
     assert(group.every(a=>a.def.damage===species[a.sp].damage*power))
     assert(group.every(a=>a.alive&&a.faction==='local.voraxis:hive'&&a.role==='enc'))
     const cells=group.map(a=>a.pos.x+','+a.pos.z)
     assert.equal(new Set(cells).size,group.length)
     assert(group.every(a=>Math.hypot(a.pos.x-soldier.pos.x,a.pos.z-soldier.pos.z)>=36))
     // Allocate every model at once so reusing one drawing slot for
     // two animals cannot hide a population limit from this check.
     const models=group.map(a=>{
       const rig=wild.rigs.get(a.sp),slot=rig.alloc()
       rig.put(slot,a,true)
       assert(slot.root.visible)
       return {rig,slot}
     })
     assert.equal(new Set(models.map(m=>m.slot.root)).size,group.length)
     for(const {rig,slot} of models)rig.release(slot)
     console.log('Scout wave',index+1,'stage',stage,skitters,'Skitterlings +',4*copies,'Riftclaws, unique cells and models')
   }else if(index%3===1){
     assert.equal(list.length-before,(1+3+4*stage)*copies)
     assert.equal(list.slice(before).filter(a=>a.sp===spId('vxSpine')).length,3*copies)
   }else if(index===times.length-1){
     assert.equal(list.length-before,1+(stage===3?3:1)*copies)
   }else{
     assert.equal(list.length-before,(5+4*stage)*copies)
   }
   assert.equal(sys.snapshot(game).wave,index+1)
   assert(alerts.at(-1).includes('Wave '+(index+1)+'/'+times.length))
   if(index===1)assert(find(spId('vxGuard')))
   elapsed=due
   sys.liveRestore(game,JSON.parse(JSON.stringify(sys.liveSnapshot(game))))
 }
 assert.equal(list.filter(a=>a.sp===spId('vxMother')).length,1)
 assert.equal(list.filter(a=>a.sp===spId('vxSiege')).length,copies)
 assert.equal(find(spId('vxSiege')).maxHp,Math.round([0,200,400,800][stage]*power))
 assert.equal(find(spId('vxMother')).def.damage,20)
 assert.equal(find(spId('vxSpine')).def.damage,6*power)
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
   const [preset,copies,power]=ranks[(n-1)%3]
   c.difficulty={preset}
   clearSite(1,n,copies,power)
   delete c.difficulty
 }
 assert.equal(hives().A.cleared.length,total)
 for(const [preset,copies,power] of ranks){
   c.difficulty={preset}
   visit(1,copies,power)
   assert.equal(find(spId('vxMother')).maxHp,hp)
   // With the scouts gone the unique boss can hatch her first clutch.
   const queen=find(spId('vxMother'))
   list.splice(0,list.length,queen)
   tick(7)
   assert.equal(list.filter(a=>a.sp===spId('vxSkitter')).length,10*copies)
   delete c.difficulty
 }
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
const [diploUpdate,diploPermit]=paths?['fKo','RNa']:nuclear?['OCo','G8a']:['DAo','lxa']
vm.runInNewContext([fn(diploUpdate),fn(diploPermit)].join('\n'),diplomacy)
if(needsAliases)Object.assign(ctx,{DAo:diplomacy[diploUpdate],lxa:diplomacy[diploPermit]})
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
 const remove=paths?'a_s':nuclear?'Efs':'Ols'
 const cleanup=vm.runInNewContext('const '+s.slice(s.indexOf(paths?'s_s={WEAPONS:':nuclear?'Ofs={WEAPONS:':'$ls={WEAPONS:'),s.indexOf('function '+remove+'(e,t,n,s={})'))+
   fn(remove)+';'+remove)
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
// Queue the two setting changes like a co-op guest. Only applying the
// orders on the host should change campaign state. This tests the order
// boundary offline without claiming coverage of network delivery.
const queued=[]
let receiveScale
const hudApi={...api,registerOrder(name,fn){
 assert.equal(name,'setScale')
 receiveScale=fn
 return (...args)=>queued.push(args)
}}
const hud=campaignLayer(hudApi,{UW:{corvette:{}},jP:ce,Oa:ctx.Dd,a0Q:campaignWar},T,()=>mockSpace)
hud.campaignLoaded(c)
// The optional campaign may already be orbiting a Hive World. Give the
// raid check two known destinations instead of assuming the player's ship
// is still over a clean planet after 32 hours of simulated spread.
{
 const orbit={ship:{planet:'clean'},factions:{[key]:{brood:{worlds:{infested:{stage:3}}}}}}
 assert.equal(hud.canEncounter(orbit,key,{kind:'raid'}),false)
 orbit.ship.planet='infested'
 const raid={kind:'raid',landers:2}
 assert.notEqual(hud.canEncounter(orbit,key,raid),false)
 assert.deepEqual(raid.fleet,[[cls,1]])
 assert.equal(raid.landers,0)
}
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
const initial=structuredClone(settings)
guide.els[1].els[0].onclick()
guide.els[2].els[2].onclick()
assert.equal(queued.length,2)
assert.deepEqual(settings,initial)
assert.equal(receiveScale('arkWait',.75),'Invalid Voraxis setting')
assert.equal(receiveScale('durationScale',-1),'Invalid Voraxis setting')
assert.deepEqual(settings,initial)
for(const args of queued.splice(0))receiveScale(...args)
assert.equal(settings.arkWait,before)
const saved=JSON.parse(JSON.stringify(c))
layer.campaignLoaded(saved)
assert.equal(saved.factions[key].brood.packScale,.75)
assert.equal(saved.factions[key].brood.durationScale,1.25)
assert.equal(rollRelief(3,()=>0,0,.75).size,38)
assert.equal(rollRelief(3,()=>0,0,1.25).size,63)
guide.els[1].els[1].onclick()
guide.els[2].els[1].onclick()
for(const args of queued.splice(0))receiveScale(...args)
console.log('Tracker changes wait for host orders and reject invalid settings')
// A campaign saved mid-fight can include patients and open FOB timers.
// Check each kind of row so an extra casualty cannot hide a missing world.
const rows=panel.els[2].els.map(el=>el.textContent)
const patients=Object.keys(settings.infections||{}).length
const building=c.systems.flatMap(s=>s.planets).reduce((count,p)=>count+
  p.sites.filter(site=>site.mode==='fob'&&hives()[p.id]?.fobReadyAt?.[site.id]>c.time).length,0)
assert.equal(rows.filter(text=>text.startsWith('Infection •')).length,patients)
assert.equal(rows.filter(text=>text.startsWith('Fortify ')).length,building)
assert.equal(rows.filter(text=>text.includes('outposts cleared')).length,Object.keys(hives()).length)
assert.equal(rows.length,2+Object.keys(hives()).length+(settings.ark?2:0)+patients+building)
const [,swarm,stat]=ranks.find(([id])=>id===c.difficulty?.preset)??ranks[0]
assert.equal(panel.els[2].els[0].textContent,'Swarms ×'+swarm+' • Creature HP and damage +'+Math.round((stat-1)*100)+'% • One boss')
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
const startupExports=paths
 ? ['mc as i5','Na as i6','Cs as qr','TM as iM','Ly as e5','mn as XH','ss as pi','xc as q2','jj as Qe','x0a as TK']
 : nuclear
 ? ['sc as hS','Ra as hT','Us as q0','Tx as ix','Db as e1','hn as W3','es as oT','cc as pD','BB as OV','xta as Sf']
 : ['Wl as hM','Aa as hN','Ds as pV','JA as iq','$b as e1','fn as VK','Qn as oM','Yl as pw','lB as OD','kYo as RW']
for(const token of startupExports)assert(s.includes(token+','),token)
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
   const source=!url.includes('/boot-')?'export const {ag,J,d,t,v}=globalThis.__testThree':paths?
     'export class i5{update(){}};export const i6={raider:{setup(){}}},eX={unarmed:{}},e5=()=>true,qr=()=>0,iM=()=>null,XH={corvette:{}},a30=globalThis.__testWar,Ql=()=>{},kh={lost:{}},AU={wildDog:{temper:"hostile"}}':nuclear?
     'export class hS{update(){}};export const hT={raider:{setup(){}}},eT={unarmed:{}},e1=()=>true,q0=()=>0,ix=()=>null,W3={corvette:{}},a19=globalThis.__testWar,O$=()=>{},jZ={lost:{}},zI={wildDog:{temper:"hostile"}}':
     'export class hM{update(){}};export const hN={raider:{setup(){}}},eT={unarmed:{}},e1=()=>true,pV=()=>0,iq=()=>null,VK={corvette:{}},a0Q=globalThis.__testWar,OJ=()=>{},jR={lost:{}},zs={wildDog:{temper:"hostile"}}'
   return {source,format:'module',shortCircuit:true}
 }
})
const boot=base+Object.keys(entries).find(k=>/^boot-.*\.js$/.test(k))
const three=base+Object.keys(entries).find(k=>/^three-.*\.js$/.test(k))
document.baseURI='app://dropnauts/index.html'
const styles=[]
document.head={append(el){styles.push(el)}}
document.getElementById=id=>styles.find(el=>el.id===id)
assert(s.includes('id="gx-sum"')&&s.includes(paths?'id="gxv-${$e}"':nuclear?'id="gxv-${ze}"':'id="gxv-${Te}"'))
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
for(const pr of [undefined,webgl]){
 class Unit {
   update(){}
   stepMove(){return false}
   stepSep(){}
   setPath(){}
 }
 const setup={setup(){}}
 installArmy({}, {hL:Unit,hM:{runner:setup},za:species,eT:{unarmed:{}},pT:()=>0,e1:()=>true},T)
 const g={pr,scene:new T.J(),units:[],time:1,nav:{...game.nav,findPath:()=>[]},_arrPut:false,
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
 assert.equal(!!first.mesh.children.at(-1).isMesh,!!pr)
 const bars=first.mesh.children.at(-1).children.filter(child=>child.isSprite)
 assert.equal(bars.length,0,'Army units already have native enemy health bars')
 first.hp=5
 first.update(.1,g)
 assert.equal(first.hp,5.01)
 first.alive=false
 first.update(.1,g)
 assert.equal(first.hp,5.01)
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
 // Start from a single army slot so we can tell its own pack apart from
 // the missing castes. A runner supplies four Skitterlings on Recruit.
 // A company that lacks a runner only gets one. Both numbers double at
 // each step, including the regular Broodmothers in the army.
 // Each row gives the original pack size, health and attack damage.
 const armyStats={
   runner:[4,10,1],raider:[2,48,9],heavy:[1,800,29],
   marksman:[1,45,6],officer:[1,180,17],corpsman:[1,650,20]
 }
 const count=role=>g.units.filter(u=>u.role===role).length
 for(const [preset,scale,power] of [['recruit',1,1],['veteran',2,1.1],['ironclad',4,1.2]]){
   const hostileDmg={recruit:.75,veteran:1,ironclad:1.2}[preset]
   g.campaign={difficulty:{preset,hostileDmg}}
   g.squad=[]
   for(const [role,[pack,hp,hit]] of Object.entries(armyStats)){
     g.site={mode:'mission'}
     g.units=[]
     const original=add(0,role)
     tickArmy();tickArmy()
     for(const caste of Object.keys(armyStats))
       assert.equal(count(caste),scale*(caste===role?pack:1),preset+' '+role+' → '+caste)
     assert.equal(g.units.length,(pack+5)*scale)
     assert.equal(new Set(g.units.map(u=>u.pos.x+','+u.pos.z)).size,g.units.length)
     assert.equal(original.maxHp,Math.round(hp*power))
     assert(g.units.filter(u=>u.role===role).every(u=>u.maxHp===original.maxHp))
     // Only advance the original unit so its companions cannot contribute.
     // Apply the native hostile multiplier once at the target. Ironclad
     // already adds 20% there. A second bonus would turn 120% into 144%.
     let received=0
     const target={alive:true,side:'friendly',pos:{x:1,z:0},damage(n){received+=n}}
     g.units.push(target)
     original.update(.3,g)
     const expected=hit*(preset==='recruit'?hostileDmg:power)
     assert(Math.abs(received*hostileDmg-expected)<1e-6,preset+' '+role+' dealt '+received)
     target.alive=false
     g.units.splice(g.units.indexOf(target),1)
     // A reinforcement gets its own pack, but cannot refill a dead
     // Behemoth's place in the opening formation.
     g.units.find(u=>u.role==='heavy').alive=false
     const before=count('runner')
     add(20,'runner')
     tickArmy();tickArmy()
     assert.equal(count('runner'),before+4*scale)
     assert.equal(count('heavy'),scale)
   }
   // Restoring a battle first assigns old soldiers to map slots, then
   // creates any remaining survivors by signature. Neither pass should
   // award fresh companions, even when loading an Ironclad company.
   g.site={mode:'mission'}
   g.units=[]
   g._adopt={pool:new Map()}
   const wounded=add(0,'raider')
   wounded.maxHp=48
   wounded.hp=24
   delete g._adopt
   g._sigOverride='survivor'
   const survivor=add(20,'runner')
   survivor.hp=survivor.maxHp*.75
   delete g._sigOverride
   for(const u of g.units)u.update(0,g)
   assert.equal(wounded.maxHp,Math.round(48*power))
   assert.equal(wounded.hp,wounded.maxHp*.5)
   assert.equal(survivor.maxHp,Math.round(10*power))
   assert.equal(survivor.hp,survivor.maxHp*.75)
   tickArmy();tickArmy()
   assert.equal(g.units.length,2)
   assert.equal(g._arrPut,false)
 }
 delete g.campaign
 g.site={mode:'mission'}
 g.units=[]
 g.nav.nearestFree=()=>null
 add(0,'officer')
 tickArmy()
 assert.equal(g.units.length,1)
 assert.equal(g._arrPut,false)
 console.log('All six castes in fresh outposts, full assaults and opening army groups passed')
}
