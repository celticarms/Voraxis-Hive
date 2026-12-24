// Run with Node 24 from this directory. Optional arguments are a mod
// directory, then links, history, fallback, no-timing, blocked or routes,
// then an optional path to app.asar for an earlier build. Use a new Node
// process per mode. The game registers systems once per page load.
//
// A check of mod.json alone missed the break on Steam build 27545097.
// This test uses the installed game's module loader, mod API, live tables,
// wildlife world and faction hooks. Only the desktop window, graphics,
// disk access for player profiles and the tactical map are stand-ins.
// Nothing is written into the game or any campaign.
import fs from 'node:fs'
import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
const mode=process.argv[3]||'links'
assert(['links','history','fallback','no-timing','blocked','routes'].includes(mode))
const disk=fs.readFileSync(process.argv[4]||'C:/Program Files (x86)/Steam/steamapps/common/Dropnauts/resources/app.asar')
const assets=JSON.parse(disk.toString('utf8',16,16+disk.readUInt32LE(12))).files.dist.files.assets.files
const asset=name=>Object.keys(assets).find(key=>key.startsWith(name+'-')&&key.endsWith('.js'))
const base='app://dropnauts/assets/'
const boot=asset('boot'),three=asset('three')
assert(['boot-Bz8EROwG.js','boot-edMHXMsK.js','boot-CrqmEBoS.js'].includes(boot),'Recheck the private loader and tables on this build')
if(mode==='routes')assert.equal(boot,'boot-CrqmEBoS.js','Recheck the private navigation classes')
function readAsset(name){
 const file=assets[name]
 assert(file,'missing '+name)
 const start=8+disk.readUInt32LE(4)+Number(file.offset)
 return disk.toString('utf8',start,start+file.size)
}
// Node cannot resolve the Electron app scheme. Serve the actual JS from
// the installed archive in memory. The mod uses normal file URLs below.
const hooks=registerHooks({
 resolve(url,context,next){
  if(url.startsWith(base)||(url.startsWith('./')&&context.parentURL?.startsWith(base))){
   const full=new URL(url,context.parentURL).href
   assert(full.startsWith(base))
   return {url:full,shortCircuit:true}
  }
  return next(url,context)
 },
 load(url,context,next){
  if(!url.startsWith(base))return next(url,context)
  const name=url.slice(base.length).split('?')[0]
  let source=readAsset(name)
  // Only the routes check needs a private grid and worker client. Expose
  // them in that Node process without touching the game or the mod on disk.
  if(mode==='routes'&&name===boot)
   source+='\nexport {k2 as Grid,u9n as stepNav,tqt as WorkerClient,VRr as startWorker,_U as nativeState}'
  return {source,format:'module',shortCircuit:true}
 }
})
const noop=()=>{}
const element=()=>({
 style:{},classList:{add:noop,remove:noop,toggle:noop,contains:()=>false},
 addEventListener(k,f){if(k==='load')queueMicrotask(f)},
 append:noop,appendChild:noop,setAttribute:noop,querySelectorAll:()=>[],getContext:()=>null
})
const doc={
 getElementsByTagName:()=>[],head:element(),body:element(),documentElement:element(),
 baseURI:'app://dropnauts/index.html',createElement:element,createElementNS:element,
 querySelectorAll:()=>mode==='links'?[boot,three].map(f=>({href:base+f})):[],
 querySelector:()=>null,addEventListener:noop,getElementById:()=>null
}
Object.assign(globalThis,{
 window:globalThis,dispatchEvent:()=>true,document:doc,location:new URL(doc.baseURI),
 addEventListener:noop,requestAnimationFrame:noop,localStorage:{getItem:()=>null,setItem:noop},
 matchMedia:()=>({matches:false,addEventListener:noop}),innerWidth:1600,innerHeight:900,devicePixelRatio:1
})
// Empty resource history and a missing timing API are different cases.
// Both should load the same wildlife table without any extra permissions.
performance.getEntriesByType=mode==='no-timing'?undefined:
  k=>k==='resource'&&mode==='history'?[boot,three].map(f=>({name:base+f})):[]
const m=await import(base+boot)
const T=await import(base+three)
const [wildlife,ships,Unit,loadMods,registry,war,factions,shields]=boot==='boot-CrqmEBoS.js'?
 [m.AU,m.XH,m.i5,m.$Y,m.$t,m.Ql,m.kh,m.pi]:boot==='boot-edMHXMsK.js'?
 [m.zI,m.W3,m.hS,m._c,m.ZK,m.O$,m.jZ,m.oT]:[m.zH,m.W2,m.hP,m._b,m.ZJ,m.O_,m.jW,m.oS]
console.log('loaded',boot,three,Object.keys(m).length,wildlife?.wildDog?.name,ships?.corvette?.name)

const root=path.resolve(process.argv[2]||'local.voraxis')
const mod=JSON.parse(fs.readFileSync(path.join(root,'mod.json'),'utf8'))
const source=pathToFileURL(root+path.sep).href
const key=mod.id+':hive',files=[]
globalThis.fetch=async url=>{
 assert(url.startsWith(source+'models/')||url===source+'registry.json')
 const model=JSON.parse(fs.readFileSync(new URL(url),'utf8'))
 files.push(url)
 return {ok:true,json:()=>model}
}
// Simulate the desktop list for a throwaway session only. Even with a
// valid manifest the loader must leave scripts alone without permission.
globalThis.DropnautsMods={list:async()=>({active:[mod.id],
 mods:[{...mod,_base:source,codeAllowed:mode!=='blocked',files:{registry:true}}]})}
const oldUpdate=Unit.prototype.update
const reports=await loadMods()

assert.equal(reports.length,1)
assert.deepEqual(reports[0].errors,[])
if(mode==='blocked'){
 assert.equal(reports[0].codeBlocked,true)
 assert.equal(reports[0].scriptRan,false)
 assert.equal(Unit.prototype.update,oldUpdate)
 assert(!registry.FACTIONS?.[key])
 assert(!wildlife[mod.id+':vxSkitter'])
 console.log('Code consent respected')
 hooks.deregister()
 process.exit(0)
}
const {gameBindings}=await import(source+'main.js')
const core=gameBindings({},m)
assert.equal(core.za,wildlife)
assert.equal(core.hL,Unit)
assert.equal(core.UW,ships)
assert.equal(core.oK,shields)
assert.equal(core.eT,registry.WEAPONS)
assert.equal(core.jP,registry.FACTIONS)
assert.equal(gameBindings({},{AU:wildlife,i5:Unit}).za,undefined)
assert.equal(gameBindings({},{AU:wildlife,XH:ships}).za,undefined)

assert.equal(reports[0].scriptRan,true)
assert.equal(reports[0].counts.registry,1)
assert.equal(new Set(files).size,11)
assert(registry.FACTIONS[key]&&registry.ROSTERS[key].weights.runner)
assert.notEqual(Unit.prototype.update,oldUpdate)
assert.equal(core.iq({site:{roster:key}}),key)
assert.equal(core.pT({groundY:()=>17},1,2),17)
assert.equal(core.pu({difficulty:{foodRate:1.33}},'foodRate'),1.33)
assert.equal(core.oK.absorb,null)
// The unit colour table, density flag, bar painter and damage chip
// come from different modules. A shifted export can leave status bars
// missing even though the faction itself has loaded.
assert.equal(core.hiveHud.oK.bars,'auto')
assert.match(core.hiveHud.ii.foe,/^#[0-9a-f]{6}$/i)
assert.equal(typeof core.hiveHud.ig.on,'boolean')
assert.equal(typeof core.hiveHud.g4,'function')
assert.equal(typeof core.hiveHud.gY,'function')
assert.equal(typeof core.refreshPlanet,'function')
assert.equal(typeof core.O9,'function')
assert.deepEqual(Object.keys(core.O9({sites:[]},1,2,1,8)).sort(),['lat','lon'])
assert.equal(core.hiveHud.g5({mouse:{x:2,y:2}},3,4),true)
assert.equal(core.hiveHud.g5({mouse:{x:2,y:2}},50,4),false)
assert.equal(core.UW[mod.id+':sporeArk'].hp,1700)
assert.equal(typeof core.retireStaging,'function')
assert.equal(typeof core.gT,'function')
assert.equal(typeof core.Rb.at(-1),'function')
// These checks catch two easy mistakes. The camp record and its map
// marker have different removal hooks, and the old combat settings key
// is also used for a HUD preference on one of the previous releases.
const site={encamp:{kind:'capital'},type:'encampment'}
core.retireCamp(site,{how:'overrun',at:5})
assert.equal(site.exCamp.how,'overrun')
const sys=globalThis.__sys['mod:'+key]
assert(sys&&!sys.disabled)
// Two uninhabited worlds let the first Ark find a legal target. Advance
// the campaign clock without visiting a save or requiring a running game.
const planet=id=>({id,name:id,sites:[{mode:'mission',id:id+'1'}]})
const system=id=>({id,name:id,planets:[planet(id)],owner:'lost'})
const c={factions:{},time:0,systems:[system('A'),system('B')],lanes:[['A','B']],
 war:{log:[],members:['colonial','frontier'],player:[],rel:{},armies:[],occ:{},flips:0}}
core.Oa(c)
assert.equal(c.terrVer,1)
sys.campaignInit(c)
sys.campaignLoaded(c)
sys.campaignUpdate(c,600)
assert(c.war.members.includes(key))
assert.equal(Object.values(c.factions[key].brood.worlds)[0].stage,1)
console.log('Campaign registration and first outbreak passed')
const space=__sys.get('space')
c.ship={planet:Object.keys(c.factions[key].brood.worlds)[0],state:'orbit',hull:100}
assert.equal(sys.canEncounter(c,key,{kind:'raid'}),false)
c.factions[key].brood.worlds[c.ship.planet].stage=3
const fight=space.start(c,key,{kind:'raid',landers:3,threat:100})
assert.deepEqual(fight.foes.map(a=>[a.cls,a.hp]),[[mod.id+':sporeArk',1700]])
console.log('A raid was blocked at stage one and a single Spore Ark spawned at stage three')

// A standalone mission uses three fixed waves. This exercises the real
// spawn path without mixing in the campaign's outpost requirements.

const {FaunaWorld}=await import(base+asset('fauna-life'))
const game={scene:new T.J(),site:{mode:'mission'},L:{},squad:[{alive:true,pos:{x:1,z:3},damage(){}}],time:0,
 nav:{minX:0,minZ:0,los:()=>true,nearestFree:(x,z)=>[Math.floor(x),Math.floor(z)]}}
const wild=globalThis.__sys.get('wildlife')
Object.assign(wild,{W:new FaunaWorld(game),rigs:new Map()})
sys.siteLoaded(game,null)
sys.update(game,10)
const list=wild.W.list
console.log('First wave',list.length, list[0]?.sp)
assert.equal(list.length,28)
sys.update(game,27.5)
assert.equal(list.length,44)
console.log('Second wave',list.length)

sys.update(game,35)
assert.equal(list.length,46)
assert.deepEqual([...new Set(list.map(a=>a.sp))],['vxSkitter','vxClaw','vxGuard','vxSpine','vxMother','vxSiege'].map(sp=>mod.id+':'+sp))
assert.equal(wild.rigs.size,10)
assert.equal(core.e1({side:'hostile',alive:true},{side:'friendly',alive:true},game),true)

if(mode==='routes'){
 const {testRoutes}=await import('./test-voraxis-routes.mjs')
 await testRoutes(m,wild.W,readAsset(asset('path-worker')),path.join(root,'main.js'))
}

// Leave the faction blank. An anonymous army unit must inherit the
// Hive roster from its site, turn into a creature and fill its pack.
const patrol={...game,site:{roster:key},units:[],_arrPut:false,
 spawnEnemy(x,z,ai,role){
   const u=Object.assign(Object.create(core.hL.prototype),{ai,role,side:'hostile',stepMove:()=>false,stepSep:noop,setPath:noop,pos:new T.V(x,0,z),
     mesh:new T.J(),ring:new T.J(),hp:100,maxHp:100,body:{},mods:{},yaw:0,lastHit:-10})
   core.hM[role].setup(u,this)
   this.units.push(u)
   return u
 }}
const first=patrol.spawnEnemy(2,5,{},'runner')
first.update(.05,patrol)
assert.equal(first.faction,key)
assert.equal(first.hp,10)
assert.match(core.Rb.at(-1)(first),/data-vx="vxSkitter"/)
assert.equal(patrol.units.filter(u=>u.role==='runner').length,4)
assert.equal(new Set(patrol.units.map(u=>u.role)).size,6)
assert(!sys.disabled)
assert.deepEqual(reports[0].errors,[])

// Keep the older binding code reachable. A future build that moves only
// one of the three sentinel objects must not be treated as this version.
// Keep the preceding Steam layout covered when the installed game
// only supplies the new keys. These checks use the current real objects.
const prior=gameBindings({},{zH:wildlife,hP:Unit,W2:ships,O_:war,jW:factions,oS:shields})
assert.equal(prior.za,wildlife)
assert.equal(prior.hL,Unit)
assert.equal(prior.UW,ships)
assert.equal(prior.oK,shields)
const old={zs:wildlife,hM:Unit,VK:ships,OJ:war,jR:factions,oM:shields}
const previous=gameBindings({},old)
assert.equal(previous.za,wildlife)
assert.equal(previous.hL,Unit)
assert.equal(previous.UW,ships)
assert.equal(previous.oK,shields)
assert.equal(previous.hiveHud,old)
assert.equal(gameBindings({},{zH:wildlife,hP:Unit}).za,undefined)
assert.equal(gameBindings({},{zI:wildlife,hS:Unit}).za,undefined)
console.log('All six ground castes in wildlife and army encounters passed',mod.version,mode)
hooks.deregister()
// The game schedules background work for the title screen. End this
// isolated Node process now that every synchronous assertion has passed.
process.exit(0)
