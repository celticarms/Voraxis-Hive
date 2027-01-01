// Voraxis Hive
// Why are the comments so long?
// I wrote this mod so you can learn from it, even if it's your first one.
// The extra detail explains why each part works and what to expect when
// you change it. For example, section 5 shows how 190 Skitterlings
// can arrive together without landing on top of one another.
// If you already know the basics, use the guide below to jump ahead.
//
// Sections 1 through 5 cover creature stats, startup and combat.
// Sections 6 through 8 build and animate the 3D creatures.
// Sections 9 through 13 follow an infestation from its first spore to a purge.
// Section 14 shows the tracker, field guide and two optional campaign settings.
// Section 15 connects the same creatures to army battles and reinforcements.
// Section 16 gives inspected Hive units their own portraits and field notes.
// Section 17 grows the Spore Ark that carries new infestations into orbit.
// Section 18 covers production losses and safe handling of Hive bodies.
// Section 19 connects biological air defences to the aircraft damage system.
//
// In combat, g means the game, w means the wildlife system and a means one animal.
// T holds the Three.js tools. dt is the number of game seconds since the last update.
// On the galaxy map, c is the campaign, s is a star system and p is a planet.
// Here h holds the Hive's saved data and a holds one planet's infestation record.
//
// 1. Creature stats and wave sizes
// Read each row from left to right.
// Name, health, armor fraction, running speed, damage, seconds between attacks,
// attack range and model scale. Section 3 gives these numbers their names.
// For example, .18 gives a Riftclaw 18% armor before armor penetration.
// Keep the keys like vxClaw stable. The game uses them to restore saved animals.
const types = {
  // A pack can surround one soldier. Six bites at one point each add up
  // to six base damage. Keeping the pack size and bite interval unchanged
  // lets us test how much the damage alone affects survival. Armour and
  // wound rolls can still change how much health the soldier loses.
  vxSkitter: ['Skitterling',10,.02,10,1,.92,1.45,.49],
  vxClaw: ['Riftclaw',48,.18,8.4,9,1.2,2.3,1],
  vxSpine: ['Spinecaster',45,.08,5.8,6,2.6,32,.88],
  vxGuard: ['Hive Warrior',180,.32,6.6,17,1.45,2.7,1.32],
  vxSiege: ['Siege Behemoth',800,.46,4.1,29,1.85,3.9,2.1],
  // A rooted outpost core uses the wildlife damage and visibility rules.
  // It has no bite or movement. The garrison provides its defence.
  vxCore: ['Voraxis Hive Spire',300,.2,0,0,10,0,1.6],
  // The damage column here is for bites. These three only fire at aircraft.
  vxSporePod:['Spore Spire',140,.12,0,0,10,0,1.3],
  vxSkyreaver:['Skyreaver',85,.08,0,0,10,0,1.1],
  vxLance:['Hive Lance',320,.28,0,0,10,0,1.55],
  vxMother: ['Broodmother',650,.35,2.8,20,2,3,1.7]
}

// Private wave recipes can use short names. The shared wildlife table,
// rendering rigs and save files need our full mod ID to avoid collisions.
// Look up the short name only inside the Hive's own combat calculations.
const speciesId=key=>'local.voraxis:'+key
const skitterId=speciesId('vxSkitter')
// These five castes walk on the ground and are drawn by wildlife. The
// Broodmother has a crown and a separate scale, and a Skyreaver's wings
// belong to a flying unit that draws itself outside the wildlife pass.
const swarmCastes=new Set(['vxSkitter','vxClaw','vxGuard','vxSpine','vxSiege'])
const castes=new Map(Object.keys(types).map(key=>[speciesId(key),key]))
const caste=animal=>castes.get(animal?.sp)??animal?.sp
const postField='mod:local.voraxis:post'

// Older saves use short species names in two copies of a battle. Convert
// both the planet snapshot and the live squad's snapshot before wildlife
// looks up an animal. Leave the original health, group and role intact.
// A second load sees fully qualified names and has nothing left to do.
function upgradeWildlife(ext){
  const wildlife=ext?.wildlife
  if(!wildlife)return
  for(const rows of [wildlife.animals,wildlife.groups]){
    if(!Array.isArray(rows))continue
    for(const row of rows){
      if(row&&Object.hasOwn(types,row.sp))row.sp=speciesId(row.sp)
      if(row&&Object.hasOwn(types,row.kind))row.kind=speciesId(row.kind)
    }
  }
}
function upgradeSites(c){
  for(const system of c?.systems||[])for(const planet of system.planets||[]){
    for(const site of planet.sites||[]){
      // Transports split commands on a colon. Preserve the game's own
      // rural landing site ID and namespace our extra field separately.
      if(site.vxPost!=null&&site.id?.startsWith(planet.id+'-vxpost-')){
        site[postField]??=site.vxPost
        delete site.vxPost
      }
      upgradeWildlife(site.state?.ext)
    }
  }
}

// Health scales with infestation stage. Armour and base bite damage
// come from the shared row above. An encounter away from a colony uses
// the same health as Spores. Never edit the shared species when one
// planet matures, or every other Broodmother would change with it.
const motherHealth=[650,900,1200]
// Only the crowned wave-nine boss gets the tenfold health pool. Army
// carriers also read motherHealth, so changing the third entry would
// buff every carrier on a Hive World.
const hiveQueenHp=motherHealth[2]*10
const bossHp=colony=>colony?.stage===3?hiveQueenHp:motherHp(colony)
const hatchSeconds=6,hatchCount=10
// Use simulation seconds so the same wound heals in the same amount of
// campaign time at every speed. Keep fractions of an HP between frames.
// Rounding here would prevent small creatures from recovering at all.
const regenPerSecond=.01
// At 12,000 HP the usual 1% would erase 120 damage every second.
// Use the crown flag because ordinary Broodmothers share her species.
// She recovers 30 HP per second even when the squad denies her a meal.
// Feeding runs separately so a successful bite can still heal her too.
const queenRegenPerSecond=.0025
// Each pair gives the fraction of HP below which feeding begins and
// the HP restored per meal. No entry means the creature cannot feed.
const meals={
  vxClaw:[.4,15],vxSpine:[.4,15],vxGuard:[.5,45],
  vxSiege:[.6,100],vxSkyreaver:[.4,20],vxMother:[.75,60]
}
const queenMeal=[1,80]
function regenerate(a,dt){
  // Ordinary wildlife keeps its health ceiling on the species. A boss
  // or a scaled garrison overrides that ceiling on the individual.
  const max=a.maxHp??a.def?.hp
  if(a.dead||a.hidden||a.leaving||!(dt>0&&a.hp>0&&a.hp<max))return
  const rate=a.vxCrowned?queenRegenPerSecond:regenPerSecond
  a.hp=Math.min(max,a.hp+max*rate*dt)
}
function feed(g,eater,sp,memory,dt,pack,army){
  const rule=eater.vxCrowned?queenMeal:meals[sp]
  if(!rule||eater.dead||eater.hidden||eater.leaving||!(dt>0))return
  // Each predator digests independently. Let that clock run even while
  // passive healing puts it above its feeding threshold.
  const delay=sp==='vxMother'?3:5
  memory.digest=Math.max(0,Math.min(delay,memory.digest??0)-dt)
  const max=eater.maxHp??eater.def?.hp
  if(memory.digest>1e-8||!(eater.hp>0&&eater.hp<max*rule[0]))return

  // Check the actual skitterlings in reach. The player can deny a meal
  // by shooting them first. Numbered outpost guards are never food, since
  // their deaths count toward a different campaign objective.
  let prey,range=5
  for(const a of pack){
    // Army runners are converted units, so check the conversion record.
    // A human runner with the same role must never qualify as prey.
    if(army ? army.get(a)?.sp!=='vxSkitter'||a.frozen>g.time||a.mounted :
      caste(a)!=='vxSkitter'||a.role!=='enc')continue
    if(!active(a)||a.hidden||a.leaving||!(a.hp>0))continue
    // Reject distant prey before asking for a precise range or sight
    // check. Keep the original order so equal-distance meals still tie
    // the same way, even with hundreds of potential meals in the pack.
    if(Math.abs(eater.pos.x-a.pos.x)>range||Math.abs(eater.pos.z-a.pos.z)>range)continue
    const d=distance(eater,a)
    if(d<=range&&g.nav.los(eater.pos.x,eater.pos.z,a.pos.x,a.pos.z)){
      prey=a
      range=d
    }
  }
  if(!prey)return
  // Normal damage releases targets and runs casualty bookkeeping. Only
  // pay out after death so two predators cannot share a single kill.
  prey.damage(prey.hp*2+1,eater,g,{zone:'torso',ap:1})
  if(prey.alive)return
  memory.digest=delay
  const restored=Math.min(rule[1],max-eater.hp)
  eater.hp+=restored
  g.fx?.flash?.(eater.pos.x,(eater.pos.y??eater.gy??0)+1,eater.pos.z,1.2,0x74ff81)
  // The green flash identifies the individual eater. Keep the text readable
  // when a group of ordinary mothers feeds together. The queen always gets
  // her own message because her health determines the purge objective.
  if(sp==='vxMother'&&(eater.vxCrowned||!(mealUntil.get(g)>g.time))){
    const who=eater.vxCrowned?'Hive Broodmother':'Broodmother'
    g.alert?.(who+' devoured a Skitterling • +'+Math.round(restored)+' HP','warn',3)
    mealUntil.set(g,g.time+3)
  }
}
const mealUntil=new WeakMap()
function motherHp(colony){
  return motherHealth[(colony?.stage??1)-1]??motherHealth[0]
}
const bossName=colony=>colony?.stage===3?'Hive Broodmother':'Broodmother'

// Both the wildlife and infantry systems ask this function where a mother
// wants to stand. They still do their own pathfinding and damage checks.
// Keep the nest near first contact. Using her spawn point 52 metres away
// would let a wounded queen disappear into the fog beyond rifle range.
function broodPlan(m,t,memory,allies,dt){
  const d=distance(m,t), crowned=m.vxCrowned
  const hp=m.hp/m.maxHp
  const wounded=crowned&&hp<.5
  const dx=(m.pos.x-t.pos.x)/(d||1),dz=d?(m.pos.z-t.pos.z)/d:1
  // Advance a little inside the holding band on first approach. Stopping
  // at exactly 30 m left no room to retreat. The two movement orders
  // would then alternate, making the queen pace along the boundary.
  if(!memory.nest&&d<=26)memory.nest={x:m.pos.x+dx*4,z:m.pos.z+dz*4}
  const nest=memory.nest
  // Crossing the inner perimeter brings the next hatch forward once.
  // A cooldown prevents a player stepping back and forth from triggering
  // a new pack every frame. The usual population limits still apply.
  memory.cooldown=Math.max(0,(memory.cooldown||0)-dt)
  const alarm=d<10&&!memory.close&&!memory.cooldown
  if(alarm)memory.cooldown=6
  memory.close=d<10
  const interval=wounded?(hp<.25?2:4):hatchSeconds
  let goal=null
  const advance=!nest||d>30
  if(advance)goal=t.pos
  else if(d<20){
    // Aim behind the nearest screening creature. When enemies are already
    // on top of her, leave immediately rather than detouring to a guard.
    goal={x:t.pos.x+dx*26,z:t.pos.z+dz*26}
    if(d>=10){
      let best=Infinity
      for(const friend of allies){
        const gap=distance(m,friend)
        if(gap<16&&gap<best&&distance(t,friend)<d){
          best=gap
          goal={x:goal.x+(friend.pos.x-m.pos.x)*.5,z:goal.z+(friend.pos.z-m.pos.z)*.5}
        }
      }
    }
  }else if(wounded&&d<29&&distance(t,{pos:nest})>d+1)goal=nest
  if(goal&&nest){
    const x=goal.x-nest.x,z=goal.z-nest.z
    const scale=Math.min(1,14/(Math.hypot(x,z)||1))
    goal={x:nest.x+x*scale,z:nest.z+z*scale}
  }
  if(goal&&Math.hypot(goal.x-m.pos.x,goal.z-m.pos.z)<1)goal=null
  return {goal,interval,alarm,close:d<3,advance}
}

// A row's first number is the upper end of its roll, so the five
// intervals cover 35%, 25%, 20%, 15% and 5%. Give each pack a small
// guaranteed escort before rolling the remaining slots. Rare specialists
// have fixed counts so a lucky roll cannot fill a wave with Behemoths.
// The four weights in each row follow the order in escorts and add to
// 100. Moving ten points from Skitterlings to Riftclaws changes the mix
// without changing the chance of rolling that wave or its total size.
const reliefSizes=[null,[15,25],[30,45],[50,75]]
const escorts=['vxSkitter','vxClaw','vxSpine','vxGuard']
const reliefTypes=[
  [35,'Swarm',            [85,10,3,2]],
  [60,'Hunting pack',     [30,45,5,20]],
  [80,'Spine battery',    [40,18,35,7]],
  [95,'Armoured assault', [45,20,10,25]],
  [100,'Brood assault',   [65,15,10,10]]
]
// A residence is cheap to build. Count the people who actually move in,
// so an unfinished neighbourhood doesn't wake a whole planet. Each row
// gives the shortest and longest wait in seconds and the size multiplier.
// Cap the last row to keep city populations from spawning thousands.
const pressure=[[600,900,1],[480,720,1.25],[360,540,1.5],[240,360,1.75],[180,300,2]]
const bandFor=pop=>pop>=100?4:pop>=60?3:pop>=40?2:pop>=20?1:0
// Separate streams keep retries and reloads from changing later encounters.
// The site already saves reliefCount and any pending wave.
export function hiveRandom(g,colony,kind,index){
  const key=JSON.stringify(['local.voraxis',g.campaign?.seed,g.site.id,colony.serial,kind,index])
  let seed=2166136261
  for(let i=0;i<key.length;i++)seed=Math.imul(seed^key.charCodeAt(i),16777619)
  return ()=>{
    seed=(seed+0x6d2b79f5)|0
    let t=Math.imul(seed^(seed>>>15),seed|1)
    t^=t+Math.imul(t^(t>>>7),t|61)
    return ((t^(t>>>14))>>>0)/4294967296
  }
}

// Dropnauts saves the chosen preset separately from the sliders. Read
// that name so a custom wave budget never multiplies the swarm twice.
// Older campaigns and standalone battles without a preset keep their
// original counts and stats. Counts double each step, stats grow by ten
// percentage points. Neither number changes the campaign clock.
function difficultyStep(c){
  const preset=c?.difficulty?.preset
  return preset==='ironclad'?2:preset==='veteran'?1:0
}
export const mobScale=c=>2**difficultyStep(c)
export const mobPower=c=>1+difficultyStep(c)/10
// Soldiers and drones already receive the Ironclad 20% damage bonus
// when they hit a friendly soldier. Wildlife uses a separate damage path.
const hostilePower=c=>c?.difficulty?.preset==='ironclad'?1:mobPower(c)

// Require a stream from the caller. A new wave must never borrow a roll
// from map generation or depend on the machine that loaded the save.
export function rollRelief(stage,random,pop=0,packScale=1,copies=1){
  const roll=random()*100
  const [limit,name,weights]=reliefTypes.find(row=>roll<row[0])
  const [min,max]=reliefSizes[stage].map(n=>Math.round(n*pressure[bandFor(pop)][2]*packScale))
  const size=min+Math.floor(random()*(max-min+1))
  const pack={vxSkitter:1,vxClaw:1,vxSpine:1,vxGuard:1}
  if(limit===95)pack.vxSiege=stage
  if(limit===100)pack.vxMother=1
  for(let i=Object.values(pack).reduce((a,b)=>a+b,0);i<size;i++){
    let ticket=random()*100
    for(const [j,weight] of weights.entries()){
      ticket-=weight
      if(ticket<0){pack[escorts[j]]++;break}
    }
  }
  // Duplicate the finished roll, including rare escorts. Drawing more
  // tickets would change the mix and consume a different set of rolls.
  for(const sp of Object.keys(pack))pack[sp]*=copies
  return {name,size:size*copies,pack,angle:random()*Math.PI*2}
}

// Each wave holds a time, a warning and pairs of species keys and counts.
// These are the standalone waves. The campaign has a separate scout
// count so changing its opening rush leaves standalone missions alone.
const waves = [
  [10,'Scouts inbound',[['vxSkitter',24],['vxClaw',4]]],
  [37.5,'Warrior and spine battery',[['vxGuard',1],['vxSpine',3],['vxSkitter',12]]],
  // Place the objective first. A Behemoth cannot claim the only free
  // landing spot and leave the player with a boss wave missing its boss.
  [72.5,'Siege Behemoth and Broodmother',[['vxMother',1],['vxSiege',1]]]
]

// Index zero is unused because a colony's stages run from one to three.
// Write out the counts instead of doubling the previous one. The last
// stage on Recruit gets 190 Skitterlings, plus four Riftclaws. The smaller
// packs that follow still scale their Skitterlings in thirds.
const scoutCounts=[0,48,96,190]
// Each stage adds a set of three attacks. Only the very last attack
// brings the Broodmother.
// Earlier sets finish with a mixed pack so a kill on wave three cannot
// skip the rest of a Hive World battle. Times count from deployment.
const assault=[50,'Warrior and Riftclaws',[['vxGuard',1],['vxClaw',4],['vxSkitter',12]]]
const schedules=[waves]
for(let stage=1;stage<=3;stage++){
  const plan=[]
  for(let set=0;set<stage;set++){
    const offset=set*75
    const last=set===stage-1
    plan.push([offset+5,waves[0][1],[['vxClaw',4],['vxSkitter',scoutCounts[stage]]],'scouts'],
              [offset+25,...waves[1].slice(1)],
              [offset+50,...(last?waves[2]:assault).slice(1)])
  }
  schedules.push(plan)
}
// Copy the final wave before adding the royal guard. The smaller planets
// share the original wave array and must keep their original escorts.
schedules[3][8][2]=[...waves[2][2],['vxGuard',2]]

// The ground lies in the x and z directions. Height is y. Math.hypot gives
// the straight-line distance along the ground, ignoring hills.
const distance=(a,b)=>Math.hypot(a.pos.x-b.pos.x,a.pos.z-b.pos.z)
const active=u=>u?.alive && u.pos && !u.dead && !u.extracted && !u.boarded &&
  !u.indoors && !u.transit && !u.away && !u.civTraffic

// 2. Loading the mod and showing it in Galaxy Options
// Dropnauts puts a different hash in its startup filename on each build.
// When the page tells us which file it loaded, reuse that exact module.
// This matters because the wildlife table we extend must be the same
// object the game reads later when a creature spawns.
async function loadBoot(base,boot){
  if(boot)return import(boot)

  // A cached page can have neither preload links nor resource history.
  // Only then try the Windows builds we have tested, newest first. Keep
  // the older names for players who have not received the update yet.
  // Finding a file is only the first step. setup still checks the game
  // functions before registering creatures or changing combat behaviour.
  const builds=['BXxf1g9f','CV1g4MUk','CrqmEBoS','edMHXMsK','Bz8EROwG','6XlmGVVQ','C3iwc6_q','BvNZvVKJ','Ic72MHNm','DDGX5QbZ']
  for(const hash of builds){
    try{return await import(base+'boot-'+hash+'.js')}
    catch{ /* A normal installation contains only one of these files. */ }
  }
  throw Error('Voraxis Hive could not locate the Dropnauts startup module. Please report your game build and this message.')
}

// The game bundles Three.js. Build 27744807 still exports J, for example,
// but the old Group constructor there is now a texture filter number.
// Read the named classes once from the same copy the game uses. Keeping
// the short names local to the Hive lets old model recipes, instancing
// and the CPU fallback use the same classes without changing other mods.
export function rendererBindings(module){
  const A=module.aD
  if(!A?.Group)return module
  return {...module,J:A.Group,V:A.Vector3,n:A.Matrix4,v:A.Mesh,t:A.MeshLambertMaterial,
    ag:A.OctahedronGeometry,B:A.BoxGeometry,c:A.CylinderGeometry,d:A.ConeGeometry,
    f:A.SphereGeometry,a4:A.DynamicDrawUsage,a5:A.InstancedMesh}
}

// Dropnauts calls this function once with the modding tools in api.
export default async function setup(api) {
  const base=new URL('./assets/',document.baseURI).href
  const resources=globalThis.performance?.getEntriesByType?.('resource')??[]
  const files=[...document.querySelectorAll('link[rel="modulepreload"],script[type="module"][src]')]
    .map(el=>el.href||el.src).concat(resources.map(r=>r.name))
  const find=pattern=>files.find(url=>url?.startsWith(base)&&pattern.test(url))
  const boot=find(/\/boot-[\w-]+\.js(?:\?.*)?$/)
  const threeURL=find(/\/three-[\w-]+\.js(?:\?.*)?$/)

  const loaded=await loadBoot(base,boot)
  // A cached page may expose neither module URL. Match the renderer to
  // the loaded game even when the performance timing API is unavailable.
  const renderer=loaded.DO?.wildDog?'three-BqrrMk75.js':'three-DNGhLaq4.js'
  const three=rendererBindings(await import(threeURL||base+renderer))
  const core=gameBindings(api,loaded)
  if(core.za?.wildDog?.temper!=='hostile'||!Object.isExtensible(core.za))
    throw Error('Voraxis Hive cannot register wildlife on this Dropnauts build. Please report the game version and '+(boot?.split('/').pop()||'startup module name if known'))
  if(typeof three.ag!=='function'||typeof three.J!=='function')
    throw Error('Voraxis Hive cannot find the renderer on this Dropnauts build. Please report the game version.')

  // Wildlife and vehicles can finish loading later. Passing functions into
  // install lets each mission look them up when the mod actually needs them.
  const get=name=>window.__sys?.get?.(name) || window.__sys?.[name]
  if(!core.hL?.prototype?.update||!core.hM?.raider?.setup||!core.eT?.unarmed||
     typeof core.e1!=='function'||typeof core.pT!=='function'||typeof core.iq!=='function')
    throw Error('Voraxis Hive cannot find the battle, terrain or faction functions on this build')
  // Read the same range the squad uses to find targets. The fallback
  // in section 1 is the base rifle's 32 metres in live combat.
  const range=core.eT.rifle?.range
  if(Number.isFinite(range)&&range>0)types.vxSpine[6]=range
  difficultyRate=core.pu
  combatRules=core.oK
  await loadCreatureModels(api)
  install(api,core.za,three,()=>get('wildlife'),g=>get('vehicles')?.targets?.(g,'friendly')||[],campaignLayer(api,core,three,()=>get('space')),core.gT,creatureBars(core.hiveHud))
  installArmy(api,core,three)
  showGalaxyEntry()
}

// The game exposes weapons and factions by stable table names. Wildlife,
// enemy ship classes and combat functions still live in the game's own
// startup module. Its short export names can move with every build.
// Identify the battle tables first, then check the campaign functions
// as a group. Picking the first available name for each job is
// risky. On build 27545097 the old soldier class name now holds armour
// settings. The old health bar settings name also points at a function.
// Keep the translations here, in a private view of the module. Other
// mods and the game still see the original exports.
export function gameBindings(api,m){
  // These two builds share all three battle tables. A successful wildlife
  // spawn tells us nothing about whether we can place an outpost. In
  // 27749666 TE became a settings object. Calling it used to disable the
  // whole Hive the first time a saved outbreak needed its missing sites.
  // Check the land search, territory, camps, map cache and dossier list
  // together before registering anything. This also works when a cached
  // page gives us no startup filename to identify the build.
  const menus=m.DO?.wildDog&&m.hE?.prototype?.update&&m.AB?.corvette
  const campaignReady=(rows,...functions)=>Array.isArray(rows)&&functions.every(f=>typeof f==='function')
  const steam27749666=menus&&campaignReady(m.Xv,m.TI,m.TP,m.U4,m.LX,m.VO)
  const steam27744807=menus&&campaignReady(m.Xr,m.TE,m.TL,m.U0,m.LT,m.VK)
  if(menus&&!steam27749666&&!steam27744807)
    throw Error('Voraxis Hive cannot identify the campaign and outpost functions on this Dropnauts build')
  // Build 27638004 changed these names when the game added native
  // pathfinding. Both pathfinders use the same wildlife and unit tables.
  // Test the tables themselves so changing the Gameplay setting, or the
  // worker falling back mid-battle, never changes which hooks we install.
  const steam27638004=m.AU?.wildDog&&m.i5?.prototype?.update&&m.XH?.corvette
  // Steam build 27560714 moved these exports again. For example, zH
  // still exists but no longer contains the wildlife definitions. Check
  // the table, soldier update and corvette together before choosing a
  // full set of names. This also keeps the previous Steam builds usable.
  const steam27560714=m.zI?.wildDog&&m.hS?.prototype?.update&&m.W3?.corvette
  const dec20=m.zH?.wildDog && m.hP?.prototype?.update && m.W2?.corvette
  const dec19=m.zs?.wildDog && m.hM?.prototype?.update && m.VK?.corvette
  const hooks=menus?{
    za:m.DO,hL:m.hE,hM:m.jb,pT:m.rV,pu:m.rB,oK:m.qO,gT:m.ib,iq:m.jP,
    UW:m.AB,jP:m.lp,e1:m.eE,
    ...(steam27749666?{
      Oa:m.TP,O9:m.TI,Rb:m.Xv,retireCamp:m.U4,retireStaging:m.LX,refreshPlanet:m.VO
    }:{
      Oa:m.TL,O9:m.TE,Rb:m.Xr,retireCamp:m.U0,retireStaging:m.LT,refreshPlanet:m.VK
    })
  }:steam27638004?{
    za:m.AU,hL:m.i5,hM:m.i6,pT:m.qr,pu:m.q2,oK:m.pi,gT:m.hd,iq:m.iM,
    UW:m.XH,Oa:m.Ql,O9:m.Qe,Rb:m.TK,jP:m.kh,e1:m.e5,
    retireCamp:m.QC,retireStaging:m.IF,refreshPlanet:m.S8
  }:steam27560714?{
    za:m.zI,hL:m.hS,hM:m.hT,pT:m.q0,pu:m.pD,oK:m.oT,gT:m.g_,iq:m.ix,
    UW:m.W3,Oa:m.O$,O9:m.OV,Rb:m.Sf,jP:m.jZ,
    retireCamp:m.Ph,retireStaging:m.Hl,refreshPlanet:m.QO
  }:dec20?{
    za:m.zH,hL:m.hP,hM:m.hQ,pT:m.p$,pu:m.pC,oK:m.oS,gT:m.gX,iq:m.iu,
    UW:m.W2,Oa:m.O_,O9:m.OU,Rb:m.Se,jP:m.jW,
    retireCamp:m.Pg,retireStaging:m.Hk,refreshPlanet:m.QN
  }:dec19?{
    za:m.zs,hL:m.hM,hM:m.hN,pT:m.pV,pu:m.pw,oK:m.oM,gT:m.gU,
    UW:m.VK,Oa:m.OJ,O9:m.OD,Rb:m.RW,jP:m.jR,
    retireCamp:m['O$'],retireStaging:m.H3,refreshPlanet:m.Qw
  }:{}
  // The combat code uses oK for shields. The health bar code also uses
  // oK, but for display preferences. Keep their inputs separate so a
  // shield hook can never overwrite a player's choice of visible bars.
  const hiveHud=menus?{oK:m.qM,ii:m.jG,ig:m.jE,g4:m.gN,g5:m.gO,gY:m.ig}:
    steam27638004?{oK:m.pg,ii:m.iE,ig:m.iC,g4:m.gd,g5:m.ge,gY:m.hh}:
    steam27560714?{oK:m.oR,ii:m.ip,ig:m.im,g4:m.g7,g5:m.g8,gY:m.h2}:
    dec20?{oK:m.oQ,ii:m.il,ig:m.ij,g4:m.g7,g5:m.g8,gY:m.g$}:m
  return {...m,...hooks,hiveHud,eT:api.getTable?.('WEAPONS')??(menus?m.fo:steam27638004?m.eX:m.eT),
    jP:api.getTable?.('FACTIONS')??hooks.jP??m.jP}
}

// The game rewrites both labels when a setting changes. Keep its numeric
// controls untouched and show the additional campaign faction separately.
function showGalaxyEntry(){
  if(!document.head||document.getElementById('voraxis-galaxy'))return
  const style=document.createElement('style')
  style.id='voraxis-galaxy'

  // CSS adds the label again whenever the menu rebuilds. The three choices
  // still set the base power count. Section 10 adds the Hive to the war.
  style.textContent=`
    .m-gx #gx-sum::after {
      content:" + Voraxis Hive";
      color:#d7a5ff;
    }
    .m-gxrows .m-gxr:has(> #gxv-factions)::after {
      content:"Voraxis Hive is included in addition to the selected powers.";
      grid-column:1 / -1;
      font:400 var(--fs-small) var(--font-body);
      color:#d7a5ff;
      border-left:2px solid #bb72ef;
      background:rgba(169,91,216,.09);
      padding:5px 9px;
      margin-bottom:5px;
    }`
  document.head.append(style)
}

// Wildlife sends damage without a body zone. Dropnauts can magnify that
// hit and then roll a headshot. In our first test an eight-point quill
// took 74 HP. Use the same torso rule as army quills so a head hit can
// never get a bonus. Armour, bleeding and difficulty still belong to the
// game. Preserve the original receiver and every other kind of damage.
// Dropnauts subtracts AP from armour before calculating soak and deflection.
// Against 14 torso armour a quill leaves four points and a horn leaves zero.
// Passing AP along with the hit keeps shields, difficulty and wounds in the
// game's damage pipeline. Subtracting HP here would skip all three.
const piercing={vxSpine:{ap:10},vxSiege:{ap:14}}
let combatRules
const atlasPower='mod:local.deeprefit:vanguard'
const shieldBypass={quill:.25,horns:.5,charge:.75,acid:.5}

// Atlas spends shield charge inside absorb, after armour and difficulty.
// Count the charge it spent and any overflow once. For example, a 20 point
// quill sends 5 to health and 15 to shields. If only 3 charge remains,
// the original 17 overflow already exceeds 5, so nothing needs changing.
// Returning the result through absorb keeps wounds, infection and death
// in the game's hands. Only intercept this hit, since Beyond Mk III can
// rebind the combat rules when a mission starts.
function resolveHiveHit(unit,damage,args,attack){
  const rate=shieldBypass[attack],absorb=combatRules?.absorb
  if(!rate||unit.armour!==7||typeof absorb!=='function')return damage.apply(unit,args)
  combatRules.absorb=function(target,amount,source,game,hit){
    if(target!==unit||source!==args[1])return absorb.apply(this,arguments)
    const pack=target[atlasPower],before=pack?.charge
    const overflow=absorb.apply(this,arguments)
    if(!Number.isFinite(before)||pack.charge>=before)return overflow
    const spent=before-pack.charge
    const bypass=Math.max(0,(overflow+spent)*rate-overflow)
    pack.charge+=bypass
    if(amount>0)hit.soak=Math.max(0,(hit.soak??1)-bypass/amount)
    return overflow+bypass
  }
  try{return damage.apply(unit,args)}
  finally{combatRules.absorb=absorb}
}
// Vehicle damage reads the attacker's weapon directly. Set it at spawn
// and when restoring wildlife, before even the first charge can land.
function armCreature(a){
  a.faction=hiveKey
  if(piercing[caste(a)])a.w=piercing[caste(a)]
}
const guarded=new WeakSet()
function guardHiveHits(unit){
  if(guarded.has(unit)||typeof unit.damage!=='function')return
  const damage=unit.damage
  unit.damage=function(...args){
    const [,source,game,options]=args
    if(caste(source)==='vxSpine' && game?.squad?.includes(this)){
      // Wildlife can attack before our first update after a spawn or reload.
      // Check once more here so that first shot follows the same rule.
      if(distance(source,this)>quillReach(game,source,this))return
      // Wildlife bites normally leave no firing time. Return Fire checks
      // lastShot so nearby soldiers can identify the shooter even when
      // armour absorbs the hit. Hold Fire still belongs to the player.
      source.lastShot=game.time
      args[3]={...options,zone:'torso',...piercing.vxSpine}
    }else if(caste(source)==='vxSiege'){
      // Preserve the native body zone for both a normal hit and a charge.
      args[3]={...options,...piercing.vxSiege}
    }
    // Armour can absorb a hit completely. Compare health after the game
    // resolves damage so a blocked quill never sends a soldier to the ward.
    // Wildlife carries a species key. Converted army units carry a faction.
    // A medic can patch a soldier between two hits in one frame. Account
    // for that gain before taking the next damage reading, or a large hit
    // could hide the healing. Sample again afterward so damage stays intact.
    const reading=fieldHealth.get(this)
    const sample=reading?.site===game?.site?reading:null
    if(sample)measureRecovery(this,sample)
    const before=this.hp
    const attack=options?.vxAttack??(caste(source)==='vxSpine'?'quill':
      caste(source)==='vxSiege'?(source.def?.vxRush?'charge':'horns'):null)
    const result=resolveHiveHit(this,damage,args,attack)
    if(sample)sample.hp=this.hp
    if(this.hp<before&&!this.dead&&this.id!=null&&game?.squad?.includes(this)&&
       (attack==='acid'||Object.hasOwn(types,caste(source))||source?.faction===hiveKey)){
      const h=ledger(game.campaign)
      if(h){
        const cases=h.infections??={}
        if(!cases[this.id]){
          cases[this.id]={name:this.name}
          game.alert?.(this.name+' • Voraxis infection. Extract for treatment.','warn',5)
        }
      }
    }
    return result
  }
  guarded.add(unit)
}

// Store health readings by soldier object. Restoring a save creates new
// soldiers, so no old reading can be mistaken for a heal in a new mission.
// Ignore equipment changes, revivals and treatment aboard the ship.
const fieldHealth=new WeakMap()
function measureRecovery(u,sample){
  if(sample.engaged&&active(u)&&!u.downed&&sample.hp>0&&
     u.maxHp===sample.max&&u.hp>sample.hp){
    u.hp=sample.hp+(u.hp-sample.hp)*.5
  }
  sample.hp=u.hp
  sample.max=u.maxHp
}

// Save only timers and squad IDs. Saving the queen object here would also
// save her target and potentially the whole battlefield. A second splash
// renews the coating without stacking damage or postponing the next tick.
function coatWithAcid(g,state,u){
  if(u.id==null||u.downed)return
  const burns=state.burns??={}
  const burn=burns[u.id]??={next:1}
  burn.left=8
  const pack=u[atlasPower]
  if(u.armour===7&&pack)pack.wait=Math.max(pack.wait,5)
  g.alert?.(u.name+' • Acid burn • 8s','warn',2)
}

function fieldEffects(g,state,stage,queen,dt){
  const squad=g.squad||[]
  if(stage!==3){
    delete state.burns
    for(const u of squad)fieldHealth.delete(u)
    return
  }
  const recent=t=>t>0&&t<=g.time&&g.time-t<10
  const engaged=squad.some(u=>active(u)&&(recent(u.lastShot)||recent(u.lastHit)||state.burns?.[u.id]))
  for(const u of squad){
    if(!active(u)||u.downed||u.hp<=0){
      fieldHealth.delete(u)
      if(state.burns)delete state.burns[u.id]
      continue
    }
    const previous=fieldHealth.get(u)
    const sample=previous&&previous.site===g.site&&previous.serial===state.serial?
      previous:{site:g.site,serial:state.serial}
    sample.engaged=engaged
    measureRecovery(u,sample)
    fieldHealth.set(u,sample)
    const burn=state.burns?.[u.id]
    if(!burn)continue
    // Keep the Atlas timer paused even if armour deflects a tick. After
    // the last tick the suit handles its own normal five-second delay.
    const pack=u[atlasPower]
    if(u.armour===7&&pack)pack.wait=Math.max(pack.wait,5)
    burn.next-=Math.min(dt,burn.left)
    burn.left-=dt
    // A slow frame at 4x may span more than one second. Deliver every
    // elapsed tick through the same armour and shield rules as a spit.
    while(burn.next<=1e-7&&active(u)&&!u.downed&&u.hp>0){
      burn.next+=1
      u.damage(16,queen,g,{zone:'torso',ap:14,vxAttack:'acid'})
      g.fx?.flash?.(u.pos.x,(u.pos.y??0)+1,u.pos.z,.6,0x99ff33)
    }
    if(burn.left<=1e-7||u.dead||u.downed)delete state.burns[u.id]
  }
}

// Seeing a tile and acquiring a target use two different distances.
// The map reveals 44 × 0.65 = 28.6 metres in poor visibility, but a rifle
// can acquire a target at only 32 × 0.65 = 20.8 metres. Using the larger
// circle lets a Spinecaster stop in a strip where rifles cannot reply.
// Scale the rifle range directly. Check the actual fog tile too, since the game
// refreshes those tiles only four times a second. This last check belongs
// only to fights against the player. Two AI armies can fight off screen.
function quillReach(g,a,target){
  if(g.squad?.includes(target)&&g.fog?.seen?.(a.pos.x,a.pos.z)===false)return -1
  return types.vxSpine[6]*Math.min(1,g.fog?.sightK??1)
}

// 3. Giving each species its own rules
// gameBindings finds the game's wildlife table. We call it species
// here. Start with the wild dog's chase and attack rules, then
// replace the fields that differ for each creature.
// Wildlife can steer toward a target while waiting for a route. In a
// large wave almost every animal asks in the first quarter second. Once
// the worker falls behind, the game finishes those searches on the main
// thread. Spread the first requests across the approach instead. The
// animals all spawn together and still think, turn and collide normally.
//
// The pane, repath and _pq fields are private to this build. Only use
// them on a known layout. Never change the game's navigation functions.
// A clear shot through a window doesn't mean a body fits through it.
// Use the game's clearance test and leave weighted ground to its search.
function clearSegment(pane,p,end){
  return pane.walkable(p,end)&&(!pane.fcost||pane.fcSeg?.(p,end)===0)
}
function paceScout(a,nav,squad,index){
  if(a.repath!==0||a._pq!==null||a._pl!==false||a.path||a.state!=='graze')return
  const p=a.pos,pane=nav.paneAt?.(p.x,p.z)
  if(!pane||typeof pane.walkable!=='function')return
  // Predict the nearest squad member only to check the ground ahead.
  // Wildlife still selects the actual target on its own first decision.
  let nearest=null,best=Infinity
  for(const u of squad){
    const dx=u.pos.x-p.x,dz=u.pos.z-p.z,d=dx*dx+dz*dz
    if(d<best){best=d;nearest=u.pos}
  }
  if(!nearest||best<=36||pane!==nav.paneAt(nearest.x,nearest.z))return
  // 13 visits every one of the 32 slots before repeating. Consecutive
  // animals and the four spawn directions get different times without
  // borrowing a random draw from the campaign. Check up to the furthest
  // point a Warrior-boosted scout could reach before the request is due.
  const wait=(1+(index*13%32))/24
  const f=Math.min(1,(wait*types.vxSkitter[3]*1.18+1)/Math.sqrt(best))
  const end={x:p.x+(nearest.x-p.x)*f,z:p.z+(nearest.z-p.z)*f}
  if(clearSegment(pane,p,end))a.repath=wait
}

// For a straight chase, check the route just before the next search.
// Also handle a first deferral when a native search has already begun.
// A blocked animal, a moving destination on a pending request or a trip
// between map sections stays with the normal pathfinder. Each animal
// owns its waypoint array because the game removes waypoints as it moves.
function directChase(a,nav,dt=0){
  const q=a._pq,waiting=q?.wait===true
  if(a.state!=='chase'||a._pl||!(a.repath>0)||!active(a.target))return false
  const {x,z}=a.target.pos,p=a.pos
  if(waiting){
    if(q.n!==1||x!==q.tx||z!==q.tz)return false
  }else if(!(dt>0&&dt<=.1&&a.repath<=dt+1e-6&&a.think>dt&&
             a._pl===false&&(q===null||q?.wait===false)&&Number.isInteger(a.id)))return false
  const dx=p.x-x,dz=p.z-z
  if(dx*dx+dz*dz<=36)return false
  const pane=nav.paneAt?.(p.x,p.z)
  if(!pane||pane!==nav.paneAt(x,z)||typeof pane.walkable!=='function'||
     !Number.isFinite(pane.minX)||!Number.isFinite(pane.minZ))return false
  const end={x:pane.minX+Math.floor(x-pane.minX)+.5,z:pane.minZ+Math.floor(z-pane.minZ)+.5}
  if(!clearSegment(pane,p,end))return false
  a.path=[end]
  if(waiting){
    q.wait=false
    q.no=0
  }else{
    // Stay inside wildlife's normal 1.2–1.8 second refresh interval.
    // Use the animal's stable identity so the next checks stay spread out.
    a.repath+=1.2+.6*((a.id*17)%31)/31
  }
  return true
}

// The native unit HUD already draws faction soldiers, including the ones
// section 15 dresses as Voraxis. Wildlife lives in a different list. Give
// it the same bar rules here without adding animals to the soldier list
// or attaching two transparent Three.js objects to every single creature.
//
// The HUD callback is documented. The painter, chip (recent damage), hover
// and palette helpers are private exports of the Windows build above.
// gameBindings keeps the original display settings separate from combat.
// A future build with different exports can still draw a simple strip.
function creatureBars(raw={}){
  const native=raw.oK?.bars&&raw.ii?.foe&&typeof raw.g4==='function'&&typeof raw.g5==='function'
  const point={x:0,y:0,z:0},pixel={},hurt=[]
  function draw(ctx,g,world){
    if(!g.pr?.worldToScreen||!world||world.game!==g||!g.site)return
    const always=native&&raw.oK.bars==='always'
    const width=globalThis.innerWidth??Infinity,height=globalThis.innerHeight??Infinity
    let dense=!!(raw.ig?.on&&raw.ig.game===g&&raw.ig.denseFoe),count=0
    hurt.length=0
    // The game counts on-screen enemies to suppress recent-hit clutter
    // above 60. Count visible Hive creatures too. After the 61st, healthy
    // bugs no longer need a screen projection. Always still hides full HP.
    function consider(a,root){
      if(!root?.visible||!a.alive||a.dead||a.hidden||!(a.hp>0))return
      const max=a.maxHp??a.def?.hp
      const damaged=a.hp<max
      if(!damaged&&(always||dense))return
      const pos=root.position
      point.x=pos.x
      point.y=pos.y+Math.max(2.2,2.2*root.scale.y)
      point.z=pos.z
      const p=g.pr.worldToScreen(point,undefined,pixel)
      const x=Math.round(p.x),y=Math.round(p.y)
      if(x < -20||y < -20||x>width+20||y>height+20)return
      if(++count>60)dense=true
      if(damaged)hurt.push(a,x,y,a.hp/max)
    }
    for(const a of world.list){
      if(a.sp!==skitterId&&!castes.has(a.sp))continue
      consider(a,a.slot?.root)
    }
    // Skyreavers already use the game's drone HUD.
    if(!hurt.length)return
    ctx.save()
    for(let i=0;i<hurt.length;i+=4){
      const a=hurt[i],x=hurt[i+1],y=hurt[i+2],fraction=hurt[i+3]
      const recent=!dense&&a.lastHit!=null&&g.time-a.lastHit<5
      if(!always&&!a.selected&&!a.downed&&fraction>=.35&&!recent){
        const hover=native?raw.g5(g,x,y):g.mouse&&Math.abs(g.mouse.x-x)<26&&Math.abs(g.mouse.y-y)<26
        if(!hover&&!g.selected?.some?.(unit=>unit.target===a))continue
      }
      if(native){
        const chip=typeof raw.gY==='function'?raw.gY(a,fraction):0
        raw.g4(ctx,x,y-10,fraction,raw.ii.foe,16,{low:false,chip})
      }else{
        ctx.fillStyle='#151b20'
        ctx.fillRect(x-9,y-11,18,4)
        ctx.fillStyle='#c56d65'
        ctx.fillRect(x-8,y-10,Math.max(1,Math.round(16*fraction)),2)
      }
    }
    ctx.restore()
    hurt.length=0
  }
  return draw
}


export function install(api,species,T,wildlife,vehicles=()=>[],campaign=null,spawnDrone=null,drawBars=creatureBars()) {
  if(species?.wildDog?.temper!=='hostile'||!Object.isExtensible(species)||!T.ag||!T.J)
    throw Error('Voraxis Hive needs compatible wildlife and rendering modules')
  const boosted={}, definitions={}

  // The brackets unpack a row from section 1. The three speed values cover
  // walking, trotting and running. A Spinecaster's long reach lets it attack
  // from a distance using the game's usual line-of-sight check.
  for(const [id,[name,hp,armour,run,damage,bite,reach,size]] of Object.entries(types)){
    const def=species[speciesId(id)]=definitions[id]={...species.wildDog,name,hp,armour,damage,bite,reach,
      speed:[1.1,run*.65,run],h:.94*size,stride:1.15*size,sight:70,pool:size*1.3}

    // Make the Warrior bonus once. Switching between two definitions avoids
    // multiplying the same bonus again on every update.
    boosted[id]={...def,speed:[1.2,run*.75,run*1.18],bite:bite*.8}
  }
  for(const id of ['vxCore',...airCastes]){
    definitions[id].speed=[0,0,0]
    definitions[id].sight=0
  }
  const rush={...definitions.vxSiege,speed:[1,3,12],damage:44,vxRush:true}
  // The saved role identifies the real queen even when several mothers
  // share one battlefield. Give her a separate definition so a guard or
  // army carrier never inherits the Hive World title or crown.
  const hiveQueen={...definitions.vxMother,name:bossName({stage:3}),hp:hiveQueenHp}
  // Native "home" movement uses the walking speed and follows the nav grid.
  // Give retreating mothers their running speed without making them faster
  // when they advance. Only the crowned mother's defensive bite hits for 32.
  const retreat=new Map([definitions.vxMother,hiveQueen,definitions.vxGuard,boosted.vxGuard]
    .map(def=>[def,{...def,speed:[def.speed[2],...def.speed.slice(1)]}]))
  const cornered={...hiveQueen,damage:32}
  function moveTo(a,goal){
    a.think=.5
    a.target=null
    if(!goal){
      a.state='alert'
      a.path=null
      a.v=0
      return
    }
    if(a.state!=='home'||Math.hypot(goal.x-a.tx,goal.z-a.tz)>3){
      a.path=null
      a.repath=0
    }
    a.state='home'
    a.tx=goal.x
    a.tz=goal.z
  }
  function markQueen(a,colony){
    a.vxSerial=colony.serial
    a.vxCrowned=colony.stage===3
    a.def=a.vxCrowned?hiveQueen:definitions.vxMother
    a.name=a.def.name
  }
  const brace={...definitions.vxSiege,speed:[1,2,.1]}
  const quills=new WeakMap()
  // Wildlife takes its damage from the current behaviour. A Behemoth
  // switches to another definition when charging, so changing only its
  // starting bite would lose the bonus. Cache each variation once and
  // always start from the original. Never edit the shared species table.
  const attacks=new WeakMap()
  function attack(base,power){
    if(power===1)return base
    if(!attacks.has(base))attacks.set(base,new Map())
    const variants=attacks.get(base)
    if(!variants.has(power))variants.set(power,{...base,damage:base.damage*power})
    return variants.get(power)
  }
  // Only the creation paths pass fresh=true. On load, the game gives
  // us the saved HP and the original species maximum. Rebuild the bar
  // from the base stats without awarding the health bonus a second time.
  function prepareMob(a,c,stage=0,fresh=false){
    armCreature(a)
    const sp=caste(a)
    if(sp==='vxCore'||airCastes.includes(sp)||sp==='vxMother'&&a.role?.includes?.('-boss-'))return
    const power=mobPower(c)
    if(a.vxPower===power&&a.vxGuardStage===stage)return
    a.vxPower=power
    a.vxGuardStage=stage
    const base=guardHealth(sp,stage)??types[sp][1]
    a.maxHp=Math.round(base*power)
    a.hp=fresh?a.maxHp:Math.min(a.hp,a.maxHp)
    a.def=attack(definitions[sp],power)
    if(sp==='vxSpine')quills.delete(a)
  }
  // This state belongs to the current mission. Defaults come first so a
  // saved mission can overwrite them and older saves can omit newer fields.
  let state
  function reset(data){
    state={elapsed:0,wave:0,retry:0,hatch:hatchSeconds,charge:0,...data}
    // Elapsed time and the next spawn deadline share one clock. Scale
    // both together on old saves so a half-finished wave stays halfway
    // through its wait. Never repeat this conversion on a later reload.
    if(data&&!data.fastTimers){
      state.elapsed/=2
      state.retry/=2
      if(data.hatch!=null)state.hatch/=2
    }
    state.fastTimers=true
  }
  reset()
  const save=()=>({...state})

  // 4. Special attacks and squad bonuses
  // Only count active Hive creatures. A frozen animal belongs to an area
  // the game has stopped simulating for now.
  const hive=[]
  function fight(g,w,dt,canSpawn,stage,leader,queen,swarmPower){
    fieldEffects(g,state,stage,queen,dt)
    // Acid can drop a soldier during fieldEffects. Only make a fresh
    // target list if a mother actually needs to pick a threat this tick.
    let threats
    const closest=a=>(threats??=(g.squad||[]).filter(active))
      .reduce((best,u)=>!best||distance(a,u)<distance(a,best)?u:best,null)
    const intruder=queen&&closest(queen)
    // Skyreavers fly under the drone controller. The other creatures
    // live in the wildlife list, which also contains stationary defences.
    // Resolve the queen first, regardless of spawn order. Her saved
    // digestion timer belongs to the assault, just like the nest.
    if(queen&&queen.vxSerial===state.serial&&queen.role===bossRole(state)){
      regenerate(queen,dt)
      feed(g,queen,caste(queen),state.defense??={},dt,canSpawn&&intruder?hive:[])
    }
    for(const a of g.drones||[])if(caste(a)==='vxSkyreaver'&&!a.frozen&&!a.dead){
      regenerate(a,dt)
      feed(g,a,caste(a),a,dt,hive)
    }
    // Hundreds of Skitterlings share just two bite speeds. Pick the
    // definitions once per update, then keep each animal's own health,
    // Warrior distance and native targeting. They have no feeding rule.
    const normal=attack(definitions.vxSkitter,swarmPower)
    const faster=attack(boosted.vxSkitter,swarmPower)
    for(const a of hive){
      if(a.leaving||!a.alive||a.dead)continue
      if(a.sp===skitterId){
        if(a.hp<a.maxHp)regenerate(a,dt)
        if(leader){
          const dx=a.pos.x-leader.pos.x,dz=a.pos.z-leader.pos.z
          a.def=dx*dx+dz*dz<24*24?faster:normal
        }else a.def=normal
        if(a._pq?.wait||a.repath>0&&a.repath<=dt+1e-6)directChase(a,g.nav,dt)
        continue
      }
      const power=a.vxPower??1
      if(a!==queen&&caste(a)!=='vxCore'&&!airCastes.includes(caste(a))){
        regenerate(a,dt)
        feed(g,a,caste(a),a.vxSerial!=null?(state.defense??={}):a,dt,hive)
      }
      if(caste(a)==='vxGuard'&&intruder&&distance(a,queen)<24){
        // Intercept the closest threat. Stay between it and the queen
        // instead of following a decoy halfway across the battlefield.
        const d=distance(queen,intruder)
        const base=a!==leader&&distance(a,leader)<24?boosted.vxGuard:definitions.vxGuard
        a.think=.5
        if(d<=11){
          a.def=attack(base,power)
          a.state='chase'
          a.target=intruder
        }else{
          a.def=attack(retreat.get(base),power)
          const x=(intruder.pos.x-queen.pos.x)/d,z=(intruder.pos.z-queen.pos.z)/d
          const side=a===leader?2:-2
          const goal={x:queen.pos.x+8*x-side*z,z:queen.pos.z+8*z+side*x}
          moveTo(a,Math.hypot(goal.x-a.pos.x,goal.z-a.pos.z)>1?goal:null)
        }
        continue
      }
      if(caste(a)==='vxCore'||airCastes.includes(caste(a))){
        a.think=3600
        a.path=a.target=null
        a.state='graze'
        a.v=0
      }else if(caste(a)==='vxSiege'){
        // Use native chase movement so even a rushing beast respects collision.

        // Keep lowering the distance limit as we find closer vehicles.
        // los checks for a clear line of sight before we switch targets.
        let closest=18
        for(const v of vehicles(g)){
          if(!active(v)||typeof v.damage!=='function')continue
          const d=distance(a,v)
          if(d<closest && g.nav.los(a.pos.x,a.pos.z,v.pos.x,v.pos.z)){
            closest=d
            a.target=v
            a.state='chase'
          }
        }

        // Count down from 11 seconds. The first second is a warning, the next
        // two are the rush, and the last eight let the squad regroup.
        state.charge=Math.max(0,state.charge-dt)
        if(!state.charge && active(a.target)){
          const d=distance(a,a.target)
          if(d>8 && d<27 && g.nav.los(a.pos.x,a.pos.z,a.target.pos.x,a.target.pos.z)){
            state.charge=11
            g.alert?.('Behemoth charging!','warn',2)
          }
        }
        a.def=attack(state.charge>10?brace:state.charge>8?rush:definitions.vxSiege,power)
      } else if(caste(a)==='vxMother'){
        const t=closest(a),base=a.vxCrowned?hiveQueen:definitions.vxMother
        a.def=attack(base,power)
        const memory=a.vxSerial!=null?(state.defense??={}):(a.vxDefense??={})
        // Only the crowned queen spits. Use the same visibility check
        // as quills for the initial splash. Inside biting distance
        // she has to choose her jaws instead of stacking both attacks.
        if(a.vxCrowned&&!a.leaving&&t&&g.squad.includes(t)){
          memory.acid=Math.max(0,(memory.acid??3)-dt)
          const d=distance(a,t)
          if(!memory.acid&&d>base.reach&&d<=quillReach(g,a,t)&&
             g.nav.los(a.pos.x,a.pos.z,t.pos.x,t.pos.z)&&typeof t.damage==='function'){
            memory.acid=6
            a.lastShot=g.time
            g.fx?.flash?.(a.pos.x,(a.pos.y??0)+2,a.pos.z,1.5,0x99ff33)
            g.fx?.flash?.(t.pos.x,(t.pos.y??0)+1,t.pos.z,1,0x99ff33)
            coatWithAcid(g,state,t)
          }
        }
        const plan=t&&broodPlan(a,t,memory,hive,dt)
        if(plan){
          a.think=.5
          // Let the game's bite routine handle contact, including armour
          // and line of sight. Move again as soon as the bite is on cooldown.
          if(plan.close&&a.bite<=0&&g.nav.los(a.pos.x,a.pos.z,t.pos.x,t.pos.z)){
            if(a.vxCrowned)a.def=cornered
            a.state='chase'
            a.target=t
          }else{
            a.bite=Math.max(0,(a.bite||0)-dt)
            if(!plan.advance)a.def=attack(retreat.get(base),power)
            moveTo(a,plan.goal)
          }
        }
        // A garrison mother guards a numbered slot. Hatching extra guards
        // would make the displayed head count misleading.
        if(a.role?.startsWith?.('vxPost-')||!canSpawn)continue
        const interval=plan?.interval??hatchSeconds
        state.hatch=Math.min(state.hatch,interval)-dt
        if(plan?.alarm||state.hatch<=0){
          state.hatch=interval

          // Count the live list again so another hatch this tick already
          // occupies room. This limit controls births, never scout waves.
          const copies=mobScale(g.campaign)
          const room=42*copies-w.W.list.filter(b=>b.alive&&caste(b)==='vxSkitter').length
          if(room>0){
            const born=w.W.spawnAround(speciesId('vxSkitter'),a.pos.x,a.pos.z,Math.min(hatchCount*copies,room),{role:'enc',spread:7})
            for(const child of born)prepareMob(child,g.campaign,0,true)
            g.invalidateTargets?.()
          }
        }
      } else if(a!==leader){

        // A nearby Warrior shortens the attack delay by 20%. Once the Warrior
        // dies or moves out of range, the next update restores the usual stats.
        const nearby=leader&&distance(a,leader)<24
        a.def=attack(nearby?boosted[caste(a)]:definitions[caste(a)],power)
        if(caste(a)==='vxSpine'){
          // Wildlife reads reach to decide whether to stop or chase. A getter
          // checks sight at that instant, even when the target just changed.
          // Keep a pair of definitions per animal so the Warrior can still
          // change its attack speed without sharing one shooter's visibility.
          let pair=quills.get(a)
          if(!pair){
            pair=[definitions.vxSpine,boosted.vxSpine].map(base=>({
              ...attack(base,power),get reach(){return quillReach(g,a,a.target)}
            }))
            quills.set(a,pair)
          }
          a.def=pair[nearby?1:0]
        }
      }
    }
  }

  // 5. Running encounters and resuming saves
  // Dropnauts calls these functions by name. A site save stores our data
  // under the registered system name. A live save passes it back directly.
  //
  // A new FOB gets one chance to build before the Hive responds. Store the
  // deadline on the infestation, indexed by landing site. The encounter's
  // own state is reset when an outpost regrows or the boss unlocks. Keeping
  // the deadline there would accidentally give the same base another turn.
  // Campaign seconds also keep passing while the player visits another site.
  // Zero means the opportunity is spent. A missing key means a first visit.
  function preparing(g,colony,landed){
    const site=g.site, now=g.campaign?.time
    if(!colony||!outdoor(g)||!Number.isFinite(now))return false
    // A flag changes a FOB into a permanent outpost immediately. Keep its
    // original clock running while the first colonists are in transit.
    // An established colony without a pending deadline gets no new delay.
    const founded=site.mode==='outpost'&&colony.fobReadyAt?.[site.id]>0
    if(site.mode!=='fob'&&!founded)return false
    const times=colony.fobReadyAt??={}
    const id=site.id
    if(!Object.hasOwn(times,id)){
      // Existing saves can already have a live garrison, a wounded queen or
      // a half-built fort. Never grant a ceasefire in the middle of a fight.
      // The lamps, barriers and initial job to clear the pad are part of
      // landing. The game creates that job before we see the first frame.
      const started=state.wave||state.post||state.elapsed||state.reliefLeft!=null||
        state.motherMax||state.replace||state.defense||
        g.fob?.structures?.some(s=>s.kind!=='clearLZ'&&!s.starter&&!s.dress&&!s.gov)
      if(started){times[id]=0;return false}
      // Loading the terrain can precede the first boot on the ground. Wait
      // for the squad before starting the clock or launching a sky patrol.
      if(!landed)return true
      times[id]=now+fobSetupTime
      g.alert?.('Voraxis • 10 minutes to fortify this FOB. Orbital raids remain active.','info',7)
    }
    if(times[id]>now)return true
    if(times[id]>0){
      times[id]=0
      // The normal five-second approach is included in the ten minutes.
      // Only advance an unlocked first wave. An occupied outpost still
      // requires its own spire and guards before the boss can appear.
      if(founded){
        // The first attack now uses the population of the new settlement.
        // Later packs follow its normal interval. No second setup period.
        state.baseDefence=true
        state.reliefLeft=0
      }else if(unlocked(colony)&&!state.wave)state.elapsed=schedules[colony.stage][0][0]
      g.alert?.('Voraxis • Setup time over. Hive defences active.','warn',5)
    }
    return false
  }

  // A kill is the only proof a defender died. A missing animal might
  // simply be unloaded. Give every defender a distinct saved role, so
  // returning to a partially cleared site restores only the missing living
  // defenders. The serial and rebuild number reject stale kill events.
  function defend(g,w,colony,n,squad,dt){
    const prefix=postRole(colony,n)
    if(state.post!==prefix){
      reset({serial:colony.serial,post:prefix,gate:colony.gate||0})
      g.alert?.(postLabel(n)+' • Destroy the spire and its guards.','warn',6)
    }
    if((state.elapsed+=dt)<Math.max(2.5,state.retry))return
    state.retry=state.elapsed+2.5
    const lost=colony.losses[n]||[]
    const living=new Set(w.W.list.filter(a=>a.alive).map(a=>a.role))
    if(!state.center){
      const p=squad[0].pos,nav=g.nav
      for(let i=0;i<16;i++){
        const cell=nav.nearestFree(p.x+24*Math.sin(i*2.4),p.z+24*Math.cos(i*2.4),4)
        if(!cell)continue
        const x=nav.minX+cell[0]+.5,z=nav.minZ+cell[1]+.5
        if(squad.some(u=>Math.hypot(x-u.pos.x,z-u.pos.z)<12))continue
        state.center={x,z}
        break
      }
    }
    if(!state.center)return
    const {x,z}=state.center
    let spawned=false
    garrisonSlots(colony.stage,g.campaign).forEach((sp,i)=>{
      const role=prefix+i
      if(lost.includes(i)||living.has(role))return
      for(const a of w.W.spawnAround(speciesId(sp),x,z,1,{role,spread:i?12:0})){
        prepareMob(a,g.campaign,colony.stage,true)
        spawned=true
      }
    })
    if(spawned)g.invalidateTargets?.()
  }
  // Try the same sixteen approaches for a relief pack and a boss wave.
  // A generator lets either caller try another direction when the wildlife
  // system rejects a whole pack, without placing it on top of a soldier.
  function* approaches(nav,squad,rotation){
    const p=squad[0].pos
    for(let i=0;i<16;i++){
      const angle=i*2.4+rotation
      const cell=nav.nearestFree(p.x+52*Math.sin(angle),p.z+52*Math.cos(angle),5)
      if(!cell)continue
      const x=nav.minX+cell[0]+.5,z=nav.minZ+cell[1]+.5
      if(squad.every(u=>Math.hypot(x-u.pos.x,z-u.pos.z)>=44))yield {x,z}
    }
  }

  // A single random patch of ground can send several animals to the same
  // free tile. A crowded wave then looks much smaller than it really is.
  // Walk a spiral around each approach, alternating between them inside
  // this one update. All four Riftclaws get a spot before the swarm fills
  // the remaining space. No new timer or delayed spawn queue is needed.
  function deployScouts(g,world,squad,pack){
    const nav=g.nav,fronts=[]
    for(const point of approaches(nav,squad,state.wave*2.1)){
      if(fronts.every(p=>Math.hypot(p.x-point.x,p.z-point.z)>=32))fronts.push(point)
      if(fronts.length===4)break
    }
    if(!fronts.length)return 0
    const occupied=new Set()
    for(const a of world.list)if(a.alive&&a.pos)
      occupied.add(Math.floor(a.pos.x-nav.minX)+','+Math.floor(a.pos.z-nav.minZ))

    // Square root spacing keeps the density steady as each ring grows.
    // The navigation grid can return the same nearby cell for two blocked
    // positions. Check its answer and keep trying, with a finite budget
    // even on a map where almost every tile is water or a building.
    // The seventh wave can reach a direction that the first wave still
    // occupies. Give the entire pack one search budget so the four lead
    // Riftclaws can look beyond the old crowd before the next ring fills.
    const stop=6*pack.reduce((sum,[,n])=>sum+n,0)
    let count=0,attempt=0,offsetX=0,offsetZ=0
    for(const [sp,n] of pack){
      const id=speciesId(sp)
      let placed=0
      while(placed<n&&attempt<stop){
        const front=fronts[attempt%fronts.length]
        // Each front tries the same spiral offset once. Compute that
        // offset just once per ring, including when a position is rejected.
        if(attempt%fronts.length===0){
          const step=attempt/fronts.length,angle=step*2.4,radius=Math.sqrt(step)*.85
          offsetX=radius*Math.sin(angle)
          offsetZ=radius*Math.cos(angle)
        }
        attempt++
        const cell=nav.nearestFree(front.x+offsetX,front.z+offsetZ,2)
        if(!cell)continue
        const key=cell[0]+','+cell[1]
        if(occupied.has(key))continue
        const x=nav.minX+cell[0]+.5,z=nav.minZ+cell[1]+.5
        let tooClose=false
        for(const u of squad){
          const dx=x-u.pos.x,dz=z-u.pos.z
          if(dx*dx+dz*dz<36*36){tooClose=true;break}
        }
        if(tooClose)continue
        // This is the game's wildlife constructor used by spawnAround.
        // We already chose a free cell, so avoid a second random offset.
        const animal=world.make(id,x,z,{role:'enc'})
        if(!animal)continue
        occupied.add(key)
        prepareMob(animal,g.campaign,0,true)
        if(id===skitterId)paceScout(animal,nav,squad,placed)
        placed++
        count++
      }
    }
    return count
  }

  // The longer comments here explain why two clocks exist. A player can
  // hold a cleared site under attack without losing credit for the spire.
  // The local clock travels with the site save and runs while troops are
  // exposed, including during pickup. Only the campaign can rebuild a post.
  function reinforce(g,w,colony,squad,dt,base=false){
    // Founding a settlement replaces the short extraction countdown. Roll
    // the next delay just once and save it with the site. Rolling on each
    // frame would make almost every attack arrive at the ten-minute mark.
    const pop=base?Math.floor(g.site.colony?.pop??g.fob?.colony?.pop??0):0
    const band=bandFor(pop),[low,high,scale]=pressure[band]
    const stream=kind=>hiveRandom(g,colony,kind,state.reliefCount??0)
    const interval=()=>base?low+Math.floor(stream('delay')()*(high-low+1)):120
    if(!!state.baseDefence!==base){
      state.baseDefence=base
      delete state.pendingRelief
      delete state.reliefLeft
    }
    // Carry the remaining fraction of the original roll across growth,
    // losses and reloads. Rebuilding housing can't restart the clock.
    if(base&&state.reliefLeft>0&&!state.pendingRelief&&band!==(state.band??0)){
      state.reliefLeft*=high/pressure[state.band??0][1]
    }
    state.band=band
    state.reliefLeft=(state.reliefLeft??interval())-dt
    if(state.reliefLeft>0)return
    state.reliefLeft=2.5
    // Limit living attackers so an unreachable pack cannot fill the map.
    // Use ordinary encounter roles. Their deaths cannot count as a second
    // garrison clear, and no pack can accidentally create a purge objective.
    const stage=colony.stage
    // Save the roll while waiting for room or clear ground. A retry should
    // not replace a rare brood assault with a different pack every 2.5 s.
    const copies=mobScale(g.campaign)
    const wave=state.pendingRelief??=rollRelief(stage,stream('wave'),pop,tuning(ledger(g.campaign),'packScale'),copies)
    const living=w.W.list.filter(a=>a.alive&&a.role==='enc'&&Object.hasOwn(types,caste(a))).length
    if(living+wave.size>Math.max(wave.size,2*copies*Math.round(reliefSizes[stage][1]*scale)))return

    // Separate the centres by at least 60 m. The first three directions
    // spiral around the squad. Near the map edge use whichever lanes fit.
    const fronts=[]
    for(const point of approaches(g.nav,squad,wave.angle)){
      if(fronts.every(p=>Math.hypot(p.x-point.x,p.z-point.z)>=60))fronts.push(point)
      if(fronts.length===(stage===3?3:2))break
    }
    if(!fronts.length)return
    let count=0
    for(const [sp,n] of Object.entries(wave.pack)){
      // Split each caste as evenly as possible. Carry failed placements
      // to the next lane so a blocked flank does not cancel the attack.
      let left=n
      for(let i=0;i<fronts.length&&left;i++){
        const {x,z}=fronts[i]
        const amount=Math.ceil(left/(fronts.length-i))
        for(const a of w.W.spawnAround(speciesId(sp),x,z,amount,{role:'enc',spread:11})){
          prepareMob(a,g.campaign,stage,true)
          left--
          count++
        }
      }
    }
    if(!count)return
    state.reliefCount=(state.reliefCount||0)+1
    state.reliefLeft=interval()
    delete state.pendingRelief
    g.invalidateTargets?.()
    g.alert?.('Voraxis '+wave.name+' • '+count+' inbound'+(base?' • Defend the settlement!':' • Outpost remains cleared.'),'warn',5)
  }
  const system={
    ...campaign,
    name:'hive',
    // The HUD reads the same deadline as combat. Drawing a frame must never
    // advance a clock, especially when the player pauses to place buildings.
    hud(ctx,g){
      drawBars(ctx,g,wildlife()?.W)
      const c=g.campaign
      const end=ledger(c)?.worlds[g.planet?.id]?.fobReadyAt?.[g.site?.id]
      if(!end||!outdoor(g)||end<=c.time)return
      const left=end-c.time
      const color=left<=60?'#ffb269':'#e8bdff'
      const x=Math.round(innerWidth/2),y=Math.round(innerHeight*.23)
      ctx.save()
      ctx.fillStyle='#131b24ed'
      ctx.fillRect(x-127,y,254,30)
      ctx.fillStyle=color
      ctx.fillRect(x-127,y+28,254*left/fobSetupTime,2)
      ctx.font='bold 13px monospace'
      ctx.textAlign='center'
      ctx.textBaseline='middle'
      ctx.fillText('VORAXIS  •  FORTIFY  '+clockText(left),x,y+14)
      ctx.restore()
    },
    airThreats(g,craft){return intercept(g,wildlife()?.W,craft)},
    restoreGame(c,saved){upgradeSites(c);upgradeWildlife(saved?.live?.ext)},
    siteLoaded(g,data){reset(data?.ext?.[system.name]);prepareFood(g)},
    liveRestore(g,data){reset(data);prepareFood(g)},
    snapshot:save,liveSnapshot:save,
    update(g,dt){
      prepareFood(g)
      const w=wildlife()
      if(!g.site||!g.scene||!g.nav||w?.W?.game!==g||!w.rigs)return

      // A rig draws all animals of one species. After a reload the old drawing
      // slots are stale. Clearing them asks the game to allocate fresh models.
      for(const id of Object.keys(types)){
        if(w.rigs.get(speciesId(id)) instanceof Brood)continue
        w.rigs.get(speciesId(id))?.dispose()
        w.rigs.set(speciesId(id),makeRig(g,T,id))
        for(const a of w.W.list)if(caste(a)===id)a.slot=null
      }
      if(!(dt>0))return
      const strategic=campaign && g.campaign?.systems?.length
      const colony=strategic && ledger(g.campaign)?.worlds[g.planet?.id]

      // A planet can be infected again. A new serial number starts fresh waves
      // even when the player returns to a site saved during an earlier outbreak.
      const base=g.site.mode==='outpost'
      // Regrowth elsewhere changes the boss gate, not the settlement's
      // defences. Only a new infection should restart a base's countdown.
      const changed=colony&&(state.serial!==colony.serial||!base&&state.gate!==(colony.gate||0))
      // Only active outposts block the assault. The clock for the
      // 3/6/9 waves must not run while the player fights the garrison.
      const locked=colony&&!unlocked(colony)
      const squad=g.squad?.filter(active)||[]
      const exposed=squad.length && g.L && !g.L.underground && !g.L.sealed && !g.waveLive
      const eligible=exposed && !base && !g.extracting
      if(changed){
        if(state.serial===colony.serial&&state.wave>0&&locked)
          g.alert?.('Broodmother locked again • Clear the remaining Voraxis outposts.','warn',7)
        reset({serial:colony.serial,gate:colony.gate||0})
      }
      const building=preparing(g,colony,eligible)
      if(!building)tendDefences(g,w,colony,spawnDrone)
      // Use the preparation pass to collect active creatures in the
      // original wildlife order. That preserves leadership and feeding
      // order without filtering and searching the entire swarm again.
      let mother=false,leader,queen
      hive.length=0
      const swarmPower=mobPower(g.campaign)
      for(const a of w.W.list){
        // Skitterlings have no stage-specific health or equipment. A
        // restored animal still passes through prepareMob exactly once.
        if(a.sp===skitterId&&a.vxPower===swarmPower&&a.faction===hiveKey){
          if(a.alive&&!a.frozen&&!a.hidden)hive.push(a)
          continue
        }
        const sp=caste(a)
        if(!Object.hasOwn(types,sp))continue
        const guard=colony&&(a.role?.startsWith?.('vxPost-')||(sp==='vxSiege'||locked&&sp==='vxMother')&&a.role==='enc')
        prepareMob(a,g.campaign,guard?colony.stage:0)
        if(sp==='vxMother' && a.alive && !a.leaving){
          // Wildlife saves the role string. Recover the colony number from it so
          // a restored Broodmother can still trigger the purge in section 13.
          if(colony && !locked && a.role===bossRole(colony)){
            mother=true
            markQueen(a,colony)
            // Wildlife restores current health, but rebuilds the maximum
            // from the species table. Restore only the bar's denominator.
            // Using the saved maximum also keeps a wounded boss wounded
            // if her planet advances a stage during this encounter.
            a.maxHp=state.motherMax??bossHp(colony)
          }
        }
        if(!a.alive||a.frozen||a.hidden)continue
        hive.push(a)
        if(!leader&&sp==='vxGuard')leader=a
        if(!queen&&a.vxCrowned&&!a.leaving)queen=a
      }
      for(const unit of squad)guardHiveHits(unit)
      fight(g,w,dt,!building && eligible && (!strategic||colony&&!locked),colony?.stage,leader,queen,swarmPower)
      hive.length=0
      if(building)return
      if(strategic&&!colony)return
      if(base){
        if(colony&&exposed&&g.site.status!=='lost')reinforce(g,w,colony,squad,dt,true)
        return
      }
      if(locked){
        const n=g.site[postField]
        if(n&&colony.cleared.includes(n)){
          if(exposed)reinforce(g,w,colony,squad,dt)
          return
        }
        if(!eligible)return
        if(n)defend(g,w,colony,n,squad,dt)
        else if(!state.warned){
          state.warned=true
          g.alert?.(bossName(colony)+' locked • '+colony.cleared.length+'/'+required(colony)+' cleared. Choose a Voraxis Outpost in Site List.','info',8)
        }
        return
      }
      if(colony&&state.post)reset({serial:colony.serial,gate:colony.gate||0})

      // Remember the final wave across saves. If the objective vanishes
      // while the assault is still unlocked, retry only the queen.
      const plan=colony?schedules[colony.stage]:waves
      if(colony&&!state.finalWave&&(mother||state.motherMax||state.replace))
        state.finalWave=state.wave+(state.replace&&!mother?1:0)
      const total=state.finalWave||plan.length
      if(colony&&state.wave===total&&!mother){
        // A missing objective would make the planet impossible to purge.
        // Retry just the queen after 7.5 seconds, without a second Behemoth.
        state.wave=total-1
        state.retry=state.elapsed+7.5
        state.replace=true
      }
      if(!eligible||state.wave>=total)return
      const wave=state.replace?waves[2]:plan[state.wave]
      const due=state.replace?state.retry:wave[0]
      if((state.elapsed+=dt)<Math.max(due,state.retry))return
      state.retry=state.elapsed+2.5

      // Scouts use several approaches together. The smaller packs keep
      // trying one direction at a time until a placement succeeds.
      let count=0
      const copies=mobScale(g.campaign)
      if(wave[3]==='scouts')count=deployScouts(g,w.W,squad,wave[2].map(([sp,n])=>[sp,n*copies]))
      else for(const {x,z} of approaches(g.nav,squad,state.wave*2.1)){
        for(const [sp,n] of wave[2]){
          if(colony && sp!=='vxMother' && state.replace)continue
          const boss=colony && sp==='vxMother'

          // First choose the stage's pack, then repeat each escort. Only
          // the marked objective gets a single slot, even on a retry.
          const base=colony && sp==='vxSkitter'?Math.ceil(n*colony.stage/3):n
          const amount=boss?1:base*copies
          const batch=w.W.spawnAround(speciesId(sp),x,z,amount,{role:boss?bossRole(colony):'enc',spread:11})
          // If terrain blocks the mother, skip her escort and try the
          // next approach. No wave counter or alert changes until she
          // actually exists. A blocked escort cannot duplicate her.
          if(sp==='vxMother'&&!batch.length)break
          for(const a of batch){
            prepareMob(a,g.campaign,colony&&sp==='vxSiege'?colony.stage:0,true)
            if(boss){
              markQueen(a,colony)
              state.motherMax=bossHp(colony)
              a.hp=a.maxHp=state.motherMax
            }
          }
          count+=batch.length
        }

        if(count)break
      }
      // If all placements failed, leave the wave number alone and try later.
      if(!count)return
      state.wave++
      if(colony&&state.wave===total)state.finalWave=total
      g.invalidateTargets?.()
      const warning=colony&&state.wave===total?'Kill the '+bossName(colony)+' to purge this planet':wave[1]
      const message=colony?levels[colony.stage]+' • Wave '+state.wave+'/'+total+' • '+warning:wave[1]
      g.alert?.('Voraxis Hive • '+message,'warn',5)
    }
  }
  api.registerSystem(system)
  api.log('Voraxis Hive loaded')
}

// 6. Reading a creature model
// Open models/README.md if you just want to give a Skitterling new jaws.
// Like a weapon recipe, each file has named colours and a list of shapes.
// Unlike a held weapon, a creature has several moving joints. A horn needs
// to ride on the head even when the head turns during a bite. The artist
// chooses the joint. Section 8 still decides when and how far it turns.
//
// The filenames come from this list, never from a save or another recipe.
// Keeping these files under models/ also stops the game's props/ loader
// from trying to register a moving animal as a stationary object.
const creatureFiles={
  vxSkitter:'skitterling', vxClaw:'riftclaw', vxSpine:'spinecaster',
  vxGuard:'hive-warrior', vxSiege:'siege-behemoth', vxMother:'broodmother',
  vxSkyreaver:'skyreaver', vxCore:'hive-spire', vxSporePod:'spore-spire',
  vxLance:'hive-lance'
}
let creatureModels=new Map()

// A joint has a name, a parent and a pivot measured from that parent.
// Both the file checker and renderer use this list. A misspelled wing can
// never end up silently glued to the ground. Order matters for animation.
// The front left foot and rear right foot take their step together.
function skeleton(id){
  const joints=[]
  if(!swarmCastes.has(id)&&id!=='vxMother'&&id!=='vxSkyreaver')return joints
  joints.push(['head','body',0,.04,.55])
  if(id==='vxMother')joints.push(['crest','head',0,.28,.16])
  for(const [side,s] of [['left',-1],['right',1]]){
    if(id==='vxSkyreaver'){
      joints.push([side+'Wing','body',s*.23,.12,0])
      continue
    }
    joints.push([side+'FrontLeg','body',s*.23,0,.27],[side+'RearLeg','body',s*.23,0,-.4])
    if(['vxGuard','vxClaw','vxSiege'].includes(id))
      joints.push([side+'Arm','body',s*.37,.13,.27])
  }
  // Each link starts at the previous one so a turn near the tail's base
  // moves its tip as well. A winged animal has no walking tail.
  if(id!=='vxSkyreaver')for(let i=0;i<6;i++)
    joints.push(['tail'+(i+1),i?'tail'+i:'body',0,i<3?-.09:.075,i?-.27:-.55])
  return joints
}

const dimensions={
  shell:['w','h','d'],box:['w','h','d'],cone:['r','h'],cyl:['r','h'],sphere:['r']
}
const transforms=['x','y','z','rx','ry','rz']
// Validate once when the mod loads. A bad file should point the artist
// to the offending field before hundreds of animals try to draw it.
// Limits on detail and part counts also bound the work for a large swarm.
export function checkCreatureModel(id,model){
  function check(ok,message){if(!ok)throw Error(message)}
  function fields(obj,allowed,path){
    check(obj&&typeof obj==='object'&&!Array.isArray(obj),path+' must be an object')
    for(const key of Object.keys(obj))
      check(allowed.includes(key),path+'.'+key+' is not a supported field')
  }
  const hex=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)
  const size=value=>Number.isFinite(value)&&value>0&&value<=8
  fields(model,['id','name','tiles','parts'],'model')
  check(Object.hasOwn(creatureFiles,id)&&model.id===speciesId(id),'expected id '+speciesId(id))
  if('name' in model)check(typeof model.name==='string','name must be text')
  const {tiles,parts}=model
  check(tiles&&typeof tiles==='object'&&!Array.isArray(tiles)&&
    Object.keys(tiles).length>=1&&Object.keys(tiles).length<=16,'expected 1 to 16 named tiles')
  for(const [name,tile] of Object.entries(tiles)){
    check(/^[a-zA-Z][a-zA-Z0-9_-]{0,31}$/.test(name),'invalid tile name '+name)
    fields(tile,['color','emissive'],'tiles.'+name)
    check(hex(tile.color)&&(!('emissive' in tile)||hex(tile.emissive)),
      'tiles.'+name+' needs #RRGGBB colours')
  }
  const joints=new Set(['body',...skeleton(id).map(j=>j[0])])
  if(id==='vxSpine')joints.add('dart')
  check(Array.isArray(parts)&&parts.length>0&&parts.length<=96,'expected 1 to 96 parts')
  for(const [i,p] of parts.entries()){
    const path='parts['+i+']'
    check(typeof p?.op==='string'&&Object.hasOwn(dimensions,p.op),path+' has an unknown shape')
    const round=p.op==='cone'||p.op==='cyl'
    const sphere=p.op==='sphere'
    const dims=dimensions[p.op]
    const allowed=['joint','tile','op','center',...dims]
    if(round)allowed.push('depthRadius','seg')
    if(sphere)allowed.push('rings','seg')
    if(id==='vxMother'&&p.joint!=='crest')allowed.push('form')
    // The moving quill's transform comes from its target every frame.
    // Reject offsets here instead of accepting values that get overwritten.
    if(p.joint!=='dart')allowed.push(...transforms)
    fields(p,allowed,path)
    check(joints.has(p.joint),path+'.joint must be one of '+[...joints].join(', '))
    check(typeof p.tile==='string'&&Object.hasOwn(tiles,p.tile),path+'.tile needs a defined tile')
    if('center' in p)check(p.center===true,path+' uses centred shapes only')
    if('form' in p)check(['normal','hive'].includes(p.form),path+'.form must be normal or hive')
    for(const key of dims)check(size(p[key]),path+'.'+key+' must be greater than 0 and at most 8')
    if('depthRadius' in p)check(size(p.depthRadius),path+'.depthRadius must be greater than 0 and at most 8')
    for(const key of transforms)if(key in p)
      check(Number.isFinite(p[key])&&Math.abs(p[key])<=8,path+'.'+key+' must be between -8 and 8')
    if('seg' in p)check(Number.isInteger(p.seg)&&p.seg>=(sphere?4:3)&&p.seg<=12,
      path+'.seg must be an integer from '+(sphere?4:3)+' to 12')
    if('rings' in p)check(Number.isInteger(p.rings)&&p.rings>=3&&p.rings<=10,
      path+'.rings must be an integer from 3 to 10')
  }
  check(parts.some(p=>p.joint==='body'&&!p.form),'include at least one shared body part')
  if(id==='vxSpine')check(parts.filter(p=>p.joint==='dart').length===1,'expected exactly one dart')
  return model
}

// Fetch once per startup, never once per creature. The mod API gives us
// the right base URL for a local copy or a Workshop install. Replace the
// map together after all reads finish so a reload cannot mix two versions.
// No model data is written into a campaign, used to roll damage or fed to
// the game's random generator.
export async function loadCreatureModels(api,read=fetch){
  const next=new Map()
  if(api.url)await Promise.all(Object.entries(creatureFiles).map(async ([id,file])=>{
    const path='models/'+file+'.json'
    try{
      const response=await read(api.url+path,{cache:'no-store'})
      if(!response.ok)throw Error('HTTP '+response.status)
      next.set(id,checkCreatureModel(id,await response.json()))
    }catch(error){
      api.warn(path+' — '+error.message+'. Using the original '+types[id][0]+' model.')
    }
  }))
  creatureModels=next
  if(api.url)api.log('Loaded '+next.size+' of '+Object.keys(creatureFiles).length+' Voraxis models from JSON')
  return next.size
}

// Keep a rescue copy of the original silhouettes for a missing or broken
// file. These loops describe the models that shipped in 1.0.6. They run
// only for the affected species, never for a valid custom model. Building
// the same kind of recipe here lets both paths share one renderer.
function originalModel(id){
  const tiles={
    chitin:{color:'#321d49',emissive:'#351953'},
    violet:{color:'#8747ae',emissive:'#8039ac'},
    bone:{color:'#ffe0ad',emissive:'#b19470'},
    muscle:{color:'#b72d52',emissive:'#842142'},
    amber:{color:'#ff922b',emissive:'#ff740c'}
  }
  const parts=[],palette=Object.keys(tiles)
  const body='body',head='head',crest='crest'
  function piece(joint,c,x,y,z,w,h,d,rx=0,rz=0,point=false){
    const shape=point?{op:'cone',r:w,h,depthRadius:d}:{op:'shell',w:w*2,h:h*2,d:d*2}
    parts.push({joint,tile:palette[c],x,y,z,rx,rz,...shape})
  }
  if(id==='vxMother'){
    for(let i=-2;i<=2;i++){
      const h=1.05-Math.abs(i)*.17
      piece(crest,2,i*.21,h*.42,0,.13,h,.14,-.38,-i*.32,true)
      piece(crest,4,i*.18,.14,.09,.095,.14,.1)
    }
  }
  if(id==='vxSkyreaver'){
    piece(body,0,0,0,0,.36,.28,.88)
    piece(head,4,0,.06,.18,.25,.18,.36)
    for(const side of [-1,1]){
      const wing=side<0?'leftWing':'rightWing'
      for(let i=0;i<4;i++){
        piece(wing,i===0?1:3,side*(.78-.11*i),0,.32-i*.24,.84-i*.11,.065,.21)
      }
      piece(wing,2,side*1.45,0,.24,.09,.58,.1,0,-side*1.7,true)
      piece(body,2,side*.14,0,-.92,.08,.85,.09,-1.9,0,true)
    }
  }else if(id==='vxSporePod'||id==='vxLance'){
    const lance=id==='vxLance'
    piece(body,0,0,-.25,0,.94,.56,.94)
    piece(body,3,0,.55,0,.41,1.15,.41)
    for(let j=0;j<6;j++){
      const x=Math.sin(j*Math.PI/3),z=Math.cos(j*Math.PI/3)
      piece(body,1,x*.58,0,z*.58,.29,.95,.29,-z*.44,x*.44,true)
      if(lance)piece(body,2,x*.31,1.4,z*.31,.17,1.65,.17,z*.13,-x*.13,true)
      else piece(body,4,x*.43,1.03,z*.43,.34,.44,.34)
    }
    piece(body,4,0,1.51,0,.24,.65,.24)
  }else if(id==='vxCore'){
    // A stationary ring of chitin surrounds a bright central spore sac.
    // Reuse the creature rig so fog, health bars and cleanup work here too.
    piece(body,0,0,-.48,0,1.45,.58,1.45)
    piece(body,3,0,.16,0,.8,1.12,.8)
    piece(body,4,0,1,0,.53,.64,.53)
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,x=Math.sin(a),z=Math.cos(a)
      piece(body,1,x*.8,0,z*.8,.39,.76,.39)
      piece(body,2,x*.88,.85,z*.88,.21,1.5,.21,-z*.27,x*.27,true)
      piece(body,4,x*1.15,-.15,z*1.15,.15,.19,.15)
    }
  }else{
    piece(body,3,0,0,0,.38,.33,.78)
    for(let i=0;i<4;i++){
      piece(body,i%2,0,.17,.34-i*.26,.49-i*.04,.28,.39,-.28)
      piece(body,2,0,.48,.28-i*.26,.087,.39,.1,-.72,0,true)
    }
    piece(head,0,0,0,.14,.31,.26,.43)
    piece(head,1,0,.14,.08,.34,.2,.48,.25)

    // Here s means left or right. Multiplying x by -1 mirrors the same
    // design across the body. The loop also builds a front and rear leg.
    for(const s of [-1,1]){
      piece(head,4,s*.21,.03,.4,.08,.055,.11)
      piece(head,2,s*.14,-.18,.47,.069,.34,.07,2.45,0,true)
      for(const z of [.27,-.4]){
        const leg=(s<0?'left':'right')+(z>0?'FrontLeg':'RearLeg')
        piece(leg,1,s*.19,-.12,-.1,.16,.35,.17,.55,s*.8)
        piece(leg,2,s*.35,-.47,-.09,.11,.69,.12,2.82,0,true)
        piece(leg,0,s*.35,-.76,.05,.095,.08,.24)
      }

      // A continue skips the arm pieces for this side. Skitterlings get jaws,
      // Spinecasters get quills and Broodmothers get egg sacs. Warriors and
      // Behemoths keep their claws along with their extra armor.
      if(id==='vxSkitter'){
        piece(head,2,s*.22,-.09,.56,.09,.51,.08,1.4,s*.26,true)
        continue
      }
      if(id==='vxSpine'){
        piece(body,1,s*.36,.35,-.13,.22,.23,.72)
        for(let j=0;j<3;j++)
          piece(body,2,s*(.3+j*.10),.54,-.23,.065,.94,.065,1.38,0,true)
        continue
      }
      if(id==='vxGuard'){
        piece(body,0,s*.48,.36,.29,.35,.25,.4)
        for(let j=0;j<3;j++)
          piece(body,j===1?4:2,s*(.12+j*.14),.63,.13,.09,.87-j*.11,.09,-.4,-s*.45,true)
      }
      if(id==='vxSiege'){
        piece(body,0,s*.43,.1,.1,.4,.5,.68)
        piece(head,2,s*.34,.02,.71,.17,1.12,.18,1.21,-s*.24,true)
        piece(head,1,0,.19,.21,.56,.26,.5)
      }
      if(id==='vxMother'){
        piece(body,0,0,.12,-.79,.75,.68,.94)
        for(let j=0;j<4;j++){
          piece(body,3,s*.56,.26,-.34-j*.29,.29,.36,.25)
          piece(body,4,s*.66,.51,-.34-j*.29,.12,.13,.12)
        }
        continue
      }
      const arm=s<0?'leftArm':'rightArm'
      piece(arm,3,s*.21,.14,.13,.115,.34,.13,.7,-s*.77)
      piece(arm,1,s*.41,.27,.47,.16,.15,.48,-.22)
      piece(arm,2,s*.41,-.07,.92,.14,.95,.17,2.67,s*-.18,true)
    }

    for(let i=0;i<6;i++){
      piece('tail'+(i+1),i===5?2:i%2,0,0,-.13,.2-i*.026,.17-i*.02,.255)
    }
  }
  if(id==='vxSpine')parts.push({joint:'dart',tile:'amber',op:'cone',r:.07,h:1.5})
  return {tiles,parts}
}

// 7. Building a creature from reusable shapes
// One geometry describes a unit shape. For example two horns can share
// a cone even if one is twice as long. Scale each mesh to its own size
// and the swarm renderer can still draw both horns in the same batch.
// The game bundles Three.js under short names. The installed build uses
// ag for an octahedron, d for a cone, c for a cylinder, B for a box and
// f for a sphere. These private names can change with a game update.
function shapeFor(T,shapes,p){
  const seg=p.seg??(p.op==='sphere'?8:6),rings=p.rings??5
  const key=p.op+':'+seg+':'+rings
  if(!shapes.has(key)){
    let shape
    switch(p.op){
      case 'shell': shape=new T.ag(1,1);break
      case 'box': shape=new T.B(1,1,1);break
      case 'cone': shape=new T.d(1,1,seg);break
      case 'cyl': shape=new T.c(1,1,1,seg);break
      case 'sphere': shape=new T.f(1,seg,rings);break
    }
    shapes.set(key,shape)
  }
  return shapes.get(key)
}

class Brood {
  constructor(scene,T,id) {
    this.id=id
    this.scene=scene
    this.T=T
    this.slots=new Set()
    this.joints=skeleton(id)
    this.shapes=new Map()
    const model=creatureModels.get(id)??originalModel(id)
    this.colors=new Map()
    for(const [name,{color,emissive}] of Object.entries(model.tiles)){
      // A little glow keeps pale spines readable at night. The visibility
      // check in put still hides the whole creature behind the fog.
      this.colors.set(name,new T.t({color,flatShading:true,emissive:emissive??0}))
    }
    this.parts=model.parts.map(p=>({
      p,geometry:shapeFor(T,this.shapes,p),material:this.colors.get(p.tile)
    }))
  }
  alloc(){
    const T=this.T,root=new T.J(),body=new T.J(),legs=[],arms=[],tail=[]
    const id=this.id,size=types[id][7]
    root.name='fauna:'+id
    root.scale.setScalar(size)
    root.userData.fauna=true
    root.add(body)

    // Build the joints even if an artist leaves one bare. An empty hip
    // still takes its step so removing a foot never swaps the gait of the
    // remaining legs. The crest follows the head as the mother bites.
    const joints={body}
    for(const [name,parent,x,y,z] of this.joints){
      const joint=joints[name]=new T.J()
      joints[parent].add(joint)
      joint.position.set(x,y,z)
      if(name.endsWith('Leg'))legs.push(joint)
      if(name.endsWith('Arm')||name.endsWith('Wing'))arms.push(joint)
      if(name.startsWith('tail'))tail.push(joint)
    }
    const {head,crest}=joints
    if(crest)crest.visible=false
    const variants=[]
    let dart=null
    for(const {p,geometry,material} of this.parts){
      const mesh=new T.v(geometry,material)
      mesh.position.set(p.x??0,p.y??0,p.z??0)
      mesh.rotation.set(p.rx??0,p.ry??0,p.rz??0)
      // A shell has unit radius and spans two units. A box spans one.
      // Halving shell dimensions keeps w, h and d consistent for artists.
      if(p.op==='shell')mesh.scale.set(p.w/2,p.h/2,p.d/2)
      else if(p.op==='box')mesh.scale.set(p.w,p.h,p.d)
      else if(p.op==='sphere')mesh.scale.setScalar(p.r)
      else mesh.scale.set(p.r,p.h,p.depthRadius??p.r)
      mesh.castShadow=true
      mesh.userData.noInstance=true
      if(p.joint==='dart'){
        // A fired quill travels independently of the body as it recoils.
        // The swarm template recognises this one moving mesh by identity.
        dart=mesh
        root.add(mesh)
      }else joints[p.joint].add(mesh)
      if(p.form)variants.push({mesh,hive:p.form==='hive'})
    }
    const slot={root,body,head,crest,variants,legs,arms,tail,dart}
    this.slots.add(slot)
    this.scene.add(root)
    return slot
  }

  // Soldiers and drones already have a moving parent. Give it the model
  // and take the slot out of the wildlife list, or it would draw twice.
  attach(parent){
    const slot=this.alloc()
    this.slots.delete(slot)
    parent.add(slot.root)
    return slot
  }

  // 8. Turning game movement into animation
  // The game tells us whether this animal is visible through the fog.
  // Hide the whole model before skipping any animation work.
  put(slot,a,visible,attached=false){
    this.place(slot,a,visible,attached)
    if(visible)this.animate(slot,a,attached)
  }
  place({root,crest,variants},a,visible,attached){
    root.visible=visible
    if(!visible)return
    if(crest){
      crest.visible=!!a.vxCrowned
      // Reusing a boss slot for a regular mother must hide every special
      // plate and restore any parts reserved for the ordinary form.
      for(const {mesh,hive} of variants)mesh.visible=hive===crest.visible
      root.scale.setScalar(types.vxMother[7]*(crest.visible?1.25:1))
    }
    // Army models inherit position and heading from the unit's own mesh.
    if(!attached){
      const {x,z}=a.pos
      root.position.set(x,(a.y||0)+(this.gy?.(x,z)||0),z)
      root.rotation.y=a.yaw
    }
  }
  animate({root,body,head,legs,arms,tail,dart},a,attached){
    // One full step runs from phase 0 to 1. Multiplying by two times pi
    // turns that into a full sine wave. The attack uses half a wave so
    // the arm moves forward and returns to rest in a single strike.
    const {x,z}=a.pos, cycle=a.phase*Math.PI*2, step=Math.sin(cycle)*a.stride
    const swing=Math.sin(Math.PI*Math.max(0,a.atk))
    if(caste(a)==='vxSkyreaver'){
      body.position.y=(attached?0:2.1)+.2*Math.sin(a.age*3)
      arms.forEach((wing,i)=>wing.rotation.z=(i?1:-1)*(.22+.55*Math.sin(a.age*11)))
      return
    }
    if(caste(a)==='vxCore'||airCastes.includes(caste(a))){
      root.rotation.y=0
      body.position.y=.81-a.death*.65
      body.scale.y=(1-a.death*.8)*(1+.03*Math.sin(a.age*2))
      return
    }
    // The native attack resolves on impact with a line-of-sight check.
    // Animate its quill along the same line without applying damage twice.
    if(dart){
      dart.visible=!!(a.alive && a.target?.pos && a.atk>0 && a.atk<.6)
      if(dart.visible){
        const dx=a.target.pos.x-x,dz=a.target.pos.z-z

        // The root already faces the animal's heading. Subtract that heading
        // to aim the quill relative to the model, then undo the model scale so
        // the quill travels the right distance in the world.
        const theta=Math.atan2(dx,dz)-a.yaw
        const travel=Math.hypot(dx,dz)*a.atk/(.6*root.scale.x)
        dart.position.set(Math.sin(theta)*travel,1.25,Math.cos(theta)*travel)
        dart.rotation.set(Math.PI/2,theta,0,'YXZ')
      }
    }
    body.position.set(0,.81+.05*Math.abs(step)-.48*a.death,.22*swing)
    body.rotation.set(.18*swing-.14*a.flinch,0,a.death*a.fall*1.45)
    if(caste(a)==='vxSiege' && a.def.speed[2]<1)body.rotation.x+=.35
    if(caste(a)==='vxMother')body.scale.x=1+.05*Math.sin(a.age*3)
    head.rotation.x=.26*swing-.1*a.head

    // Opposite corners step together. The minus sign makes the other pair
    // move in the opposite direction. Delay each tail joint a little more.
    legs.forEach((l,i)=>l.rotation.x=(i===0||i===3?1:-1)*step*.66)
    arms.forEach((l,i)=>l.rotation.x=-.24+1.1*swing+(i?1:-1)*step*.14)
    tail.forEach((l,i)=>l.rotation.y=.17*Math.sin(cycle-i*.66))
  }

  // The game calls flush after drawing a herd. Our meshes update directly.
  // Removing one animal keeps the shared shapes alive for the rest.
  // When the whole rig goes away, dispose frees those graphics resources.
  flush(){}
  release(slot){slot.root.removeFromParent();this.slots.delete(slot)}
  dispose(){
    for(const slot of this.slots)this.release(slot)
    for(const res of [...this.shapes.values(),...this.colors.values()])res.dispose()
  }
}

// A Skitterling has 35 pieces. On Ironclad, drawing 760 of them one
// piece at a time can submit 26,600 meshes per pass. Instancing lets
// the renderer draw every copy of the same shape and colour together.
// Settlement attacks mix several species. Even when the Skitterlings
// share a draw call for their jaws, 80 Riftclaws can still submit over
// 3,000 individual pieces. Give each mobile ground caste its own template.
// Only the drawing changes. Wildlife still owns every animal, each with
// its own position, health, target and animation clock.
class Swarm extends Brood {
  constructor(scene,T,id){
    super(scene,T,id)
    // Build the regular model once so edits to its legs and shell carry
    // over automatically. Save each piece's position relative to its
    // joint, then take it off the skeleton. Nothing on this template
    // belongs in the scene or in the set of living drawing slots.
    const pose=this.pose=super.alloc()
    super.release(pose)
    pose.root.matrixAutoUpdate=false
    this.batches=[]
    this.capacity=0
    this.matrix=new T.n()
    const pieces=[]
    pose.root.traverse(node=>{if(node.isMesh)pieces.push(node)})
    for(const part of pieces){
      const {geometry,material,parent}=part
      let group=this.batches.find(b=>b.geometry===geometry&&b.material===material)
      if(!group){
        group={geometry,material,parts:[]}
        this.batches.push(group)
      }
      part.updateMatrix()
      // Most pieces stay fixed to their joint, so their local matrix is
      // ready to reuse. A Spinecaster's amber quill moves independently.
      // Keep a reference to that moving part so we can check the current
      // shot and refresh its matrix after animate() aims it at the target.
      const hive=parent===pose.crest?true:pose.variants.find(v=>v.mesh===part)?.hive
      group.parts.push({joint:parent,local:part.matrix,dart:part===pose.dart?part:null,hive})
      part.removeFromParent()
    }
  }
  alloc(){
    // Only the shared batches belong in the scene. The root keeps the
    // transform for one animal without making Three.js visit an extra
    // scene node every frame. The HUD can still read its position.
    const root=new this.T.J()
    root.name=this.pose.root.name
    root.scale.copy(this.pose.root.scale)
    root.userData.fauna=true
    root.visible=false
    const slot={root}
    this.slots.add(slot)
    return slot
  }
  put(slot,a,visible){
    this.place(slot,a,visible,false)
    slot.animal=visible?a:null
  }
  reserve(count){
    if(count<=this.capacity)return
    // Grow only when the previous allocation fills up. A new wave can
    // arrive while the old one is still alive. Never truncate that wave
    // or rebuild the buffers for each new hatchling.
    this.capacity=Math.max(16,count,this.capacity*2)
    const T=this.T
    for(const batch of this.batches){
      batch.mesh?.removeFromParent()
      batch.mesh?.dispose()
      const mesh=batch.mesh=new T.a5(batch.geometry,batch.material,this.capacity*batch.parts.length)
      if(T.a4!==undefined)mesh.instanceMatrix.setUsage(T.a4)
      mesh.name='fauna:'+this.id
      mesh.userData.fauna=mesh.userData.noInstance=true
      mesh.castShadow=true
      // The wildlife system already checked sight for each animal. A
      // single bounding sphere based on the first frame would go stale
      // as the swarm runs across the map and could hide the whole group.
      mesh.frustumCulled=false
      mesh.raycast=()=>{}
      mesh.count=0
      this.scene.add(mesh)
    }
  }
  flush(){
    this.reserve(this.slots.size)
    if(!this.capacity)return
    for(const {mesh} of this.batches)mesh.count=0
    for(const {root,animal} of this.slots){
      // Hidden animals sometimes get no more put calls until the squad
      // sees them again. Pack just the visible ones into the front of
      // each buffer so yesterday's transforms can never leak through fog.
      if(!root.visible||!animal)continue
      root.updateMatrix()
      this.pose.root.matrix.copy(root.matrix)
      this.animate(this.pose,animal,false)
      this.pose.root.updateMatrixWorld(true)
      for(const {parts,mesh} of this.batches){
        for(const {joint,local,dart} of parts){
          // The template is reused for the next animal immediately. Skip
          // an idle shot entirely or the last attacker's quill would appear
          // above every resting Spinecaster. Damage stays with wildlife.
          if(dart){
            if(!dart.visible)continue
            dart.updateMatrix()
          }
          this.matrix.multiplyMatrices(joint.matrixWorld,local)
          mesh.setMatrixAt(mesh.count++,this.matrix)
        }
      }
    }
    for(const {mesh} of this.batches){
      mesh.visible=mesh.count>0
      if(mesh.visible)uploadInstances(mesh.instanceMatrix,mesh.count)
    }
  }
  dispose(){
    for(const batch of this.batches){
      batch.mesh?.removeFromParent()
      batch.mesh?.dispose()
      batch.mesh=null
    }
    this.capacity=0
    super.dispose()
  }
}

// 8a. Let the graphics card move the Hive
// A Skitterling has 35 pieces. We can send just its world transform and
// seven numbers to the card, then work out where the pieces go there.
// Each species uses the same JSON and pivots as animate() above. A wing
// needs a clock but no walking legs, so compile only the motion it uses.
//
// This is a private Three.js hook outside the Dropnauts mod API. Check
// all three passes before choosing it. Keep the old CPU drawing paths
// for other builds, including single models attached to army units.
function makeRig(g,T,id,army=false){
  const instanced=T.a5?.prototype?.setMatrixAt&&T.n?.prototype?.multiplyMatrices
  if(instanced&&broodGPU(T,g.pr?.renderer))return new GpuBrood(g.scene,T,id)
  if(instanced&&!army&&swarmCastes.has(id))return new Swarm(g.scene,T,id)
  return new Brood(g.scene,T,id)
}
function broodGPU(T,renderer){
  const A=T.aD,lib=A?.ShaderLib
  if(!renderer?.isWebGLRenderer||!renderer.capabilities?.isWebGL2||
     A?.REVISION!=='170'||!A.InstancedBufferAttribute||!A.InstancedMesh||!A.Mesh||
     !A.MeshDepthMaterial||!A.MeshDistanceMaterial||!A.MeshLambertMaterial||
     !lib?.lambert?.fragmentShader?.includes('vec3 totalEmissiveRadiance = emissive;'))
    return false
  return [lib.lambert,lib.depth,lib.distanceRGBA].every(program=>
    ['#include <common>','void main() {','#include <begin_vertex>','#include <beginnormal_vertex>']
      .every(mark=>program?.vertexShader?.includes(mark)))
}

// The first two joints of a walker are the body and head. Its four
// legs and six tail links take slots 2 through 11. Slot 12 can start
// a pair of arms, hold the crown or launch a quill. A flyer has just
// the body, head and two wings. Rooted structures need only the body.
// The small list of fields doubles as the shader's input declaration,
// so the size we upload always matches the size the card will read.
function motionFor(id,{body,head,legs,tail,arms,crest,dart}){
  const joints=[body],fields={}
  let kind
  if(!head){
    kind='SPIRE'
    fields.vxPulse=2
  }else if(id==='vxSkyreaver'){
    kind='WINGS'
    joints.push(head,...arms)
    fields.vxPulse=2
  }else{
    joints.push(head,...legs,...tail,...arms)
    fields.vxWalk=4
    fields.vxHit=3
    if(crest){
      kind='MOTHER'
      joints.push(crest)
      fields.vxQueen=2
    }else if(dart){
      kind='SPINE'
      joints.push(dart)
      fields.vxShot=4
    }else if(id==='vxSiege'){
      kind='SIEGE'
      fields.vxBrace=1
    }else kind=arms.length?'CLAWS':'SCOUT'
  }
  return {kind,joints,fields,pivots:joints.map(j=>j.position.clone())}
}

// Each column in a rotation matrix describes where one axis ends up.
// The same code runs for the visible surface and both kinds of shadow.
const broodShader=`
mat3 vxTurnX(float angle) {
  float c=cos(angle), s=sin(angle);
  return mat3(1.,0.,0., 0.,c,s, 0.,-s,c);
}
mat3 vxTurnY(float angle) {
  float c=cos(angle), s=sin(angle);
  return mat3(c,0.,-s, 0.,1.,0., s,0.,c);
}
mat3 vxTurnZ(float angle) {
  float c=cos(angle), s=sin(angle);
  return mat3(c,s,0., -s,c,0., 0.,0.,1.);
}

void vxAnimate(out mat3 turn, out vec3 offset) {
  int joint=int(vxJoint);
  #ifdef VX_MOTHER
    // Keep the low four bits for the joint. The next two distinguish
    // ordinary-only and crowned-only parts, even on the same joint.
    joint=joint%16;
  #endif
  turn=mat3(1.);
  offset=vxPivot[joint];
  #ifdef VX_SPIRE
    offset.y+=.81-.65*vxPulse.y;
    turn[1].y=(1.-.8*vxPulse.y)*(1.+.03*sin(vxPulse.x*2.));
  #elif defined(VX_WINGS)
    // A drone already supplies its altitude. Only a free-standing
    // wildlife model needs the extra height above the ground.
    offset.y+=vxPulse.y+.2*sin(vxPulse.x*3.);
    if(joint>=2) turn=vxTurnZ((joint==2 ? -1. : 1.)*(.22+.55*sin(vxPulse.x*11.)));
  #else
    #ifdef VX_SPINE
      if(joint==12) {
        // Aim in the creature's local space. The root will turn the shot
        // back into the world. Travel ignores recoil, bob and model size.
        vec3 forward=vec3(vxShot.x,0.,vxShot.y);
        turn=mat3(vec3(forward.z,0.,-forward.x),forward,vec3(0.,-1.,0.));
        offset=vec3(0.,1.25,0.)+forward*(vxWalk.z*vxShot.z/.6);
        return;
      }
    #endif
    float cycle=vxWalk.x*6.28318530718;
    float stride=sin(cycle)*vxWalk.y;
    float bite=sin(max(0.,vxWalk.z)*3.14159265359);
    if(joint==1) {
      turn=vxTurnX(.26*bite-.1*vxWalk.w);
    } else if(joint>=2 && joint<=5) {
      // Diagonal feet move together, just as they do in animate().
      turn=vxTurnX((joint==2 || joint==5 ? .66 : -.66)*stride);
    } else if(joint>=6 && joint<=11) {
      // Work back from the chosen tail segment towards the hips.
      // Every parent turns both the piece and the offset of its child.
      offset=vec3(0.);
      for(int i=5;i>=0;i--) {
        if(i+6>joint) continue;
        mat3 bend=vxTurnY(.17*sin(cycle-float(i)*.66));
        offset=vxPivot[i+6]+bend*offset;
        turn=bend*turn;
      }
    }
    #if defined(VX_CLAWS) || defined(VX_SIEGE)
      if(joint>=12) turn=vxTurnX(-.24+1.1*bite+(joint==12 ? -.14 : .14)*stride);
    #elif defined(VX_MOTHER)
      // The crest is a child of the head. Move its pivot with the bite.
      if(joint==12) {
        turn=vxTurnX(.26*bite-.1*vxWalk.w);
        offset=vxPivot[1]+turn*offset;
      }
    #endif
    // Three.js uses XYZ Euler order. Roll about Z before pitching about X.
    // A braced Behemoth leans forward. A mother breathes along local X.
    float pitch=.18*bite-.14*vxHit.x;
    #ifdef VX_SIEGE
      pitch+=vxBrace;
    #endif
    mat3 lean=vxTurnX(pitch)*vxTurnZ(vxHit.y*vxHit.z*1.45);
    #ifdef VX_MOTHER
      lean[0]*=1.+.05*sin(vxQueen.x*3.);
    #endif
    offset=lean*offset+vec3(0.,.81+.05*abs(stride)-.48*vxHit.y,.22*bite);
    turn=lean*turn;
  #endif
}

// Collapse every corner of a hidden piece to a single point. It covers
// no pixels and casts no shadow. Keep its normal well defined throughout.
bool vxShown() {
  #ifdef VX_MOTHER
    return vxJoint<16. || ((vxJoint>=32.)==(vxQueen.y>0.));
  #elif defined(VX_SPINE)
    return vxJoint!=12. || vxShot.w>0.;
  #else
    return true;
  #endif
}
`

// A wildlife batch reads one set of attributes per instance. An army
// unit or drone draws one mesh under its own parent, so its pose comes
// from uniforms instead. Give each attached mesh its own material values
// while letting the renderer share the compiled program across the pack.
function skinBrood(material,motion,inputs,paint=false){
  const {kind,fields,pivots}=motion
  const storage=inputs?'uniform':'attribute'
  const key='local.voraxis:pose-v2:'+kind+':'+storage+':'+(paint?'lit':'shadow')
  const declarations=Object.entries(fields).map(([name,size])=>
    storage+' '+(size===1?'float':'vec'+size)+' '+name+';').join('\n')
  // Only breathing and collapsing change an axis length. On those two
  // models the inverse transpose keeps the normal square to the surface.
  const normal=kind==='MOTHER'||kind==='SPIRE'?'transpose(inverse(vxTurn))':'vxTurn'
  material.customProgramCacheKey=()=>key
  material.onBeforeCompile=shader=>{
    shader.uniforms.vxPivot={value:pivots}
    if(inputs)for(const [name,field] of Object.entries(inputs)){
      shader.uniforms[name]=field.itemSize===1?{get value(){return field.array[0]}}:{value:field.array}
    }
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\n#define VX_'+kind+'\n'+
        'attribute float vxJoint;\nuniform vec3 vxPivot['+pivots.length+'];\n'+declarations+'\n'+broodShader+
        (paint?'attribute vec3 vxGlow; varying vec3 vxLight;\n':''))
      .replace('void main() {','void main() {\nmat3 vxTurn; vec3 vxOffset; vxAnimate(vxTurn,vxOffset);\n'+
        (paint?'vxLight=vxGlow;\n':''))
      .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal='+normal+'*objectNormal;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed=vxTurn*transformed+vxOffset;\nif(!vxShown()) transformed=vec3(0.);')
    if(paint)shader.fragmentShader='varying vec3 vxLight;\n'+shader.fragmentShader
      .replace('vec3 totalEmissiveRadiance = emissive;','vec3 totalEmissiveRadiance = vxLight;')
  }
  return material
}
function broodMaterials(A,motion,inputs){
  return {
    material:skinBrood(new A.MeshLambertMaterial({vertexColors:true,flatShading:true}),motion,inputs,true),
    depth:skinBrood(new A.MeshDepthMaterial({depthPacking:A.RGBADepthPacking}),motion,inputs),
    distance:skinBrood(new A.MeshDistanceMaterial(),motion,inputs)
  }
}

// Copy the artist's local scale and rotations into the vertices once.
// Shared primitives stay untouched. Each triangle carries its own tile
// colours, so even an extra eye colour no longer forces a separate draw.
// A shell has 32 triangles. Three.js gives us 96 triangle corners, but
// only 18 distinct combinations of position and normal. The normal tells
// the light which way a surface faces. Two faces can meet at a point and
// still need different normals, especially around a horn's flat base.
// Keep both when they differ. Start a new lookup for every piece so we
// also preserve its colour, glow and moving joint. This work happens once
// when the rig is built, never for each animal or frame.
function broodGeometry(A,batches,{joints}){
  const positions=[],normals=[],colors=[],glows=[],ids=[],indices=[]
  for(const {geometry,material,parts} of batches){
    for(const {joint,local,dart,hive} of parts){
      const part=geometry.clone().applyMatrix4(local)
      const {position,normal}=part.attributes
      const vertices=new Map(),indexOfJoint=joints.indexOf(dart||joint)
      if(indexOfJoint<0)throw Error('Unexpected Voraxis joint')
      // The crest is always exclusive to the Hive Broodmother. Other
      // joints may have both exclusive and shared pieces in one file.
      const form=hive===true?32:hive===false?16:0
      const code=indexOfJoint+form
      // Walk the original triangle order, including shapes that already
      // have an index. Number only the vertices actually used by a face.
      const index=part.index
      for(let corner=0;corner<(index?.count??position.count);corner++){
        const i=index?index.getX(corner):corner
        const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
        const nx=normal.getX(i),ny=normal.getY(i),nz=normal.getZ(i)
        const key=[x,y,z,nx,ny,nz].join(',')
        const existing=vertices.get(key)
        if(existing!==undefined){
          indices.push(existing)
          continue
        }
        vertices.set(key,ids.length)
        indices.push(ids.length)
        positions.push(x,y,z)
        normals.push(nx,ny,nz)
        colors.push(material.color.r,material.color.g,material.color.b)
        glows.push(material.emissive.r,material.emissive.g,material.emissive.b)
        ids.push(code)
      }
      part.dispose()
    }
  }
  const shape=new A.BufferGeometry()
  shape.setIndex(indices)
  for(const [name,values] of Object.entries({position:positions,normal:normals,color:colors,vxGlow:glows,vxJoint:ids}))
    shape.setAttribute(name,new A.Float32BufferAttribute(values,name==='vxJoint'?1:3))
  return shape
}

// A batch grows to fit the largest wave we have seen. After a fight or
// behind fog, only the first few entries may contain visible creatures.
// Update ranges count numbers, so a matrix uses 16 and a hit pose uses 3.
// Replace any pending range if the previous draw was skipped. On older
// renderers without partial uploads we can still send the whole buffer.
function uploadInstances(field,count){
  if(field.clearUpdateRanges&&field.addUpdateRange){
    field.clearUpdateRanges()
    field.addUpdateRange(0,count*field.itemSize)
  }
  field.needsUpdate=true
}

// Size the input arrays once. We can write a pose with the same code
// whether it is a row in a large batch or one attached unit's uniforms.
function poseInputs(A,motion,count){
  const fields={}
  for(const [name,size] of Object.entries(motion.fields)){
    fields[name]=new A.InstancedBufferAttribute(new Float32Array(count*size),size)
      .setUsage(A.DynamicDrawUsage)
  }
  return fields
}
function writePose(fields,i,a,root,attached){
  if(fields.vxPulse){
    const height=attached?0:2.1
    fields.vxPulse.setXY(i,a.age,caste(a)==='vxSkyreaver'?height:a.death)
    return
  }
  fields.vxWalk.setXYZW(i,a.phase,a.stride,a.atk,a.head)
  fields.vxHit.setXYZ(i,a.flinch,a.death,a.fall)
  if(fields.vxBrace)fields.vxBrace.setX(i,a.def.speed[2]<1 ? .35 : 0)
  if(fields.vxQueen)fields.vxQueen.setXY(i,a.age,a.vxCrowned?1:0)
  if(fields.vxShot){
    // Check the exact attack window before rounding values to floats.
    // Reset to a hidden, forward-facing quill between shots.
    const target=a.target?.pos
    if(a.alive&&target&&a.atk>0&&a.atk<.6){
      // Calculate the aim once per shot frame. Repeating a low-precision
      // sine at every vertex magnifies tiny errors over a rifle's range.
      // The shader moves the quill along this line as the attack advances.
      const dx=target.x-a.pos.x,dz=target.z-a.pos.z
      const theta=Math.atan2(dx,dz)-a.yaw
      fields.vxShot.setXYZW(i,Math.sin(theta),Math.cos(theta),Math.hypot(dx,dz)/root.scale.x,1)
    }else fields.vxShot.setXYZW(i,0,1,0,0)
  }
}
function dressMesh(mesh,id,materials){
  mesh.name='fauna:'+id
  mesh.userData.fauna=mesh.userData.noInstance=true
  mesh.castShadow=true
  mesh.customDepthMaterial=materials.depth
  mesh.customDistanceMaterial=materials.distance
  // Wildlife checks sight before packing a batch. For attached models
  // the owning drone or unit controls visibility. A fixed sphere would
  // miss a travelling quill and the bounds of a moving swarm.
  mesh.frustumCulled=false
  mesh.raycast=()=>{}
}
class GpuBrood extends Swarm {
  constructor(scene,T,id){
    super(scene,T,id)
    const A=T.aD,motion=this.motion=motionFor(id,this.pose)
    this.attached=0
    this.gpu={
      template:broodGeometry(A,this.batches,motion),
      ...broodMaterials(A,motion)
    }
  }
  attach(parent){
    // Army movement and flight never call wildlife.flush(). Give each
    // unit a single copy of the mesh with its own live pose. The geometry
    // stays shared, including any horn or plate an artist added to JSON.
    const A=this.T.aD,inputs=poseInputs(A,this.motion,1)
    const materials=broodMaterials(A,this.motion,inputs)
    const template=this.gpu.template,root=new A.Mesh(template,materials.material)
    dressMesh(root,this.id,materials)
    root.scale.copy(this.pose.root.scale)
    parent.add(root)
    // A soldier can get a new body on reload. Release its materials when
    // either the shell or its host goes away, leaving the shared art alive.
    // Unloading the whole map can dispose the geometry without firing
    // individual removal events, so listen for that last exit as well.
    this.attached++
    const release=event=>{
      parent.removeEventListener('removed',release)
      root.removeEventListener('removed',release)
      template.removeEventListener('dispose',release)
      for(const m of Object.values(materials))m.dispose()
      // If the last soldier leaves before the map closes, the scene
      // will no longer contain this geometry. Free its GPU copy now.
      // Three can upload the same vertices again for reinforcements.
      this.attached--
      if(!this.attached&&event.type!=='dispose')template.dispose()
    }
    parent.addEventListener('removed',release)
    root.addEventListener('removed',release)
    template.addEventListener('dispose',release)
    return {root,inputs}
  }
  put(slot,a,visible,attached=false){
    this.place(slot,a,visible,attached)
    if(!visible){
      slot.animal=null
      return
    }
    const {root,inputs}=slot
    if(this.motion.kind==='SPIRE')root.rotation.y=0
    if(this.motion.kind==='MOTHER')root.scale.setScalar(types.vxMother[7]*(a.vxCrowned?1.25:1))
    if(inputs)writePose(inputs,0,a,root,true)
    else slot.animal=a
  }
  removeBuffer(){
    const mesh=this.gpu.mesh
    if(!mesh)return
    mesh.removeFromParent()
    mesh.geometry.dispose()
    mesh.dispose()
    this.gpu.mesh=null
  }
  reserve(count){
    if(count<=this.capacity)return
    this.removeBuffer()
    this.capacity=Math.max(16,count,this.capacity*2)
    const A=this.T.aD,gpu=this.gpu,shape=gpu.template.clone()
    gpu.inputs=poseInputs(A,this.motion,this.capacity)
    for(const [name,field] of Object.entries(gpu.inputs))shape.setAttribute(name,field)
    const mesh=gpu.mesh=new A.InstancedMesh(shape,gpu.material,this.capacity)
    mesh.instanceMatrix.setUsage(A.DynamicDrawUsage)
    dressMesh(mesh,this.id,gpu)
    mesh.count=0
    this.scene.add(mesh)
  }
  flush(){
    this.reserve(this.slots.size)
    const {mesh,inputs}=this.gpu
    if(!mesh)return
    let i=0
    for(const {root,animal:a} of this.slots){
      // Keep the fog check on the CPU. An unseen creature must never
      // enter the draw list, even when its old slot is reused.
      if(!root.visible||!a)continue
      root.updateMatrix()
      mesh.setMatrixAt(i,root.matrix)
      writePose(inputs,i++,a,root,false)
    }
    mesh.count=i
    mesh.visible=i>0
    if(!i)return
    uploadInstances(mesh.instanceMatrix,i)
    for(const field of Object.values(inputs))uploadInstances(field,i)
  }
  dispose(){
    this.removeBuffer()
    const {template,material,depth,distance}=this.gpu
    for(const res of [template,material,depth,distance])res.dispose()
    super.dispose()
  }
}

// 9. Campaign rules
// Dropnauts requires a mod's new keys to begin with its mod ID.
// Use the same key for faction and roster. A reinforcement can arrive
// with just the roster name, without an explicit faction field.
const hiveKey='local.voraxis:hive'
// A galaxy allocation grants territory at generation. Omit it because the
// Hive only earns a foothold once its founding Ark reaches a planet.
const faction={
  name:'Voraxis Hive',short:'Voraxis',glyph:'hex',col:'#c77bff',roster:hiveKey,
  aggression:1,rep0:-100,trades:false,bribable:false,
  info:'A predatory swarm. Destroy the Broodmother on an infected world to break its colony.'
}

// Dropnauts sends campaign seconds, including changes in game speed.
// Keep the tuning values in minutes so 60 means one hour in the Spore stage
// itself. The 150-second maintenance check only handles territory,
// protection and retries when a finished Ark has no destination.
const minute=60, interval=150
const fobSetupTime=10*minute
// Keep one record per soldier in the campaign save. A swarm can bite a
// soldier many times in a second. Adding time for every bite would make
// recovery depend on how many Skitterlings surrounded the landing pad.
const treatment=1.5*minute
function treatInfections(h,c,g){
  if(!h.infections||!g?.squad||!g.medbay)return
  for(const u of g.squad){
    const patient=h.infections[u.id]
    if(!patient)continue
    if(u.dead){delete h.infections[u.id];continue}
    const admitted=g.medbay.includes(u)
    // A save made during a rapid pod drop can list the same soldier in
    // the field and in the ward. When a ward timer expires, Dropnauts
    // marks that soldier extracted, even in the middle of a firefight.
    // Only undo treatment for a walking, deployed infection patient.
    // A casualty on a stretcher or on the Kestrel still needs their bed.
    if(admitted&&patient.until!=null&&u.extracted===false&&u.boarded===false&&
       !u.downed&&u.kestrelAt==null&&!g.wardWait?.has?.(u)){
      g.medbay.splice(g.medbay.indexOf(u),1)
      if(Math.abs(u.recoverAt-g.time-(patient.until-c.time))<1)delete u.recoverAt
      delete patient.until
      delete patient.previousUntil
      continue
    }
    if(patient.until==null){
      // The game chooses the party before it finishes loading the landing
      // site. During that gap the passengers still look extracted, even
      // though the pods have reserved them. Wait for the launch or cancel.
      // Other soldiers aboard can start treatment on this very same tick.
      if(!admitted&&g._podDrop&&g.party?.has?.(u.id))continue
      // Walking wounded board before lift-off. Casualties have a separate
      // shuttle flag. Neither should spend treatment time waiting at the pad.
      if(u.kestrelAt!=null||(!admitted&&(!u.extracted||u.away||u.inbound||
          g.ship?.state==='landed'||g.ship?.state==='ascend')))continue
      patient.until=c.time+treatment
      if(!admitted){
        u.boarded=true
        g.medbay.push(u)
      }
      g.alert?.(u.name+' • Treating Voraxis infection in medbay.','info',4)
    }
    // The ward shortens stabilised wounds on admission. Reapply only the
    // remaining minimum so this never restarts the clock or shortens a
    // longer injury. Campaign time survives saves while game time can reset.
    const left=patient.until-c.time
    if(patient.previousUntil!=null){
      const oldLeft=patient.previousUntil-c.time
      if(admitted&&Math.abs(u.recoverAt-g.time-oldLeft)<1)u.recoverAt=g.time+Math.max(0,left)
      delete patient.previousUntil
    }
    if(left<=0){
      delete h.infections[u.id]
      g.alert?.(u.name+' • Voraxis infection cleared.','info',4)
    }else if(g.medbay.includes(u)){
      u.recoverAt=Math.max(u.recoverAt??0,g.time+left)
    }
  }
}
// These are three separate waits. A first colony takes one hour to
// build a nest and two more to mature. The whole faction then shares
// one four-hour production line, regardless of its number of planets.
const sporesTime=60*minute, nestTime=120*minute, arkTime=240*minute
const arkClass='local.voraxis:sporeArk'
const levels=['','Spores','Nest','Hive world']
// Store only the two choices in this campaign's existing Hive record.
// Earlier saves have neither field. The middle value preserves their
// original balance. Read a choice when creating a timer or rolling a pack
// so changing it cannot reroll an attack or reset a countdown in progress.
const choices=[.75,1,1.25]
const tuning=(h,key)=>choices.includes(h?.[key])?h[key]:1
const clockText=t=>{
  const seconds=Math.max(0,Math.ceil(t))
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
}
const protectedHolding=p=>p.start||p.held==='player'||p.ward?.faction==='player'||
  p.sites?.some(s=>s.status!=='lost'&&(s.mode==='outpost'||s.outpost))
const safeWorld=p=>protectedHolding(p)||
  p.sites?.some(s=>!s[postField]&&s.mode==='fob'&&['active','held'].includes(s.status))
const landable=p=>p.sites?.some(s=>!s.orbitSite&&!['outpost','route'].includes(s.mode))
// Each colony keeps its own queue in the save. A stage change adds
// new targets without taking away victories on the existing ones.
const required=a=>3*2**(a.stage-1)
const rebuildTime=30*minute
const unlocked=a=>(a.cleared?.length||0)>=required(a)
const postLabel=n=>'Voraxis Outpost '+String(n).padStart(2,'0')
// Dropnauts can name a local human faction after the first word of a
// nearby site. "Voraxis Outpost 02" gave a group of Technocrats the
// name "Voraxis Directorate". They kept their own troops and diplomacy.
// The game skips uppercase map codes when choosing place names.
// Capitalize the entire site label, including the cleared suffix, so
// the generator falls back to the planet or its own seeded name. Keep
// normal capitalization in alerts, which never supply place names.
const postSiteName=(n,cleared=false)=>postLabel(n).toUpperCase()+(cleared?' (CLEARED)':'')

// A saved local faction already has a name. Only repair it if its own
// founding record points to one of our numbered landing sites on its
// home planet. A matching word alone could be a player or another mod's
// choice. The faction key, agreements, engineers and land all stay put.
function repairPostNames(c,api){
  for(const [key,sub] of Object.entries(c.subfactions||{})){
    if(!sub||sub.key!==key||sub.roster!==key||!key.startsWith('sf:'+sub.home+':')||
       typeof sub.name!=='string'||typeof sub.short!=='string'||
       !/^(?:the )?Voraxis[ -]/.test(sub.name)||!sub.short.startsWith('Voraxis'))continue
    const id=sub.band?.site??sub.local?.sites?.[0]
    if(typeof id!=='string'||!id.startsWith(sub.home+'-vxpost-'))continue
    const p=c.systems.flatMap(s=>s.planets).find(p=>p.id===sub.home)
    const site=p?.sites?.find(s=>s.id===id)
    if(!site||site.outpost||site.mode==='outpost'||
       !(site[postField]||/^Ruins of Voraxis Outpost \d+$/i.test(site.name)))continue
    const place=String(p.name||'').match(/[a-z]{4,}/ig)?.find(word=>!/^voraxis$/i.test(word))||'Local'
    const old=sub.name
    sub.name=old.replace('Voraxis',place)
    sub.short=sub.short.replace('Voraxis',place)

    // The game may have built its menus before campaignLoaded fires.
    // Refresh just the display fields of matching live rows through the
    // mod API. If the rows have yet to be built, the game will read the
    // corrected names directly from the campaign when it creates them.
    for(const table of ['FACTIONS','ROSTERS']){
      const row=api.getTable?.(table)?.[key]
      if(!row?.subfaction||row.name!==old)continue
      const fields=table==='FACTIONS'?{name:sub.name,short:sub.short}:{name:sub.name}
      api.patchTable({table,patch:{[key]:fields},onError:'skip'})
    }
  }
}
const bossRole=a=>'vx'+a.serial+'-boss-'+(a.gate||0)
const postRole=(a,n)=>'vxPost-'+a.serial+'-'+n+'-'+(a.rebuilds?.[n]||0)+'-'
// Each stage adds eleven guards. The spire stays in slot zero and every
// existing guard keeps its slot. For example, if the squad kills Skitterling
// number 4 and leaves, its slot is still empty when the planet becomes a
// Nest. Inserting new guards at the front would give that loss to a different
// creature. Keep the previous layout for recognising guards already alive
// in an older save. A slot can only count once, regardless of species.
// Spawning and kill counting both read this table so they agree on the
// final target even when the infestation grows during a fight.
const spores=['vxCore','vxGuard','vxClaw','vxClaw',...Array(8).fill('vxSkitter')]
const nest=[...spores,'vxGuard','vxClaw','vxClaw','vxSpine','vxSpine',...Array(6).fill('vxSkitter')]
const hiveWorld=[...nest,'vxGuard','vxClaw','vxClaw','vxSpine','vxSiege',...Array(6).fill('vxSkitter')]
const oldGarrisons={1:spores,2:nest,3:hiveWorld}
// Trade three early Skitterlings for the missing castes. Move a later
// Spinecaster and Behemoth forward instead of doubling their numbers.
const mixedSpore=['vxCore','vxGuard','vxClaw','vxClaw','vxSpine','vxSiege','vxMother',...Array(5).fill('vxSkitter')]
const mixedNest=[...mixedSpore,'vxGuard','vxClaw','vxClaw','vxSpine',...Array(7).fill('vxSkitter')]
const mixedWorld=[...mixedNest,'vxGuard','vxClaw','vxClaw','vxSpine',...Array(7).fill('vxSkitter')]
const garrisons={1:mixedSpore,2:mixedNest,3:mixedWorld}

// Guard numbers are part of the save. Reserve a whole Hive World's
// worth of numbers for each copy. The second squad starts at 34 even
// on a Spore world, so slot 12 can still unlock when it grows to Nest.
// Keep the original spire in slot zero. Every extra slot is a guard.
const rosters=new Map()
function garrisonSlots(stage,c){
  const copies=mobScale(c),key=stage+'-'+copies
  if(!rosters.has(key)){
    const slots=new Map([[0,'vxCore']])
    for(let i=0;i<copies;i++)garrisons[stage].forEach((sp,j)=>{
      if(j)slots.set(i*(mixedWorld.length-1)+j,sp)
    })
    rosters.set(key,slots)
  }
  return rosters.get(key)
}

// Early drops should meet the whole roster without fighting a full
// 800 HP siege beast. Use a ceiling so reloading never heals a survivor.
// Only numbered guards use the smaller Broodmother health pool.
function guardHealth(sp,stage){
  if(!stage)return
  if(sp==='vxSiege')return [0,200,400,800][stage]
  if(sp==='vxMother')return [0,120,180,240][stage]
}
const ledger=c=>c?.factions?.[hiveKey]?.brood

// A map marker, the force behind it and the army's list of camps are
// separate records. Eldeth can have a Frontier stronghold whose parent
// withdrew years ago. Updating only the territory colour leaves the
// stronghold active. Retire the force and its camp, keeping the site ID
// so that old saves, visits and mission references still resolve.
export function overrunBases(c,p,core){
  if(!p||ledger(c)?.worlds?.[p.id]?.stage!==3)return
  const now=Math.round(c.time||0)
  const major=k=>!!k&&k!==hiveKey&&k!=='player'&&c.war?.members?.includes(k)
  const withdrawn=new Set()
  let changed=false
  for(const sub of Object.values(c.subfactions||{})){
    // A local clan can have a major power as its owner. Only an actual
    // foothold with a parent is an extension of that power's military.
    if(sub.home!==p.id||!sub.foothold||!major(sub.parent))continue
    withdrawn.add(sub.key)
    if(sub.gone)continue
    sub.gone={t:now,why:'Overrun by the Voraxis Hive'}
    sub.holdings=[]
    changed=true
  }
  if(changed){
    // Dropnauts caches its local forces by the identity of this table.
    // Keep the objects themselves so other systems retain their references.
    c.subfactions={...c.subfactions}
  }

  const military=k=>major(k)||withdrawn.has(k)
  const keep=s=>s&&(s[postField]||s.outpost||s.colony||s.mode==='outpost'||s.mode==='route'||
    s.status==='active'||s.status==='outpost'||s.contract||s.op||s.visit||s.wardCap||
    s.census?.owner==='player'||s.state?.structures?.some(b=>!b.starter&&!b.dress&&!b.gov&&b.kind!=='clearLZ'))
  const retire=s=>{
    if(!s||s.exCamp||(!s.encamp&&!s.wcamp))return
    // Use the game's normal ruins conversion. It records the old army
    // on exCamp so the same army won't immediately pitch the camp again.
    if(core.retireCamp?.(s,{how:'overrun',at:now})){
      if(s.name)s.name='Ruins of '+s.name
      changed=true
    }
  }
  for(const e of c.encampments?.list||[]){
    if(e.planet!==p.id||!military(e.sub||e.capital||e.by))continue
    const site=p.sites.find(s=>s.id===e.id||s.encamp?.id===e.id)
    if(keep(site))continue
    if(e.cleared==null&&e.won==null&&e.pushed==null&&e.gone==null){
      // 'driven' is a withdrawal. Awarding a win would give the player
      // credit and progression for a battle fought entirely by the Hive.
      if(e.kind==='staging')core.retireStaging?.(c,e,'driven',{here:e.id,keepLive:true})
      e.gone='driven'
      e.cleared=now
      e.left=e.vleft=0
      e.raidAt=e.ost=null
      changed=true
    }
    retire(site)
  }
  for(const site of p.sites){
    if(keep(site))continue
    const army=site.wcamp
    if(army&&military(army.key||c.war?.armies?.find(a=>a.id===army.army)?.key))retire(site)
    if(site.baseDown||site.razed||site.census?.stance==='razed')continue
    if((site.type||site.openKind||site.census?.type)!=='army')continue
    const owner=site.census?.owner||p.ward?.faction||p.held
    if(!military(owner))continue
    site.baseDown={by:hiveKey,at:now}
    if(site.census)site.census.stance='razed'
    changed=true
  }
  if(changed){
    core.refreshPlanet?.(p)
    core.Oa?.(c)
  }
}

// 10. Joining the war and starting the first outbreak
// Keep state on the native, namespaced faction record so saves stay independent.
export function campaignLayer(api,core,T,space=()=>null){
  const ships=core.UW
  const ready=!!(ships?.corvette&&T?.ag&&Object.isExtensible(ships))
  // Range sets the furthest shot. The preferred distance tells the pilot
  // where to settle. Closing to 540 lets shorter-range defenders shoot back
  // even though the Ark can open fire from 850 on its way in.
  // The extra hull lets a slow Ark survive the approach. Speed and turn
  // sit between a frigate and a mothership. Keeping the three guns the
  // same gives defenders more time to fire without increasing burst damage.
  if(ready)ships[arkClass]={
    name:'Voraxis Spore Ark',prop:arkClass,bbox:[104,28,58],
    hp:1700,speed:30,turn:.20,ai:'standoff',pref:540,evasion:.06,
    gun:{range:850,dmg:9,rof:.85,acc:.5,guns:3},salvage:65,bounty:90,rep:3
  }

  // The game's short export names can change between releases. Find the
  // war module by the operations we need. Oa refreshes territorial data
  // and jP holds the game's faction definitions.
  const war=Object.values(core).find(m=>['joinWar','flipSystem','flipWorld','worldHolder','wardHeld','warNote']
    .every(k=>typeof m?.[k]==='function'))
  if(!war||typeof core.Oa!=='function'||!core.jP?.lost)
    throw Error('Voraxis needs the Dropnauts campaign war module')
  // The game chooses a battle role before spawning the unit. Section 15
  // translates those roles into species. Weights are relative chances.
  api.patchTable({table:'ROSTERS',add:{[hiveKey]:{
    name:faction.name,faction:hiveKey,aggression:1.25,fearless:true,landerChance:0,
    names:['Voraxis'],vehicles:[],drones:[],air:[],
    weights:{runner:12,raider:6,marksman:3,officer:2,heavy:1,corpsman:1}
  }}})
  api.patchTable({table:'FACTIONS',add:{[hiveKey]:faction}})
  // Check new invasion attempts immediately. The periodic pass below
  // also covers camps inherited from saves made before these hooks ran.
  const foothold=(c,sub,p)=>overrunBases(c,p,core)
  api.on('footholdPlanted',foothold)
  api.on('footholdGrew',foothold)
  api.on('stagingFounded',(c,camp)=>{
    if(ledger(c)?.worlds?.[camp.planet]?.stage!==3)return
    const p=c.systems.flatMap(s=>s.planets).find(p=>p.id===camp.planet)
    overrunBases(c,p,core)
  })
  const track=tracker(api)
  const note=(c,s,p,text)=>war.warNote(c,'world','Voraxis • '+text,s.id,true,p.id,false,{faction:hiveKey})
  // 10a. These are enemy landing sites. The game's "outpost" mode
  // belongs to player settlements, so use a normal outdoor landing zone.
  // Spread the numbered targets around the globe and ask Dropnauts for
  // nearby land. Stable IDs keep returning visits tied to one garrison.
  function posts(p,a){
    a.cleared??=[]
    a.rebuilds??={}
    a.losses??={}
    for(let n=1;n<=required(a);n++){
      const base=p.id+'-vxpost-'+n
      let id=base,attempt=0
      let site=p.sites.find(x=>x.id===id)
      // A player settlement must stay theirs. If one occupies this
      // landing zone, move the target and leave the settlement alone.
      while(site&&(site.mode==='outpost'||site.outpost)){
        delete site[postField]
        id=base+'-'+(++attempt)
        site=p.sites.find(x=>x.id===id)
      }
      if(!site){
        for(let j=0;j<120;j++){
          const lat=((n*37+j*17)%121)-60,lon=((n*137+j*83)%360)-180
          const point=core.O9?core.O9(p,lat,lon,1,8):{lat,lon}
          if(!Number.isFinite(point?.lat)||!Number.isFinite(point.lon))continue
          if(p.sites.some(x=>Math.hypot(x.lat-point.lat,
            ((x.lon-point.lon+540)%360)-180)<(j<90?6:1)))continue
          site={id,...point,status:'unknown',mode:'fob',type:'rural'}
          p.sites.push(site)
          break
        }
      }
      if(!site)continue
      site[postField]=n
      site.name=postSiteName(n,a.cleared.includes(n))
    }
  }
  function seed(c,s,p){
    const h=ledger(c)

    // Every new outbreak gets a unique number, even on a previously purged
    // planet. Section 13 checks it before accepting a Broodmother kill.
    h.worlds[p.id]={stage:1,left:sporesTime*tuning(h,'durationScale'),serial:++h.serial}
    posts(p,h.worlds[p.id])
    note(c,s,p,'Spores detected on '+p.name+' in '+s.name+'. Clear 3 Voraxis outposts to reach the Broodmother. Ctrl+Shift+H tracks progress.')
  }
  // 10b. Why the Hive never negotiates a truce
  // Dropnauts makes peace automatically if either side has no systems
  // or armies. Spores don't count as territory, so declaring a formal
  // war at the start used to produce a truce in the very first news cycle.
  //
  // Read the current owners each time the game checks the relationship.
  // This also covers a faction losing its last system during a battle,
  // before our next campaign update. The creatures hunt in either state.
  const guarded=new WeakSet()
  const lostSystem=new WeakMap()
  // The game offers surrender immediately after the last system falls,
  // even if a surviving army can still fight. Keep the pair hostile
  // through that handover, then check the surviving armies next update.
  api.on('systemFlipped',(c,system,oldOwner)=>{
    if(!oldOwner||!ledger(c))return
    if(!lostSystem.has(c))lostSystem.set(c,new Set())
    lostSystem.get(c).add(oldOwner)
  })
  function hasForces(c,key){
    return c.systems.some(s=>s.owner===key)||
      (!lostSystem.get(c)?.has(key)&&c.war.armies.some(a=>a.key===key))
  }
  function guardDiplomacy(c){
    const w=c.war
    const row=c.factions[hiveKey]
    Object.assign(row,{rep:-100,war:true,forever:true,stance:'war',pact:false,
      ally:false,vassal:null,nap:0,ceasefire:0})
    for(const other of w.members){
      if(other===hiveKey)continue
      const pair=other<hiveKey?other+'|'+hiveKey:hiveKey+'|'+other
      const rel=w.rel[pair]
      if(!rel||guarded.has(rel))continue

      // Each pair has its own record. Leave every other pair alone.
      // wt counts seconds toward peace talks. With it held at zero,
      // neither war weariness nor treaty offers reach the required time.
      // Empty setters let the simulation carry on when it increments wt.
      // JSON saves just the values. Loading a save installs the rules again.
      const zero={configurable:true,enumerable:true,get(){return 0},set(_){}}
      Object.defineProperties(rel,{
        st:{configurable:true,enumerable:true,get(){
          return hasForces(c,hiveKey)&&hasForces(c,other)?'war':'hostile'
        },set(_){}},
        wt:zero,truce:zero
      })
      guarded.add(rel)
    }
    // Older saves can contain signed agreements. Remove active ones
    // involving the Hive without rewriting the campaign's news history.
    const list=c.treaties?.list
    if(Array.isArray(list))for(let i=list.length-1;i>=0;i--){
      if(list[i]?.a===hiveKey||list[i]?.b===hiveKey)list.splice(i,1)
    }
  }
  function init(c){
    if(!c?.war||!c.factions||!c.systems?.length)return
    upgradeSites(c)
    repairPostNames(c,api)
    prepareDirector()
    const row=c.factions[hiveKey]??={log:[],tributes:0}

    // Join once, at war with the existing members. Turning off conventional
    // army recruitment leaves expansion to the spore rules in section 12.
    if(!c.war.members.includes(hiveKey)){
      const rel=Object.fromEntries(c.war.members.map(k=>[k,'war']))
      war.joinWar(c,hiveKey,{armies:false,rel})
    }
    guardDiplomacy(c)

    // An empty list of worlds can mean the player won. Only create the first
    // flight when the campaign has never had a Hive record.
    if(row.brood){
      // Older saves only recorded the stage. Give each existing colony
      // its full current stage once. A saved countdown always wins, even
      // when it is zero because the Ark is waiting for a valid route.
      const h=row.brood
      // Version 0.7.1 halves the time still owed on an older save. A
      // flight with 40 seconds left now takes 20. Convert its total too
      // so the Ark keeps its position along the route. Immunity already
      // counts turns, which now pass twice as often.
      if(!h.fastTimers){
        h.clock=(h.clock||0)/2
        if(h.arkWait!=null)h.arkWait/=2
        if(h.ark){
          h.ark.left/=2
          if(h.ark.duration!=null)h.ark.duration/=2
        }
        for(const a of Object.values(h.worlds)){
          if(a.left!=null)a.left/=2
          if(a.rebuildLeft!=null)a.rebuildLeft/=2
        }
        for(const patient of Object.values(h.infections||{})){
          if(patient.until==null)continue
          // The base game saves a separate ward deadline. Shorten it
          // only if it matches our old timer, preserving longer injuries.
          patient.previousUntil=patient.until
          patient.until=c.time+Math.max(0,patient.until-c.time)/2
        }
        h.fastTimers=true
      }
      // The older migration above brings every timer up to 0.7.1.
      // Version 1.0 doubles only growth and production. A nest with
      // 15 of its old 60 minutes left should still be 75% complete,
      // so it now has 30 of 120 left. Record that conversion on the
      // campaign, since both initialization and loading can run here.
      // A ready Ark stays ready. A ship already en route has its own
      // arrival clock and keeps the time the player saw before saving.
      if(!h.spreadVersion){
        for(const a of Object.values(h.worlds)){
          if((a.stage===1||a.stage===2)&&a.left!=null)a.left*=2
        }
        if(h.arkWait!=null)h.arkWait*=2
        h.spreadVersion=1
      }

      // From 0.9.8 only outposts rebuild faster. Preserve the fraction
      // of the interval left, so 20 minutes out of 60 becomes 10 out
      // of 30. Save the interval once per campaign so repeated loads
      // cannot shorten the same countdown again.
      const previousRebuild=h.rebuildInterval??60*minute
      for(const a of Object.values(h.worlds)){
        if(a.rebuildLeft!=null&&previousRebuild!==rebuildTime)
          a.rebuildLeft*=rebuildTime/previousRebuild
        if(a.stage===3)h.arkWait??=arkTime*tuning(h,'durationScale')
        else a.left??=(a.stage===1?sporesTime:nestTime)*tuning(h,'durationScale')
      }
      h.rebuildInterval=rebuildTime
      for(const s of c.systems)for(const p of s.planets){
        const a=h.worlds[p.id]
        if(a)posts(p,a)
        if(a?.stage===3)overrunBases(c,p,core)
      }
      track(c)
      return
    }
    row.brood={fastTimers:true,spreadVersion:1,rebuildInterval:rebuildTime,worlds:{},claims:{},immune:{},serial:0,clock:0,turn:0}

    // Lower scores win. Favor unclaimed worlds and avoid isolated systems
    // where spores would have no travel lanes to follow.
    const candidates=[]
    for(const s of c.systems)for(const p of s.planets){
      if(landable(p)&&!safeWorld(p)&&s.owner!=='player')
        candidates.push({s,p,rank:(s.anchor?4:0)+(s.owner==='lost'?0:1)+(p.ward?.kind==='none'?0:1)+
          ((c.lanes||[]).some(pair=>pair.includes(s.id))?0:8)})
    }
    candidates.sort((a,b)=>a.rank-b.rank)
    if(candidates.length){
      const {s,p}=candidates[0]
      launch(c,null,s,p)
    }
    track(c)
  }

  // 11. Capturing territory and returning it
  // Two of four planets is a tie. Three give the Hive a majority.
  // Passing worlds set to false changes the system flag while leaving
  // individual planet ownership to the infestation rules.
  function control(c,s){
    const h=ledger(c)
    const majority=s.planets.filter(p=>war.worldHolder(p)===hiveKey).length>s.planets.length/2
    const take=majority&&!s.anchor&&s.owner!=='player'&&!s.planets.some(safeWorld)
    if(s.owner!==hiveKey && take && !h.claims[s.id]){
      const claim=h.claims[s.id]={previous:s.owner||'lost',addedBase:s.ownerBase==null}
      if(claim.addedBase)s.ownerBase=claim.previous
      war.flipSystem(c,s,claim.previous,hiveKey,{worlds:false})
    }else if(!take && h.claims[s.id]){
      const claim=h.claims[s.id]
      if(s.owner===hiveKey)war.flipSystem(c,s,hiveKey,claim.previous,{worlds:false})
      if(claim.addedBase && s.ownerBase===claim.previous)delete s.ownerBase
      delete h.claims[s.id]
    }
  }

  // Some worlds have a government record called a ward. Remember the
  // fields that flipWorld changes so liberation can restore them.
  // On worlds without a government, the game reads the simpler held field.
  function occupy(c,s,p,a){
    const owner=war.wardHeld(p)
    if(owner){
      a.ward={}
      for(const k of ['faction','col','name','short','label','rival','control','occupied'])
        a.ward[k]=p.ward[k]??null
      war.flipWorld(c,p,owner,hiveKey)
    }else{
      a.prior=p.held??null
      p.held=hiveKey
      core.Oa(c)
    }
    note(c,s,p,p.name+' has become a hive world in '+s.name+'.')
  }
  function purge(c,s,p){
    const h=ledger(c), a=h.worlds[p.id]
    if(!a)return
    // Keep visited terrain and player builds intact after liberation.
    for(const site of p.sites)if(site[postField]){
      site.name='RUINS OF '+postSiteName(site[postField])
      delete site[postField]
    }
    delete h.worlds[p.id]
    if(!Object.values(h.worlds).some(x=>x.stage===3))delete h.arkWait
    if(h.ark?.from===p.id)delete h.ark

    // Store the turn when immunity expires. For a purge on turn 6, turn 10
    // is the first time the planet can be selected for another outbreak.
    h.immune[p.id]=h.turn+4
    // Only reverse our own occupation. Keep subsequent third-party conquests.
    if(a.ward && war.wardHeld(p)===hiveKey){
      const previous=core.jP[a.ward.faction]?a.ward.faction:'lost'
      war.flipWorld(c,p,hiveKey,previous)
      if(previous===a.ward.faction)for(const [k,v] of Object.entries(a.ward)){
        if(v===null)delete p.ward[k]
        else p.ward[k]=v
      }
    }
    if(p.held===hiveKey){
      if(a.prior)p.held=a.prior
      else delete p.held
      core.Oa(c)
    }
    control(c,s)
    note(c,s,p,p.name+' purged. '+(Object.keys(h.worlds).length?'Spore resistance for four cycles.':'The last hive has fallen.'))
  }

  // 12. One Ark carries one outbreak. Save IDs and time, never meshes or
  // planet objects. A save made halfway across a lane resumes that flight.
  // The founding Ark approaches from deep space. Later flights require a
  // living Hive world, even when their destination is in the same system.
  function launch(c,origin,s,p){
    // Travel is separate from the production line and the speed of a
    // ship in combat. At 4x a local trip leaves two and a half real
    // minutes to intercept. Crossing a lane gives the player five.
    const duration=(!origin||origin.s===s?10:20)*minute
    ledger(c).ark={from:origin?.p.id??null,to:p.id,system:s.id,left:duration,duration}
    note(c,s,p,'Spore Ark inbound for '+p.name+' in '+duration/minute+' min. Intercept in orbit to prevent infestation.')
  }
  function landing(c,ark){
    const h=ledger(c),s=c.systems.find(x=>x.id===ark.system)
    const p=s?.planets.find(x=>x.id===ark.to)
    if(!p||h.worlds[p.id]||safeWorld(p)||!landable(p)||s.owner==='player'||h.immune[p.id]>h.turn)return
    if(ark.from!=null){
      const home=c.systems.find(x=>x.planets.some(y=>y.id===ark.from))
      const source=home?.planets.find(y=>y.id===ark.from)
      if(!source||h.worlds[ark.from]?.stage!==3||safeWorld(source)||war.worldHolder(source)!==hiveKey)return
      if(home!==s&&!c.lanes?.some(pair=>pair.includes(home.id)&&pair.includes(s.id)))return
    }
    return {s,p}
  }
  function resolve(c,repelled){
    const h=ledger(c),ark=h.ark,target=landing(c,ark)
    delete h.ark
    if(!target)return
    const {s,p}=target
    if(repelled)note(c,s,p,'Spore Ark repelled at '+p.name+'. No spores landed.')
    else seed(c,s,p)
  }
  // A normal orbital patrol is independent of the flight. Match the
  // actual battle ID so defeating a patrol elsewhere cannot cancel it.
  api.on('encounterEnded',(c,battle)=>{
    const ark=ledger(c)?.ark
    if(!ark||ark.battle==null||ark.battle!==battle.id||battle.faction!==hiveKey)return
    const carrier=battle.foes.find(f=>f.cls===arkClass)
    resolve(c,!carrier?.alive||carrier.fled||['victory','escaped'].includes(battle.result))
  })
  function arrive(c,ark){
    if(ark.battle!=null){
      // Some saves omit transient battles. A missing fight cannot count
      // as a win for the invader.
      if(c.encounter?.id!==ark.battle)resolve(c,true)
      return
    }
    if(!landing(c,ark)){delete ledger(c).ark;return}
    const ship=c.ship
    if(ship?.state==='orbit'&&!ship.landed&&ship.planet===ark.to&&ship.system===ark.system){
      if(c.encounter||!ready)return
      const encounter=space()?.start?.(c,hiveKey,{kind:'raid',title:'Intercept the Voraxis Spore Ark',
        fleet:[[arkClass,1]],landers:0})
      if(encounter?.faction===hiveKey)ark.battle=encounter.id
      return
    }
    resolve(c,false)
  }

  // 12a. Planet clocks start on arrival, even halfway between two
  // maintenance checks. Only the first mature world starts production.
  // The entire faction shares that timer so ten worlds still launch at
  // most one spreading Ark every four hours at standard settings.
  function advance(c){
    const h=ledger(c)
    const sources=new Set(),bases=[],pool=[]
    for(const s of c.systems){
      for(const p of s.planets){
        const a=h.worlds[p.id]
        if(!a){
          if(!safeWorld(p)&&landable(p)&&s.owner!=='player'&&!(h.immune[p.id]>h.turn))pool.push({s,p})
          continue
        }

        // Losing territory stops launches from that planet. A new flag
        // cannot kill an established Broodmother. Protect player sites
        // from new occupations and never reclaim a rival's world here.
        // A drop temporarily marks its site active. It must never count
        // as a purge. Only a verified Broodmother kill removes the colony.
        if(!a.cleared||p.sites.filter(site=>site[postField]&&!site.outpost&&site.mode!=='outpost').length<required(a))posts(p,a)
        if(a.rebuildLeft!=null&&a.rebuildLeft<=0){
          // shift removes only the oldest clear. A later kill never
          // restarts a running countdown, even on a different site.
          const n=a.cleared.shift()
          a.gate=(a.gate||0)+1
          a.rebuilds[n]=(a.rebuilds[n]||0)+1
          delete a.losses[n]
          if(a.cleared.length)a.rebuildLeft=rebuildTime
          else delete a.rebuildLeft
          posts(p,a)
          note(c,s,p,postLabel(n)+' regrew on '+p.name+'. '+a.cleared.length+'/'+required(a)+' cleared.')
        }
        if(a.stage!==3&&a.left<=0)a.gate=(a.gate||0)+1
        if(a.stage===1&&a.left<=0){
          a.stage=2
          a.left=nestTime*tuning(h,'durationScale')
          posts(p,a)
          note(c,s,p,'A nest has formed on '+p.name+' in '+s.name+'.')
        }else if(a.stage===2&&a.left<=0){
          a.stage=3
          delete a.left
          posts(p,a)
          h.arkWait??=arkTime*tuning(h,'durationScale')
          // Read the old owner's military sites before flipWorld replaces
          // their census owner with the Hive. Player settlements stay put.
          overrunBases(c,p,core)
          if(!protectedHolding(p))occupy(c,s,p,a)
        }else if(a.stage===3){
          overrunBases(c,p,core)
        }
        if(a.stage===3&&!safeWorld(p)&&war.worldHolder(p)===hiveKey){
          sources.add(s.id)
          bases.push({s,p})
        }
      }
      if(sources.has(s.id)||h.claims[s.id])control(c,s)
    }
    if(!sources.size||h.ark||h.arkWait!==0)return

    // Read both directions of every travel lane. Only the original sources
    // can send spores. On a route A to B to C, an outbreak at A can reach
    // B this turn. It must wait for B to mature before reaching C through B.
    const frontier=new Set(sources)
    for(const [x,y] of c.lanes||[]){
      if(sources.has(x))frontier.add(y)
      if(sources.has(y))frontier.add(x)
    }
    const targets=pool.filter(({s})=>frontier.has(s.id))
    if(targets.length){

      // The remainder selects one valid index even as the list changes size.
      // Launching once limits the entire Hive to one new flight per turn.
      const {s,p}=targets[h.turn%targets.length]
      const origin=bases.find(b=>b.s===s)||bases.find(b=>
        c.lanes.some(pair=>pair.includes(b.s.id)&&pair.includes(s.id)))
      launch(c,origin,s,p)
      h.arkWait=arkTime*tuning(h,'durationScale')
    }
  }

  // 13. Connecting a battlefield kill to the campaign
  // Follow the serial from seed in section 10 through the role in section 5.
  // A leftover Broodmother from an old invasion cannot clear a newer one.
  api.on('faunaKilled',(animal,killer,g)=>{
    const c=g?.campaign,id=g?.planet?.id,a=ledger(c)?.worlds[id]
    if(!a||!animal||g.site?.orbitSite)return
    if(airCastes.includes(caste(animal))){
      disableDefence(g,a,animal)
      return
    }
    if(typeof animal.role==='string'&&animal.role.startsWith('vxPost-')){
      const n=g.site?.[postField]
      if(!Number.isInteger(n)||n<1||a.cleared.includes(n)||n>required(a))return
      const prefix=postRole(a,n)
      const slot=Number(animal.role.slice(prefix.length))
      const garrison=garrisonSlots(a.stage,c)
      if(animal.role!==prefix+slot||!garrison.has(slot))return
      if(garrison.get(slot)!==caste(animal)&&oldGarrisons[a.stage][slot]!==caste(animal))return
      const lost=a.losses[n]??=[]
      if(lost.includes(slot))return
      lost.push(slot)
      const left=garrison.size-lost.filter(i=>garrison.has(i)).length
      if(left){
        if(slot===0||left===1)
          g.alert?.(postLabel(n)+' • '+left+' targets left.','info',4)
        return
      }
      a.cleared.push(n)
      a.rebuildLeft??=rebuildTime
      g.site.name=postSiteName(n,true)
      const message=postLabel(n)+' cleared • '+a.cleared.length+'/'+required(a)+
        (unlocked(a)?' • '+bossName(a)+' waves unlocked.':' • Reinforcements every 2 min. Extract or hold.')
      g.alert?.(message,'info',7)
      const system=c.systems.find(s=>s.planets.some(p=>p.id===id))
      if(system)note(c,system,g.planet,g.planet.name+' • '+message)
      return
    }
    // Check again on death. An old queen from before a rebuild cannot
    // purge a planet, even if the player later unlocks another assault.
    if(caste(animal)!=='vxMother'||!unlocked(a)||animal.role!==bossRole(a))return
    const s=c.systems.find(s=>s.planets.some(p=>p.id===id))
    if(s){
      purge(c,s,s.planets.find(p=>p.id===id))
      g.alert?.(bossName(a)+' dead • Planet purged','info',6)
    }
  })
  return {
    shipView(){return ready?arkView(T):null},
    // The game reads fleet after checking encounter permissions. Supply
    // one living ship and suppress the default human landing craft.
    canEncounter(c,enemy,options){
      if(enemy!==hiveKey||!options)return
      if(!ready)return false
      if(options.kind==='raid'){
        const h=ledger(c),id=c.ship?.planet
        const incoming=h?.ark
        if(!(incoming&&incoming.to===id&&incoming.left<=0)&&h?.worlds[id]?.stage!==3)return false
      }
      options.fleet=[[arkClass,1]]
      options.landers=0
    },
    campaignInit:init,campaignLoaded:init,
    campaignUpdate(c,dt,g){
      prepareDirector()
      prepareFood(g)
      lostSystem.delete(c)
      if(!ledger(c))init(c)
      const h=ledger(c)
      if(h)warnHive(c,g,h)
      if(!h||!(dt>0))return
      treatInfections(h,c,g)
      guardDiplomacy(c)

      // Stop at each boundary in order. A ship launched ten seconds before
      // the end of a fast-forward gets only those ten seconds of travel.
      while(dt>0){
        const ark=h.ark,colonies=Object.values(h.worlds)
        let step=Math.min(dt,interval-h.clock,ark?.left>0?ark.left:Infinity,
          h.arkWait>0?h.arkWait:Infinity)
        for(const a of colonies){
          if(a.left>0)step=Math.min(step,a.left)
          if(a.rebuildLeft>0)step=Math.min(step,a.rebuildLeft)
        }

        // Charge time only to things that already existed at the start
        // of this step. A newly landed colony gets its full first stage.
        let due=false
        for(const a of colonies){
          if(a.stage!==3){
            a.left-=step
            if(a.left<=0)due=true
          }
          if(a.rebuildLeft!=null){
            a.rebuildLeft-=step
            if(a.rebuildLeft<=0)due=true
          }
        }
        if(h.arkWait>0){
          h.arkWait-=step
          if(!h.arkWait)due=true
        }
        dt-=step
        h.clock+=step
        if(h.clock>=interval){h.clock-=interval;h.turn++;due=true}
        if(ark){
          ark.left=Math.max(0,ark.left-step)
          if(!ark.left)arrive(c,ark)
        }
        if(due)advance(c)
      }
      track(c)
    }
  }
}

// 13a. Warn on arrival and on a change in risk. The ship's planet is
// available before the player chooses a landing site. The deployed party
// can be on another world, so read its own planet for the stock warnings.
// Keep these reminders out of the save. On reload the player should see
// the current danger again even if they dismissed it yesterday.
const warnings=new WeakMap()
export function warnHive(c,g,h){
  if(typeof g?.alert!=='function')return
  let seen=warnings.get(c)
  if(!seen)warnings.set(c,seen={})
  const id=c.ship?.planet,stage=h.worlds[id]?.stage
  const arrival=stage?id+'-'+stage:null
  if(arrival&&arrival!==seen.arrival){
    const p=c.systems.flatMap(s=>s.planets).find(p=>p.id===id)
    g.alert?.((p?.name||id)+' • '+levels[stage]+' • Air defences • Food −'+foodLoss[stage]+
      '% • Supplies −'+supplyLoss[stage]+'% • Send food cargo to settlements. Ctrl+Shift+H','warn',10)
  }
  seen.arrival=arrival
  const site=g.site,fob=g.fob
  if(!fob||!liveLoss(g,foodLoss)){seen.site=null;return}
  if(seen.site!==site){seen.site=site;seen.food=seen.supply=0}
  const colony=fob.colony||site.colony
  const food=colony?.food,drain=(g.rationNeed||0)+(g.colonistNeed||0)-g.food
  // A temporary FOB pays ration deficits from supply. It does not own
  // a separate food store. Treat a missing reading as unknown, never zero.
  const lowFood=Number.isFinite(food)&&drain>0?(food<=0?2:food<=3*drain?1:0):0
  const lowSupply=Number.isFinite(fob.supply)?(fob.supply<=0?2:fob.supply<=10?1:0):0
  const lines=[]
  if(lowFood>seen.food)lines.push((lowFood===2?'Food depleted':'3 min of food or less')+' • Send food as cargo')
  if(lowSupply>seen.supply)lines.push((lowSupply===2?'Supplies depleted':'Low supplies')+' • Request resupply')
  if(lines.length)g.alert(site.name+' • '+lines.join(' / '),'warn',8)
  // A single supply point delivered to an empty base should not make
  // the next frame repeat the alarm. Rearm only after a real recovery.
  seen.food=drain<=0||food>4*drain?0:Math.max(seen.food,lowFood)
  seen.supply=fob.supply>15?0:Math.max(seen.supply,lowSupply)
}

// 14. Drawing the infestation tracker
// Use text nodes for generated planet names. No changes to native map labels.
function tracker(api){
  let current,box,title,body,position,second=-1
  function setScale(key,scale){
    const h=ledger(current)
    if(!h||!['packScale','durationScale'].includes(key)||!choices.includes(scale))
      return 'Invalid Voraxis setting'
    h[key]=scale
  }
  const change=api.registerOrder?.('setScale',setScale)??setScale
  if(typeof document==='undefined')return c=>{current=c}
  const controls=[]
  function syncSettings(){
    const h=ledger(current)
    for(const {b,key,scale,select} of controls){
      const active=tuning(h,key)===scale
      if(b.disabled!==active)select(b,active)
    }
  }
  // Pointer coordinates and a fixed panel both use viewport pixels. Keep
  // the original grab offset so the panel never jumps under the cursor.
  // Only save the position in this session. It belongs to the screen,
  // so moving the tracker should never change a player's campaign save.
  function place(){
    if(!box||!position)return
    const x=Math.max(0,Math.min(position.x,window.innerWidth-box.offsetWidth))
    const y=Math.max(0,Math.min(position.y,window.innerHeight-box.offsetHeight))
    Object.assign(box.style,{right:'auto',left:x+'px',top:y+'px'})
  }
  window.addEventListener('resize',place)
  function open(){
    controls.length=0
    box=document.createElement('aside')
    box.style.cssText='position:fixed;top:12vh;right:2vw;width:min(370px,85vw);max-height:70vh;overflow:auto;z-index:2147483646;padding:16px;background:#141021f7;color:white;border:1px solid #8753ad;font:14px/1.5 system-ui;pointer-events:auto'
    for(const event of ['pointerdown','pointermove','pointerup','mousedown','mousemove','mouseup','wheel','click'])
      box.addEventListener(event,e=>e.stopPropagation())
    title=document.createElement('strong')
    title.style.cssText='display:block;margin-right:60px;color:#e1adff;cursor:grab;touch-action:none;user-select:none;padding:3px 0 9px'
    title.title='Drag to move the Hive tracker'
    const close=document.createElement('button')
    close.textContent='Close'
    close.style.cssText='float:right;cursor:pointer;color:white;background:#4a305d;border:0;padding:4px 9px'
    close.onclick=()=>{box.remove();box=null}
    body=document.createElement('div')
    // Keep the guide outside the countdown rows. A timer redraw must
    // leave the reader's scroll position and open controls intact.
    const guide=document.createElement('details')
    const summary=document.createElement('summary')
    summary.textContent='Field guide & campaign settings'
    summary.style.cssText='color:#ffcf91;cursor:pointer;padding:8px 0'
    guide.replaceChildren(summary)
    const line=text=>{
      const row=document.createElement('div')
      row.textContent=text
      row.style.cssText='margin:6px 0;color:#e7deed'
      guide.append(row)
      return row
    }
    for(const [key,label] of [['packScale','Reinforcement size'],['durationScale','Stage and Ark production time']]){
      const row=line(label+' ')
      for(const scale of choices){
        const b=document.createElement('button')
        b.textContent=Math.round(scale*100)+'%'
        b.style.cssText='cursor:pointer;margin:2px;color:white;background:#4a305d;border:1px solid #987ea9;padding:4px'
        const select=(button,selected)=>{
          button.disabled=selected
          button.style.background=selected?'#e1adff':'#4a305d'
          button.style.color=selected?'#22152e':'white'
          button.style.cursor=selected?'default':'pointer'
        }
        select(b,tuning(ledger(current),key)===scale)
        controls.push({b,key,scale,select})
        b.onclick=()=>{
          change(key,scale)
          syncSettings()
        }
        row.append(b)
      }
    }
    line('The highlighted choice is active. New rolls only. 100% is standard. Shorter times speed up spread.')
    line('Send food cargo to permanent settlements. Temporary FOBs use supplies for missing rations. Clear every numbered post before the first one rebuilds.')
    for(const [sp,notes] of Object.entries(fieldNotes))line(types[sp][0]+' • '+notes[2])
    line('Skyreaver • Use anti-drone fire. Destroy Spore Spires and Hive Lances before flying in.')
    line('Hive Broodmother • Look for the crown on wave 9. Kill nearby Skitterlings to deny her 80 HP meals every 3 seconds. Only the final wave mother purges a world.')
    line('Hive World • Squad healing halved in combat and for 10 seconds afterward.')
    line('Acid spit • 16 damage per second for 8 seconds, 14 AP. Blocks Atlas recharge and bypasses 50% of shields. Break sight to avoid another hit.')
    box.replaceChildren(close,title,body,guide)

    // Capture keeps delivering moves even when a fast drag leaves the
    // header. Only rebuild the rows during a timer tick. Removing the
    // header would also release capture in the middle of a drag.
    let grab
    title.onpointerdown=e=>{
      if(e.button!==0||grab)return
      e.preventDefault()
      const rect=box.getBoundingClientRect()
      grab={id:e.pointerId,x:e.clientX-rect.left,y:e.clientY-rect.top}
      title.setPointerCapture(e.pointerId)
      title.style.cursor='grabbing'
    }
    title.onpointermove=e=>{
      if(grab&&grab.id===e.pointerId){
        position={x:e.clientX-grab.x,y:e.clientY-grab.y}
        place()
      }
    }
    title.onlostpointercapture=title.onpointercancel=title.onpointerup=e=>{
      if(grab?.id===e.pointerId){grab=null;title.style.cursor='grab'}
    }
    document.body.append(box)
    draw()
  }
  function draw(){
    const h=ledger(current)
    if(!box||!h)return
    second=Math.floor(h.clock)
    const rows=[]
    for(const s of current.systems)for(const p of s.planets){
      const a=h.worlds[p.id]
      if(a)rows.push({name:s.name+' / '+p.name,stage:a.stage,left:a.left,colony:a,sites:p.sites})
    }

    // Show mature colonies first. Sort matching stages by system and planet
    // name so the list stays easy to scan after every refresh.
    rows.sort((a,b)=>b.stage-a.stage||a.name.localeCompare(b.name))
    title.textContent='⠿  VORAXIS HIVE    •    '+rows.length+' infected'
    body.replaceChildren()
    const add=(text,color)=>{
      const line=document.createElement('div')
      line.textContent=text
      line.style.cssText='padding:7px 0;border-bottom:1px solid #483657;color:'+color
      body.append(line)
    }
    add('Swarms ×'+mobScale(current)+' • Creature HP and damage +'+difficultyStep(current)*10+'% • One boss','#e1adff')
    if(h.ark){
      const a=h.ark,s=current.systems.find(x=>x.id===a.system)
      const name=id=>current.systems.flatMap(x=>x.planets).find(p=>p.id===id)?.name
      const status=a.battle!=null?'Orbital battle':a.left>0?'Arrival in '+clockText(a.left):'In orbit'
      add('Spore Ark • '+(name(a.from)||'Deep space')+' → '+s?.name+' / '+name(a.to)+' • '+status,'#ffbf78')
      add('Meet the Ark in orbit to stop its spores.','#e1adff')
    }
    for(const patient of Object.values(h.infections||{})){
      const status=patient.until==null?'Extract for treatment':Math.max(0,Math.ceil(patient.until-current.time))+'s remaining'
      add('Infection • '+patient.name+' • '+status,'#ffbf78')
    }
    const minutes=t=>Math.ceil(t/minute)+' min'
    const production=h.arkWait==null?'':h.arkWait>0?
      'Next Ark ready in '+minutes(h.arkWait)+' • ':'Ark ready, awaiting a route • '
    add(rows.length?production+'Select Voraxis Outposts in Site List. Destroy each spire and its guards.':'No active infestation.','#c6c0d5')
    for(const r of rows){
      const status=r.stage===3?'Until purged':minutes(r.left)+' to '+levels[r.stage+1]
      const a=r.colony
      for(const [id,end] of Object.entries(a.fobReadyAt||{})){
        if(end<=current.time)continue
        const site=r.sites?.find(s=>s.id===id)
        if(site)add('Fortify '+site.name+' • '+clockText(end-current.time)+' remaining','#e1adff')
      }
      const progress=a.cleared.length+'/'+required(a)+' outposts cleared'
      const next=a.rebuildLeft!=null?' • #'+a.cleared[0]+' rebuilds in '+clockText(a.rebuildLeft):''
      add(levels[r.stage]+' · '+r.name+' · '+status+' • Food −'+foodLoss[r.stage]+'% · Supply −'+supplyLoss[r.stage]+'% • '+progress+next+(unlocked(a)?' • '+bossName(a)+' unlocked':''),['','#bdc5da','#ffcf91','#fa97b2'][r.stage])
    }
    place()
  }
  // The new registerAction API accepts Shift and Alt but cannot bind Ctrl.
  // Keep the original chord here so it won't claim the game's H or Shift+H.
  window.addEventListener('keydown',e=>{
    if(e.repeat||!e.ctrlKey||!e.shiftKey||e.code!=='KeyH'||!ledger(current))return

    // Once the shortcut matches, keep the same key press from also issuing
    // a game command. Pressing it a second time removes the panel.
    e.preventDefault()
    e.stopPropagation()
    if(box){box.remove();box=null;return}
    open()
  },true)
  return c=>{

    // Only redraw an open panel when the displayed second changes or a
    // different campaign loads. This avoids rebuilding it every frame.
    const changed=c!==current
    current=c
    if(box&&changed){box.remove();box=null;return}
    if(box)syncSettings()
    if(box&&(changed||second!==Math.floor(ledger(c)?.clock)))draw()
  }
}

// 15. Turning army slots into alien creatures
// Keep the unit the game created. Its ID connects the army, the targeting
// system and the mission's casualty count. Replacing that object outright
// would leave the commander waiting for a soldier who no longer exists.
const roles={
  runner:'vxSkitter',raider:'vxClaw',marksman:'vxSpine',officer:'vxGuard',
  heavy:'vxSiege',corpsman:'vxMother',grenadier:'vxSpine',rocketeer:'vxSpine',
  shield:'vxSiege',zealot:'vxClaw',stalker:'vxSkitter',sapper:'vxGuard'
}
function belongs(u){
  const key=u.ai?.faction||u.faction
  return key===hiveKey||(!key&&(u.ai?.roster||u.roster)===hiveKey)
}

export function installArmy(api,core,T){
  const Unit=core.hL, templates=core.hM
  const original=Unit.prototype.update
  const animals=new WeakMap(), scenes=new WeakMap()
  installDossiers(core,animals)
  const kind=role=>roles[role]||(/^(v_|d_)/.test(role)?'vxSiege':'vxClaw')

  // Share shapes and materials across the whole scene. The unit mesh owns
  // its model, so removing that unit also removes the alien from the scene.
  function dress(u,g,a){
    if(a.mesh===u.mesh&&a.slot.root.parent===u.mesh)return
    let rigs=scenes.get(g.scene)
    if(!rigs)scenes.set(g.scene,rigs=new Map())
    if(!rigs.has(a.sp))rigs.set(a.sp,makeRig(g,T,a.sp,true))
    const rig=a.rig=rigs.get(a.sp)
    if(a.slot)a.slot.root.removeFromParent()
    a.mesh=u.mesh
    u.body.pool=null
    // Dropnauts draws soldier arms separately from the torso. Hiding
    // the torso alone leaves a pair of hands floating over a Skitterling.
    // Our models include their own limbs, so skip that second drawing pass.
    u.body.armsBaked=true
    for(const child of u.mesh.children)child.visible=false
    u.mesh.scale.setScalar(1)
    a.slot=rig.attach(u.mesh)
  }

  // A wounded soldier becomes a wounded creature. Always start from the
  // species' own health limit. Multiplying the saved limit each time would
  // make an Ironclad Behemoth grow from 960 HP to 1,152 on its next load.
  // Preserve fractional HP too, since regeneration works between ticks.
  function setHealth(u,maxHp){
    if(u.maxHp===maxHp)return
    const health=u.maxHp>0?Math.min(1,u.hp/u.maxHp):1
    u.maxHp=maxHp
    u.hp=maxHp*health
  }

  function convert(u,g){
    if(animals.has(u))return animals.get(u)
    const sp=kind(u.role),def=core.za[speciesId(sp)]
    // Dropnauts already gives hostile soldiers 20% extra damage on
    // Ironclad. Remove that part of our bonus before sending the hit.
    // The game still applies the player's actual damage slider, including
    // Recruit's usual reduction. All three presets use the full HP bonus.
    const power=mobPower(g.campaign)
    const hitPower=hostilePower(g.campaign)
    const a={sp,def,hitPower,pos:u.pos,yaw:u.yaw||0,phase:0,stride:0,head:0,flinch:0,
      atk:0,death:0,fall:1,age:0,alive:true,scan:0,repath:0,bite:0,charge:0,hatch:hatchSeconds}
    animals.set(u,a)
    u.faction=u.roster=hiveKey
    identify(u,a)
    const colony=ledger(g.campaign)?.worlds[g.planet?.id]
    a.maxHp=Math.round((sp==='vxMother'?motherHp(colony):def.hp)*power)
    setHealth(u,a.maxHp)
    u.speed=def.speed[2]
    u.weapon=u.weaponKey='unarmed'
    // Keep the shared unarmed template untouched for other factions.
    u.w=piercing[sp]?{...core.eT.unarmed,...piercing[sp]}:core.eT.unarmed
    u.ammo=null
    u.grenades=0
    u.fearless=true
    u.blood='blight'
    u.frontArmour=0
    u.zones={head:0,torso:0,arm:0,leg:0}
    u.mods.tough=1/(1-def.armour)
    dress(u,g,a)
    return a
  }

  // Count the original soldier as the first creature in its pack. A runner
  // brings four Skitterlings on Recruit, eight on Veteran and sixteen on
  // Ironclad. That last pack needs fifteen new units because one is here
  // already. A corpsman represents a regular Broodmother. The unique Hive
  // Broodmother belongs to the final infestation wave in section 5.
  const spawning=new WeakSet()
  const formations=new WeakMap()
  const commandRoles=['runner','raider','marksman','officer','heavy','corpsman']
  function enlist(u,g){
    if(animals.has(u))return
    const a=convert(u,g)
    // Dropnauts restores a battle in two passes. It matches the original
    // map spawns to a pool of survivors, then recreates leftover survivors
    // with their saved signatures. Both passes call setup before restoring
    // saved fields. Skip both here or each reload would grow another army.
    // The same rule applies to companions and newly hatched Skitterlings.
    if(g._adopt?.pool||g._sigOverride){
      a.restoring=true
      // A surviving formation has already had its opening group. The
      // next reinforcement may bring its own pack, but cannot replace
      // entire castes the player eliminated before saving.
      if(g.scene&&g.site&&formations.get(g.scene)?.site!==g.site)
        formations.set(g.scene,{site:g.site,seen:new Set(commandRoles.map(role=>roles[role]))})
      return
    }
    if(spawning.has(g)||u.ai?.vxPack)return
    const size=a.sp==='vxSkitter'?4:a.sp==='vxClaw'?2:1
    a.pack=size*mobScale(g.campaign)-1
    a.form=true
  }

  // Army composition comes from the campaign. A company of runners can
  // otherwise fight an entire battle without any ranged support. Wait for
  // the first combat tick so we can see the other slots the game placed.
  // Fill only gaps in the opening group. Casualties and later reinforcements
  // must never trigger an endless supply of replacement heavy creatures.
  function formArmy(u,g){
    const field=g.scene
    if(!field||!g.site||!g.spawnEnemy||!g.nav)return
    let formation=formations.get(field)
    if(!formation||formation.site!==g.site){
      formation={site:g.site,seen:new Set()}
      formations.set(field,formation)
    }
    const seen=formation.seen
    if(seen.size===commandRoles.length)return
    for(const v of g.units)if(v.side==='hostile'&&belongs(v))
      seen.add(animals.get(v)?.sp||kind(v.role))
    // A blocked tile can stop one creature from arriving. Let another
    // original soldier try from its position, never a spawned companion.
    const scale=mobScale(g.campaign)
    for(const role of commandRoles)if(!seen.has(roles[role])&&companions(u,g,role,scale))
      seen.add(roles[role])
  }

  // A hatchling belongs beside its mother. Normal reinforcements can be
  // moved to the map edge, so tell the game we've already picked a cell.
  // Restore its previous setting even if another mod interrupts a spawn.
  function companions(u,g,role,count){
    const nav=g.nav,old=g._arrPut
    if(!nav||!g.spawnEnemy||spawning.has(g))return
    // Count the two light castes across the whole army. Several mothers
    // can hatch in one frame, so check the remaining space each time.
    // Specialists receive companions per original slot. A second heavy
    // slot should still bring its own Behemoths when the first is alive.
    const scale=mobScale(g.campaign)
    const cap=role==='runner'?36:role==='raider'?12:0
    if(cap){
      let room=cap*scale
      for(const v of g.units)if(v.alive&&!v.dead&&belongs(v)&&
        (animals.get(v)?.sp||kind(v.role))===roles[role])room--
      count=Math.min(count,room)
    }
    if(count<=0)return
    spawning.add(g)
    try{
      g._arrPut=true
      // Two adjacent packs can choose the same tile. Try another angle
      // if the tile already holds a creature or a soldier. Keep the first
      // twelve attempts identical on every difficulty. Larger formations
      // can search wider rings, with a limit even at a blocked doorway.
      let remaining=count
      for(let i=0;i<12*scale&&remaining>0;i++){
        const angle=i*2.4+u.yaw,r=2+(i%6)*.4+Math.floor(i/12)
        const cell=nav.nearestFree(u.pos.x+r*Math.sin(angle),u.pos.z+r*Math.cos(angle),2)
        if(!cell)continue
        const x=nav.minX+cell[0]+.5,z=nav.minZ+cell[1]+.5
        if(Math.hypot(x-u.pos.x,z-u.pos.z)<1||!nav.los(u.pos.x,u.pos.z,x,z))continue
        if(g.units.some(v=>active(v)&&Math.hypot(v.pos.x-x,v.pos.z-z)<.9))continue
        const unit=g.spawnEnemy(x,z,{mode:'assault',faction:hiveKey,roster:hiveKey,team:u.ai?.team,vxPack:true},role)
        if(unit)remaining--
      }
      return remaining<count
    }finally{
      spawning.delete(g)
      g._arrPut=old
    }
  }

  // Intercept the normal setup before a vehicle or drone role can create
  // a second unit. For a spawn with no faction, let the game resolve the
  // site's owner first. A non-Hive unit keeps its usual equipment and AI.
  for(const template of new Set(Object.values(templates))){
    const setup=template.setup
    if(typeof setup!=='function')continue
    template.setup=function(u,g,...rest){
      // Anonymous patrols inherit their faction from the landing site.
      // Resolve this before a heavy slot can turn into a crewed vehicle.
      if(u.side==='hostile'&&!u.ai?.faction&&!u.ai?.roster&&!u.faction&&!u.roster&&core.iq(g)===hiveKey)
        u.faction=hiveKey
      if(u.side==='hostile'&&belongs(u)){enlist(u,g);return}
      const result=setup.call(this,u,g,...rest)
      if(u.side==='hostile'&&belongs(u)&&!u.replacement)enlist(u,g)
      return result
    }
  }

  // Look for opponents four times a second instead of checking every
  // possible pair on every frame. Never target a member of the same Hive.
  function scan(u,g,a){
    let best=Infinity
    a.target=null
    a.boost=false
    for(const v of g.units){
      if(v===u||!active(v))continue
      const d=distance(u,v)
      if(belongs(v)){
        const sp=animals.get(v)?.sp
        if(sp==='vxGuard'&&d<24)a.boost=true
        continue
      }
      if(v.civilian||v.neutral||typeof v.damage!=='function'||!core.e1(u,v,g))continue
      const score=d*(a.sp==='vxSiege'&&v.isVehicle ? .5 : 1)
      if(score<best){best=score;a.target=v}
    }
  }

  function battle(u,g,a,dt){
    if(a.form){a.form=false;formArmy(u,g)}
    if(a.pack){
      const count=a.pack
      a.pack=0
      // A vehicle slot can represent a Behemoth too. Use its creature's
      // standard role so the extra units never call a vehicle crew.
      companions(u,g,commandRoles.find(role=>roles[role]===a.sp),count)
    }
    a.age+=dt
    a.bite-=dt
    a.charge=Math.max(0,a.charge-dt)
    a.atk=a.atk>0&&a.atk+dt/.38<1?a.atk+dt/.38:0
    a.flinch=Math.max(0,1-(g.time-u.lastHit)*4)
    if((a.scan-=dt)<=0||a.target&&!active(a.target)){
      scan(u,g,a)
      a.scan=.25
    }
    const t=a.target,def=a.def
    const plan=a.sp==='vxMother'&&t&&broodPlan(u,t,a,g.units.filter(v=>v!==u&&active(v)&&belongs(v)),dt)
    // Hatch through the normal spawn function. Each new Skitterling gets
    // a real battle ID. Twice as many mothers already produce twice as
    // many hatchlings, so each individual clutch stays the same size.
    if(plan&&((a.hatch-=dt)<=0||plan.alarm)){
      a.hatch=hatchSeconds
      companions(u,g,'runner',hatchCount)
    }
    const d=t?distance(u,t):Infinity
    const reach=a.sp==='vxSpine'?quillReach(g,a,t):def.reach
    const clear=t&&d<=Math.max(27,reach)&&g.nav.los(u.pos.x,u.pos.z,t.pos.x,t.pos.z)
    if(a.sp==='vxSiege'&&!a.charge&&clear&&d>8)a.charge=11
    const rushing=a.charge>8&&a.charge<=10
    u.speed=a.charge>10 ? .1 : rushing?12:def.speed[2]*(a.boost?1.18:1)
    if(plan&&plan.advance)u.speed=def.speed[0]
    const canHit=clear&&d<=reach&&(!plan||a.bite<=0)
    // Infantry stop to aim when they have a target. Give the pathfinder
    // a destination and set the combat target only once we are in reach.
    u.target=canHit?t:null
    const goal=plan?plan.goal:t?.pos||u.ai?.goal||u.ai?.obj||u.ai?.home
    if(plan&&!goal){u.path=null;a.repath=0}
    if(canHit){
      u.path=null
      u.yaw=Math.atan2(t.pos.x-u.pos.x,t.pos.z-u.pos.z)
      if(a.bite<=0){
        a.atk=.001
        a.bite=def.bite*(a.boost ? .8 : 1)
        u.lastShot=g.time
        const vxAttack=a.sp==='vxSpine'?'quill':a.sp==='vxSiege'?(rushing?'charge':'horns'):null
        t.damage((rushing?44:def.damage)*a.hitPower,u,g,{zone:'torso',...piercing[a.sp],vxAttack})
      }
    }else if(goal&&(a.repath-=dt)<=0){
      a.repath=.7
      u.setPath(g.nav.findPath(u.pos.x,u.pos.z,goal.x,goal.z))
    }
    const moving=u.stepMove(dt,g,g.nav)
    u.stepSep(dt,g,g.nav,moving)
    a.phase=(a.phase+dt*(moving?3:.25))%1
    a.stride=moving?1:0
    a.pos=u.pos
    a.yaw=u.yaw
    // Navigation uses the flat map. Sample terrain separately so the
    // creature and selection ring follow ramps and hills together.
    u.gy=core.pT(g,u.pos.x,u.pos.z)
    u.mesh.position.set(u.pos.x,u.gy,u.pos.z)
    u.mesh.rotation.y=u.yaw
    u.ring.position.set(u.pos.x,u.gy+.08,u.pos.z)
    u.ring.visible=!!u.selected
    a.hp=u.hp
    a.maxHp=u.maxHp
    a.rig.put(a.slot,a,true,true)
  }

  // Saves can reconstruct a unit without calling spawnEnemy. Catch it on
  // the first update too. The original update still handles death and
  // removal, including the standard victory and defeat checks.
  Unit.prototype.update=function(dt,g){
    let a=animals.get(this)
    if(!a&&this.side==='hostile'&&belongs(this)&&this.alive)a=convert(this,g)
    if(!a||!this.alive){
      return original.call(this,dt,g)
    }
    // The saved HP arrive after setup. Apply the new limit once here so
    // units from an older save keep the same fraction of health left.
    if(a.restoring){setHealth(this,a.maxHp);a.restoring=false}
    // The game can roll a human name after setup has already finished.
    // Restore the species on the first tick and after a save is loaded.
    // The voice system recognises the stalker archetype as a creature.
    // Keep role unchanged so a saved heavy still becomes a Behemoth
    // when we load it again, even though both use the same animal sounds.
    if(this.name!==a.def.name||this.ident!==a.identity)identify(this,a)
    if(this.archetype!=='stalker')this.archetype='stalker'
    dress(this,g,a)
    if(!this.mounted&&!this.boarded&&!this.extracted&&!(this.frozen>g.time)){
      // Heal the actual army unit before copying HP to its visual model.
      regenerate(this,dt)
      feed(g,this,a.sp,a,dt,g.units,animals)
      battle(this,g,a,dt)
    }
  }
}

// 16. What the player sees when inspecting a Hive creature
// The game keeps two names. Combat uses the unit's name, while the card
// and casualty messages can read a cached person called ident. A nickname
// even takes priority over the full name. Give the creature a fresh record
// so a previous soldier's nickname and life story cannot follow it.
const fieldNotes={
  vxSkitter:['Swarm scout','Mandibles','Hunts in packs. A single bite is weak, but the pack can surround a wounded soldier.'],
  vxClaw:['Close assault','Scythe claws','Hunts in pairs and strikes from just beyond biting distance.'],
  vxSpine:['Ranged hunter','Quill shot','10 AP at rifle range. Bypasses 25% of Atlas shielding. Poor visibility forces it closer.'],
  vxGuard:['Brood leader','Blade arms','Nearby Hive creatures move faster and attack more often while this Warrior lives.'],
  vxSiege:['Siege beast','Ramming horns','14 AP. Half the damage bypasses Atlas shields, rising to 75% during a charge.'],
  vxMother:['Brood carrier','Crushing jaws','Hatches up to ten Skitterlings at a time. Killing this army brood carrier leaves the planetary nest intact.']
}
function identify(u,a){
  const [title,,trait]=fieldNotes[a.sp]
  const name=a.def.name
  u.name=name
  a.identity=u.ident={name,first:name,last:'',nick:'',rank:'',title,
    role:title,roleKey:u.role,ageBand:title,trait,culture:'voraxis',seed:u.id??0}
}

// Draw one side of a face on an eight-column grid and mirror it. Each
// species has a different crest. The eyes and jaw share the same palette
// as the models in section 6. A dot leaves the background visible.
const crests={
  vxSkitter:['........','........','.....vvv','...vvppp','..vppppv','..ppvvvv'],
  vxClaw:   ['.b......','.bb.....','..b...vv','..vb.vpp','..vvpppv','..ppvvvv'],
  vxSpine:  ['..b.b.b.','..b.b.b.','..vbvbvb','..pppppp','..vppppv','..vpvvvv'],
  vxGuard:  ['.......b','......bo','..b..bop','..vbvopp','.vvppppv','.ppvvvvv'],
  vxSiege:  ['.b......','.bb.....','.bbb.vvv','.bbvpppp','vvvvpppv','vppvvvvv'],
  vxMother: ['.....ooo','...oovvv','..ovvppp','.ovppppp','.ovppppv','..vpvvvv']
}
function portrait(sp){
  const colors={p:'#b36fe1',v:'#64358e',b:'#ffe0ad',o:'#ff951f',d:'#251331'}
  const rows=[...crests[sp],'..vddppv','..vbodpp','...voodd','...bvdvv',
    '...bvdbd','...b.dbv','....b.dv','.....b.b','.......b','........']
  let pixels=''
  rows.forEach((row,y)=>[...row,...[...row].reverse()].forEach((c,x)=>{
    if(colors[c])pixels+=`<rect x="${x}" y="${y}" width="1" height="1" fill="${colors[c]}"/>`
  }))
  return encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">${pixels}</svg>`)
}

function installDossiers(core,animals){
  // Dropnauts calls each entry in this list when it builds an NPC card.
  // The marker on our attack row scopes every style to that one card.
  // Switching to a human immediately restores the game's own portrait.
  if(!Array.isArray(core.Rb)||!Object.isExtensible(core.Rb)||typeof document==='undefined'||!document.head)return
  core.Rb.push(u=>{
    const a=animals.get(u)
    if(!a)return ''
    const [,,armour]=types[a.sp]
    return `<dt data-vx="${a.sp}">Attack</dt><dd>${fieldNotes[a.sp][1]}</dd>`+
      `<dt>Carapace</dt><dd>${Math.round(armour*100)}% armour</dd>`
  })
  if(document.getElementById('voraxis-dossiers'))return
  const style=document.createElement('style')
  style.id='voraxis-dossiers'
  // Keep the live condition, search status and other mods' rows. The
  // first pair describes a firearm and the pair after condition describes
  // worn armour. Neither describes a creature's natural weapons or shell.
  const card='.dz-npc:has(dt[data-vx])'
  style.textContent=`
    ${card} .dz-pt, ${card} .dz-role, ${card} .dz-rank,
    ${card} .dz-dl > :nth-child(-n+2),
    ${card}:not(.is-dead) .dz-dl > .npc-cond + dt:not([data-vx]),
    ${card}:not(.is-dead) .dz-dl > .npc-cond + dt:not([data-vx]) + dd {display:none}
    ${card} .dz-head::before {content:"";flex:none;width:48px;height:48px;
      border:1px solid #9760b7;background:#231a30 var(--vx-face) center/contain no-repeat}
    ${Object.keys(crests).map(sp=>`.dz-npc:has(dt[data-vx="${sp}"]){--vx-face:url("data:image/svg+xml,${portrait(sp)}")}`).join('\n')}
  `
  document.head.append(style)
}

// 17. The Spore Ark
// Dropnauts gives a ship its own position, heading, firing arcs and health.
// Keep that moving parent. We only supply the living shell beneath it, so
// the weapons, target marker and model always follow the same coordinates.
// The bow points along positive X, height is Y and the two flanks are ±Z.
function growArk(T){
  const recipe={"id":"local.voraxis:sporeArk","name":"Spore Ark","tiles":{"void":{"color":"#170f29","emissive":"#080510"},"blood":{"color":"#962348","emissive":"#390a21"},"sinew":{"color":"#ea445f","emissive":"#af0921"},"violet":{"color":"#8241ae","emissive":"#391258"},"edge":{"color":"#c282ec","emissive":"#552273"},"bone":{"color":"#f6d6ae","emissive":"#4f301c"},"indigo":{"color":"#4c286e","emissive":"#220838"},"organ":{"color":"#ff6727","emissive":"#df2609"},"gold":{"color":"#ffcf61","emissive":"#fd7903"},"chitin":{"color":"#302047","emissive":"#190b26"},"amber":{"color":"#ff961c","emissive":"#ff4c02"},"horn":{"color":"#ac6e62","emissive":"#35101c"}},"parts":[{"joint":"body","tile":"void","op":"shell","w":78,"h":17,"d":29,"x":-2,"y":11},{"joint":"body","tile":"blood","op":"shell","w":58,"h":21,"d":34,"x":-12,"y":12},{"joint":"body","tile":"sinew","op":"shell","w":36,"h":18,"d":28,"x":-25,"y":13},{"joint":"body","tile":"violet","op":"shell","w":25,"h":16.368,"d":26.784,"x":22,"y":14,"rz":-0.35},{"joint":"body","tile":"edge","op":"cone","r":4.8,"h":19.70084,"depthRadius":5.4,"seg":6,"x":13.5,"y":17.74,"rz":1.30326},{"joint":"body","tile":"bone","op":"cone","r":2.7,"h":19.2018,"depthRadius":3.15,"seg":6,"x":11.5,"y":20.088,"rz":1.08721},{"joint":"body","tile":"indigo","op":"shell","w":25,"h":20.592,"d":33.696,"x":11,"y":14,"rz":-0.35},{"joint":"body","tile":"edge","op":"cone","r":4.8,"h":20.09798,"depthRadius":5.4,"seg":6,"x":2.5,"y":22.06,"rz":1.23872},{"joint":"body","tile":"bone","op":"cone","r":2.7,"h":20.37542,"depthRadius":3.15,"seg":6,"x":0.5,"y":25.272,"rz":0.98693},{"joint":"body","tile":"violet","op":"shell","w":25,"h":22,"d":36,"y":14,"rz":-0.35},{"joint":"body","tile":"edge","op":"cone","r":4.8,"h":20.24846,"depthRadius":5.4,"seg":6,"x":-8.5,"y":23.5,"rz":1.21781},{"joint":"body","tile":"bone","op":"cone","r":2.7,"h":20.80865,"depthRadius":3.15,"seg":6,"x":-10.5,"y":27,"rz":0.95613},{"joint":"body","tile":"indigo","op":"shell","w":25,"h":20.592,"d":33.696,"x":-11,"y":14,"rz":-0.35},{"joint":"body","tile":"edge","op":"cone","r":4.8,"h":20.09798,"depthRadius":5.4,"seg":6,"x":-19.5,"y":22.06,"rz":1.23872},{"joint":"body","tile":"bone","op":"cone","r":2.7,"h":20.37542,"depthRadius":3.15,"seg":6,"x":-21.5,"y":25.272,"rz":0.98693},{"joint":"body","tile":"violet","op":"shell","w":25,"h":16.368,"d":26.784,"x":-22,"y":14,"rz":-0.35},{"joint":"body","tile":"edge","op":"cone","r":4.8,"h":19.70084,"depthRadius":5.4,"seg":6,"x":-30.5,"y":17.74,"rz":1.30326},{"joint":"body","tile":"bone","op":"cone","r":2.7,"h":19.2018,"depthRadius":3.15,"seg":6,"x":-32.5,"y":20.088,"rz":1.08721},{"joint":"body","tile":"organ","op":"shell","w":16,"h":11,"d":11,"x":34,"y":11.7,"spore":true},{"joint":"body","tile":"gold","op":"cone","r":3.1,"h":13,"depthRadius":3.2,"seg":6,"x":38.5,"y":12,"rz":-1.5708},{"joint":"body","tile":"chitin","op":"shell","w":27,"h":15,"d":13,"x":24.5,"y":11.5,"z":-9,"rz":-0.06},{"joint":"body","tile":"violet","op":"shell","w":22,"h":12,"d":14,"x":26,"y":14,"z":-8,"ry":-0.13,"rz":-0.3},{"joint":"body","tile":"amber","op":"shell","w":10,"h":3.8,"d":4.8,"x":32.4,"y":14.8,"z":-11,"ry":-0.46,"rz":-0.21},{"joint":"body","tile":"horn","op":"cyl","r":4.2,"h":10.48809,"depthRadius":4.3,"seg":6,"x":34,"y":9.5,"z":-11.5,"rx":-1.89255,"rz":-1.26452},{"joint":"body","tile":"bone","op":"cone","r":5,"h":18.41413,"depthRadius":4.3,"seg":7,"x":44.6,"y":11,"z":-8.1,"rx":1.19707,"rz":-0.93354},{"joint":"body","tile":"bone","op":"cone","r":2.6,"h":16.55295,"depthRadius":2.7,"seg":5,"x":36,"y":6.5,"z":-4.5,"rx":2.35619,"rz":-1.3116},{"joint":"body","tile":"chitin","op":"cone","r":7.4,"h":32.13019,"depthRadius":8,"seg":6,"x":7.34,"y":12.5,"z":-20.04,"rx":-1.52554,"rz":0.81219},{"joint":"body","tile":"violet","op":"cone","r":5.9,"h":30.69329,"depthRadius":5.4,"seg":5,"x":8.37,"y":14.75,"z":-20.01,"rx":-1.54583,"rz":0.85997},{"joint":"body","tile":"bone","op":"cone","r":2.968,"h":22.24106,"depthRadius":3.922,"seg":5,"x":-2.73,"y":13,"z":-28.271,"rx":-1.78436,"rz":1.13263},{"joint":"body","tile":"amber","op":"shell","w":9.268,"h":8.208,"d":8.314,"x":16.5,"y":16.1,"z":-14,"spore":true},{"joint":"body","tile":"indigo","op":"cone","r":7.4,"h":29.77255,"depthRadius":8,"seg":6,"x":-4.125,"y":13,"z":-18.955,"rx":-1.47378,"rz":0.80447},{"joint":"body","tile":"violet","op":"cone","r":5.9,"h":28.43337,"depthRadius":5.4,"seg":5,"x":-3.1375,"y":15.25,"z":-18.9675,"rx":-1.49022,"rz":0.85607},{"joint":"body","tile":"bone","op":"cone","r":2.73,"h":20.44972,"depthRadius":3.6075,"seg":5,"x":-13.3875,"y":13.875,"z":-26.64625,"rx":-1.77425,"rz":1.13345},{"joint":"body","tile":"amber","op":"shell","w":8.605,"h":7.63,"d":7.7275,"x":4.1,"y":16.1,"z":-13.68,"spore":true},{"joint":"body","tile":"chitin","op":"cone","r":7.4,"h":27.46155,"depthRadius":8,"seg":6,"x":-15.59,"y":13.5,"z":-17.87,"rx":-1.41436,"rz":0.79376},{"joint":"body","tile":"violet","op":"cone","r":5.9,"h":26.21799,"depthRadius":5.4,"seg":5,"x":-14.645,"y":15.75,"z":-17.925,"rx":-1.42588,"rz":0.84959},{"joint":"body","tile":"bone","op":"cone","r":2.492,"h":18.65884,"depthRadius":3.293,"seg":5,"x":-24.045,"y":14.75,"z":-25.0215,"rx":-1.76215,"rz":1.13438},{"joint":"body","tile":"amber","op":"shell","w":7.942,"h":7.052,"d":7.141,"x":-8.3,"y":16.1,"z":-13.36,"spore":true},{"joint":"body","tile":"indigo","op":"cone","r":7.4,"h":25.21,"depthRadius":8,"seg":6,"x":-27.055,"y":14,"z":-16.785,"rx":-1.34596,"rz":0.7789},{"joint":"body","tile":"violet","op":"cone","r":5.9,"h":24.05947,"depthRadius":5.4,"seg":5,"x":-26.1525,"y":16.25,"z":-16.8825,"rx":-1.35125,"rz":0.83933},{"joint":"body","tile":"bone","op":"cone","r":2.254,"h":16.86857,"depthRadius":2.9785,"seg":5,"x":-34.7025,"y":15.625,"z":-23.39675,"rx":-1.74742,"rz":1.13543},{"joint":"body","tile":"amber","op":"shell","w":7.279,"h":6.474,"d":6.5545,"x":-20.7,"y":16.1,"z":-13.04,"spore":true},{"joint":"body","tile":"indigo","op":"shell","w":23,"h":12,"d":14,"x":-29,"y":17,"z":-7,"ry":-0.15,"rz":-0.23},{"joint":"body","tile":"violet","op":"cone","r":5,"h":24.10394,"depthRadius":6.4,"seg":6,"x":-40,"y":19,"z":-11.5,"rx":-1.15257,"rz":1.14988},{"joint":"body","tile":"bone","op":"cone","r":2.5,"h":16.09348,"depthRadius":2.3,"seg":6,"x":-46.5,"y":20.5,"z":-13.5,"rx":-1.03038,"rz":1.20004},{"joint":"body","tile":"edge","op":"cone","r":3.15,"h":22.58318,"depthRadius":4,"seg":5,"x":10.5,"y":20.5,"z":-13,"rx":-0.96007,"rz":0.99975},{"joint":"body","tile":"organ","op":"shell","w":12,"h":7,"d":6,"x":-32,"y":12,"z":-3.1,"spore":true},{"joint":"body","tile":"indigo","op":"cone","r":4.1,"h":15.37563,"depthRadius":3.8,"seg":5,"x":-38,"y":9.45,"z":-6.1,"rx":-1.90747,"rz":1.14457},{"joint":"body","tile":"edge","op":"cone","r":2.4,"h":15.9402,"depthRadius":2.2,"seg":5,"x":-41,"y":10.25,"z":-6.7,"rx":-1.90499,"rz":1.07226},{"joint":"body","tile":"gold","op":"shell","w":12,"h":7,"d":6,"x":-32,"y":12,"z":-7.45,"spore":true},{"joint":"body","tile":"violet","op":"cone","r":4.1,"h":18.34428,"depthRadius":3.8,"seg":5,"x":-39.25,"y":11.425,"z":-11.35,"rx":-1.33792,"rz":1.11854},{"joint":"body","tile":"edge","op":"cone","r":2.4,"h":18.85471,"depthRadius":2.2,"seg":5,"x":-42.25,"y":12.25,"z":-11.95,"rx":-1.40565,"rz":1.06567},{"joint":"body","tile":"organ","op":"shell","w":12,"h":7,"d":6,"x":-32,"y":12,"z":-11.8,"spore":true},{"joint":"body","tile":"indigo","op":"cone","r":4.1,"h":22.06354,"depthRadius":3.8,"seg":5,"x":-40.5,"y":13.4,"z":-16.6,"rx":-1.02732,"rz":1.03753},{"joint":"body","tile":"edge","op":"cone","r":2.4,"h":22.53641,"depthRadius":2.2,"seg":5,"x":-43.5,"y":14.25,"z":-17.2,"rx":-1.09977,"rz":1.00298},{"joint":"body","tile":"chitin","op":"shell","w":27,"h":15,"d":13,"x":24.5,"y":11.5,"z":9,"rz":-0.06},{"joint":"body","tile":"violet","op":"shell","w":22,"h":12,"d":14,"x":26,"y":14,"z":8,"ry":0.13,"rz":-0.3},{"joint":"body","tile":"amber","op":"shell","w":10,"h":3.8,"d":4.8,"x":32.4,"y":14.8,"z":11,"ry":0.46,"rz":-0.21},{"joint":"body","tile":"horn","op":"cyl","r":4.2,"h":10.48809,"depthRadius":4.3,"seg":6,"x":34,"y":9.5,"z":11.5,"rx":1.89255,"rz":-1.26452},{"joint":"body","tile":"bone","op":"cone","r":5,"h":18.41413,"depthRadius":4.3,"seg":7,"x":44.6,"y":11,"z":8.1,"rx":-1.19707,"rz":-0.93354},{"joint":"body","tile":"bone","op":"cone","r":2.6,"h":16.55295,"depthRadius":2.7,"seg":5,"x":36,"y":6.5,"z":4.5,"rx":-2.35619,"rz":-1.3116},{"joint":"body","tile":"chitin","op":"cone","r":7.4,"h":32.13019,"depthRadius":8,"seg":6,"x":7.34,"y":12.5,"z":20.04,"rx":1.52554,"rz":0.81219},{"joint":"body","tile":"violet","op":"cone","r":5.9,"h":30.69329,"depthRadius":5.4,"seg":5,"x":8.37,"y":14.75,"z":20.01,"rx":1.54583,"rz":0.85997},{"joint":"body","tile":"bone","op":"cone","r":2.968,"h":22.24106,"depthRadius":3.922,"seg":5,"x":-2.73,"y":13,"z":28.271,"rx":1.78436,"rz":1.13263},{"joint":"body","tile":"amber","op":"shell","w":9.268,"h":8.208,"d":8.314,"x":16.5,"y":16.1,"z":14,"spore":true},{"joint":"body","tile":"indigo","op":"cone","r":7.4,"h":29.77255,"depthRadius":8,"seg":6,"x":-4.125,"y":13,"z":18.955,"rx":1.47378,"rz":0.80447},{"joint":"body","tile":"violet","op":"cone","r":5.9,"h":28.43337,"depthRadius":5.4,"seg":5,"x":-3.1375,"y":15.25,"z":18.9675,"rx":1.49022,"rz":0.85607},{"joint":"body","tile":"bone","op":"cone","r":2.73,"h":20.44972,"depthRadius":3.6075,"seg":5,"x":-13.3875,"y":13.875,"z":26.64625,"rx":1.77425,"rz":1.13345},{"joint":"body","tile":"amber","op":"shell","w":8.605,"h":7.63,"d":7.7275,"x":4.1,"y":16.1,"z":13.68,"spore":true},{"joint":"body","tile":"chitin","op":"cone","r":7.4,"h":27.46155,"depthRadius":8,"seg":6,"x":-15.59,"y":13.5,"z":17.87,"rx":1.41436,"rz":0.79376},{"joint":"body","tile":"violet","op":"cone","r":5.9,"h":26.21799,"depthRadius":5.4,"seg":5,"x":-14.645,"y":15.75,"z":17.925,"rx":1.42588,"rz":0.84959},{"joint":"body","tile":"bone","op":"cone","r":2.492,"h":18.65884,"depthRadius":3.293,"seg":5,"x":-24.045,"y":14.75,"z":25.0215,"rx":1.76215,"rz":1.13438},{"joint":"body","tile":"amber","op":"shell","w":7.942,"h":7.052,"d":7.141,"x":-8.3,"y":16.1,"z":13.36,"spore":true},{"joint":"body","tile":"indigo","op":"cone","r":7.4,"h":25.21,"depthRadius":8,"seg":6,"x":-27.055,"y":14,"z":16.785,"rx":1.34596,"rz":0.7789},{"joint":"body","tile":"violet","op":"cone","r":5.9,"h":24.05947,"depthRadius":5.4,"seg":5,"x":-26.1525,"y":16.25,"z":16.8825,"rx":1.35125,"rz":0.83933},{"joint":"body","tile":"bone","op":"cone","r":2.254,"h":16.86857,"depthRadius":2.9785,"seg":5,"x":-34.7025,"y":15.625,"z":23.39675,"rx":1.74742,"rz":1.13543},{"joint":"body","tile":"amber","op":"shell","w":7.279,"h":6.474,"d":6.5545,"x":-20.7,"y":16.1,"z":13.04,"spore":true},{"joint":"body","tile":"indigo","op":"shell","w":23,"h":12,"d":14,"x":-29,"y":17,"z":7,"ry":0.15,"rz":-0.23},{"joint":"body","tile":"violet","op":"cone","r":5,"h":24.10394,"depthRadius":6.4,"seg":6,"x":-40,"y":19,"z":11.5,"rx":1.15257,"rz":1.14988},{"joint":"body","tile":"bone","op":"cone","r":2.5,"h":16.09348,"depthRadius":2.3,"seg":6,"x":-46.5,"y":20.5,"z":13.5,"rx":1.03038,"rz":1.20004},{"joint":"body","tile":"edge","op":"cone","r":3.15,"h":22.58318,"depthRadius":4,"seg":5,"x":10.5,"y":20.5,"z":13,"rx":0.96007,"rz":0.99975},{"joint":"body","tile":"organ","op":"shell","w":12,"h":7,"d":6,"x":-32,"y":12,"z":3.1,"spore":true},{"joint":"body","tile":"indigo","op":"cone","r":4.1,"h":15.37563,"depthRadius":3.8,"seg":5,"x":-38,"y":9.45,"z":6.1,"rx":1.90747,"rz":1.14457},{"joint":"body","tile":"edge","op":"cone","r":2.4,"h":15.9402,"depthRadius":2.2,"seg":5,"x":-41,"y":10.25,"z":6.7,"rx":1.90499,"rz":1.07226},{"joint":"body","tile":"gold","op":"shell","w":12,"h":7,"d":6,"x":-32,"y":12,"z":7.45,"spore":true},{"joint":"body","tile":"violet","op":"cone","r":4.1,"h":18.34428,"depthRadius":3.8,"seg":5,"x":-39.25,"y":11.425,"z":11.35,"rx":1.33792,"rz":1.11854},{"joint":"body","tile":"edge","op":"cone","r":2.4,"h":18.85471,"depthRadius":2.2,"seg":5,"x":-42.25,"y":12.25,"z":11.95,"rx":1.40565,"rz":1.06567},{"joint":"body","tile":"organ","op":"shell","w":12,"h":7,"d":6,"x":-32,"y":12,"z":11.8,"spore":true},{"joint":"body","tile":"indigo","op":"cone","r":4.1,"h":22.06354,"depthRadius":3.8,"seg":5,"x":-40.5,"y":13.4,"z":16.6,"rx":1.02732,"rz":1.03753},{"joint":"body","tile":"edge","op":"cone","r":2.4,"h":22.53641,"depthRadius":2.2,"seg":5,"x":-43.5,"y":14.25,"z":17.2,"rx":1.09977,"rz":1.00298}]}
  const hull=new T.J(),shapes=new Map()
  hull.name='Voraxis Spore Ark'
  const paints=Object.fromEntries(Object.entries(recipe.tiles).map(([k,t])=>[k,new T.t({...t,flatShading:true})]))
  for(const p of recipe.parts){
    const m=new T.v(shapeFor(T,shapes,p),paints[p.tile])
    m.position.set(p.x??0,p.y??0,p.z??0)
    m.rotation.set(p.rx??0,p.ry??0,p.rz??0)
    if(p.op==='shell')m.scale.set(p.w/2,p.h/2,p.d/2)
    else m.scale.set(p.r,p.h,p.depthRadius??p.r)
    if(p.spore)m.name='spore'
    hull.add(m)
  }
  return hull
}
function arkView(T){
  let template
  const grown=new WeakMap()
  return {update(dt,view){
    if(!view.campaign?.encounter)return
    // The space renderer creates a holder for each visible combatant.
    // Clone once per holder. Clones share geometry and paint, but each
    // has independent transforms so its breathing never moves a neighbour.
    for(const ext of view.ext){
      if(!(ext.ships instanceof Map))continue
      for(const ship of ext.ships.values()){
        if(ship.e?.cls!==arkClass||!ship.h)continue
        let sacs=grown.get(ship.h)
        if(!sacs){
          template??=growArk(T)
          const hull=template.clone()
          sacs=[]
          hull.traverse(m=>{if(m.name==='spore')sacs.push([m,m.scale.x])})
          for(const child of ship.h.children)child.visible=false
          ship.h.add(hull)
          grown.set(ship.h,sacs)
        }
        if(ship.glow)ship.glow.visible=false
        for(const [m,width] of sacs)m.scale.x=width*(1+.12*Math.sin(view.t*3+m.position.x*.12))
      }
    }
  }}
}


// 18. Feeding a forward operating base on an infested planet
// These percentages describe the part of each new harvest the Hive spoils.
// A greenhouse making five food per minute on a Hive world still makes
// 1.25. The food already sitting in storage belongs to the player.
// Each row starts at stage zero so a purge restores full output. Keep
// the two rows separate because a Hive world spoils three quarters of
// the harvest while its workshops still make half their usual supplies.
const foodLoss=[0,10,25,75]
const supplyLoss=[0,10,25,50]
const productionLoss=(c,p,rates)=> (rates[ledger(c)?.worlds?.[p?.id]?.stage]||0)/100
const liveLoss=(g,rates)=>g?.site&&g.site.status!=='lost'&&
  (g.site.mode==='fob'||g.site.mode==='outpost')?productionLoss(g.campaign,g.planet,rates):0
const foodHooks=new WeakSet(),lastLoss=new WeakMap()

// Wildlife usually leaves its own carcasses. Army encounters also create
// normal soldier bodies wearing alien models. Recognise both paths, even
// after the planet is purged. The burial worker treats undefined as
// "look for a machine" and null as "use the grave". Keep the burial job
// intact so workers can clear the ground and move on to the next body.
function refuseHiveMeat(g){
  for(const worker of g.units||[]){
    const job=worker.order
    if(job?.type!=='colonyBurial'||!job.body)continue
    const body=job.body
    if(!Object.hasOwn(types,caste(body))&&!belongs(body)&&body.ident?.culture!=='voraxis')continue
    if(job.vat){job.vatAt=null;job.bury=0;worker.path=null}
    job.vat=null
  }
}

function prepareFood(g){
  if(!g)return
  refuseHiveMeat(g)
  const fob=g.fob
  // Both the base income and the staffed workshops read prodBonus.
  // Reduce this multiplier once, before storage limits and upkeep. A
  // shipment, a refund or an old stockpile never goes through this getter.
  if(fob){
    const proto=Object.getPrototypeOf(fob)
    const bonus=Object.getOwnPropertyDescriptor(proto,'prodBonus')
    if(bonus?.get&&bonus.configurable&&!supplyHooks.has(proto)){
      Object.defineProperty(proto,'prodBonus',{...bonus,get(){
        return bonus.get.call(this)*(1-liveLoss(this.game,supplyLoss))
      }})
      supplyHooks.add(proto)
    }
  }
  if(typeof fob?.foodSources==='function'){
    // The game's foodRate getter calls its prototype directly. Wrapping
    // that same method lets both the display and the ration calculation
    // see the same numbers. Never change the shared building definitions.
    const proto=Object.getPrototypeOf(fob)
    const owner=proto?.foodSources===fob.foodSources?proto:fob
    if(!foodHooks.has(owner)){
      const sources=owner.foodSources
      owner.foodSources=function(...args){
        const rows=sources.apply(this,args),loss=liveLoss(this.game,foodLoss)
        return loss?rows.map(row=>({...row,v:row.v*(1-loss)})):rows
      }
      foodHooks.add(owner)
    }
    // Dropnauts caches the last half second of production. Discard that
    // estimate when the stage changes, including a purge during combat.
    const loss=liveLoss(g,foodLoss)
    if(lastLoss.get(fob)!==loss){lastLoss.set(fob,loss);g._ratT=0}
  }
  prepareDirector()
}
const supplyHooks=new WeakSet()

// 18a. Permanent settlements have a separate simulation. Dropnauts calls
// sitesOpt once per campaign block and checks skipSite before each site.
// At high speed it processes the colony immediately. Short steps can
// instead put it into a queue and run it after the last skipSite call.
// Keep both the rate changes and the queue hooks inside this one block.
let difficultyRate
function prepareDirector(){
  const director=globalThis.__director
  if(typeof director?.sitesOpt!=='function'||foodHooks.has(director))return
  const options=director.sitesOpt,block=director.campaignBlock
  let pass
  if(typeof block==='function')director.campaignBlock=function(...args){
    const previous=pass
    previous?.restore?.()
    pass={dt:args[0],cleanup:[]}
    try{return block.apply(this,args)}
    finally{
      try{
        for(const undo of pass.cleanup)undo()
        pass.restore?.()
      }finally{pass=previous}
    }
  }
  director.sitesOpt=function(...args){
    let opt=options.apply(this,args)
    if(opt?.parties?.size&&opt.hold)opt=remoteFood(this.campaign,opt)
    return pass&&opt?settlementRates(this.campaign,opt,pass):opt
  }
  foodHooks.add(director)
}

function settlementRates(c,opt,pass){
  const worlds=ledger(c)?.worlds
  const systems=globalThis.window?.__sys
  const econ=systems?.get?.('difficultyEcon')||systems?.difficultyEcon
  if(!worlds||econ?.disabled||typeof econ?.campaignUpdate!=='function')return opt
  const stages=new Map()
  for(const system of c.systems)for(const planet of system.planets){
    const stage=worlds[planet.id]?.stage
    if(!foodLoss[stage])continue
    for(const site of planet.sites){
      if(site.mode==='outpost'&&site.outpost&&site.status!=='lost'&&
         !(site===opt.here&&opt.hereFob))stages.set(site,stage)
    }
  }
  if(!stages.size)return opt
  // The game caches rates for fields, staff and workshops. Ask its own
  // difficulty system to recalculate using a private copy. This preserves
  // preset, faction and research bonuses without editing saved difficulty.
  const rate=key=>difficultyRate?.(c,key)??c.difficulty?.[key]??1
  const adjusted=new Map()
  function useRates(site,post){
    if(pass.active===site)return
    pass.restore?.()
    const stage=stages.get(site)
    if(!stage||!post)return
    pass.active=site
    const food=1-foodLoss[stage]/100,supply=1-supplyLoss[stage]/100
    if(!adjusted.has(stage)){
      const difficulty={...c.difficulty,foodRate:rate('foodRate')*food,supplyRate:rate('supplyRate')*supply}
      adjusted.set(stage,Object.assign(Object.create(c),{difficulty}))
    }
    // Two sources bypass the cached rates. The base earns a flat income
    // and the herd contributes food per animal. Only scale their inputs
    // for this calculation. Leave stocks, cargo and ration costs alone.
    const col=site.colony,herd=col?.herd
    const base=post.baseRate??post.rate??0
    const scaledHerd=herd?.n?{...herd,n:herd.n*food}:null
    pass.restore=()=>{
      pass.restore=null
      pass.active=null
      // Older saves only have rate. Preserve its value as the permanent
      // base before the game writes this tick's rounded output to rate.
      // A new colonist can add income during the same step, so retain
      // any change made after we supplied the temporary multiplier.
      post.baseRate=base+(post.baseRate-base*supply)
      if(scaledHerd&&col.herd===scaledHerd)col.herd=herd
      econ.campaignUpdate(c)
    }
    post.baseRate=base*supply
    if(scaledHerd)col.herd=scaledHerd
    econ.campaignUpdate(adjusted.get(stage))
  }
  return {...opt,skipSite(site){
    pass.restore?.()
    if(opt.skipSite?.(site))return true
    const post=site.outpost
    useRates(site,post)
    // In C3iwc6_q the queue sorts settlements by how long they have
    // waited. The first thing it reads when a turn starts is site.outpost.
    // Watch that read on healthy sites too, so a healthy colony following
    // a Hive World gets its full yield. Keep the actual outpost object,
    // including any changes to its stock or replacement during the turn.
    if(post&&pass.dt<.5&&(site.mode==='outpost'||site.mode==='route')){
      const field=Object.getOwnPropertyDescriptor(site,'outpost')
      if(field?.configurable&&field.writable){
        const read=()=>{useRates(site,field.value);return field.value}
        Object.defineProperty(site,'outpost',{
          configurable:true,enumerable:field.enumerable,
          get:read,
          set(value){field.value=value}
        })
        pass.cleanup.push(()=>{
          // If the game removed this outpost, do not bring it back.
          if(Object.getOwnPropertyDescriptor(site,'outpost')?.get===read)
            Object.defineProperty(site,'outpost',field)
        })
      }
    }
    return false
  }}
}

// Away squads use a smaller simulation. This build counts only four
// producers there. The game combines harvest and consumption in one
// calculation before it clamps the result at zero. Charging the lost
// output in that calculation avoids taking anything out of storage twice.
const remoteYield={camp:1.5,garden:2,greenhouse:5,farmField:3}
function remoteFood(c,opt){
  const worlds=ledger(c)?.worlds
  if(!worlds)return opt
  const penalties=new Map()
  for(const system of c.systems)for(const planet of system.planets){
    const loss=productionLoss(c,planet,foodLoss)
    if(!loss)continue
    for(const site of planet.sites){
      if(site===opt.here||site.mode!=='fob'||site.status==='lost')continue
      const team=opt.parties.get(site.id)
      if(!team?.length)continue
      const people=team.filter(u=>!u.dead).length
      if(!people)continue
      let gross=0
      for(const b of site.state?.structures||[]){
        if(b.built&&!b.wrecked&&Object.hasOwn(remoteYield,b.kind))gross+=remoteYield[b.kind]
      }
      if(gross)penalties.set(site.id,gross*loss/people)
    }
  }
  if(!penalties.size)return opt
  // The director asks for a party immediately before copying its hold
  // options. Use private copies for this pass because the original map
  // and the normal ration rate can also be used by other sites.
  const parties=new Map(opt.parties),hold={...opt.hold}
  parties.get=function(id){
    hold.ration=(opt.hold.ration??.5)+(penalties.get(id)||0)
    return Map.prototype.get.call(this,id)
  }
  return {...opt,parties,hold}
}


// 19. Air defence at an infected landing zone
// Two castes arrive together at the first sign of spores. Give each
// its own starting stage so moving a row won't change when it appears.
// Each row lists slant range, damage, seconds between shots, impact
// colour and the first infestation stage that can field this defender.
const airGuns={
  vxSporePod:[80,12,5,0xb4f550,1],
  vxSkyreaver:[46,9,2.5,0xff9444,1],
  vxLance:[145,32,9,0xe987ff,3]
}
const airCastes=Object.keys(airGuns)
// Roll once per landing zone and stage. Save the size of the patrol
// separately from casualties, or shooting down a flyer would immediately
// refill its place. Slot zero keeps the timer name used by older saves.
const patrolRanges=[null,[1,2],[2,3],[3,5]]
function patrolSize(g,colony){
  const counts=colony.patrols??={}
  const rolls=counts[g.site.id]??={}
  const [min,max]=patrolRanges[colony.stage]
  // Only the base roll goes into the save. A reload reads it as-is.
  const base=rolls[colony.stage]??=min+Math.floor(hiveRandom(g,colony,'patrol',colony.stage)()*(max-min+1))
  return base*mobScale(g.campaign)
}
const airSlot=(sp,index=0)=>index?sp+'-'+index:sp
const airRole=(colony,sp,index)=>'vxAir-'+colony.serial+'-'+airSlot(sp,index)
const outdoor=g=>g?.site?.id&&g.site.status!=='lost'&&!g.site.orbitSite&&
  !g.L?.underground&&!g.L?.sealed&&g.L?.pad
const airReady=(g,colony,sp,index=0)=>colony.stage>=airGuns[sp][4]&&
  (sp!=='vxSkyreaver'||index<patrolSize(g,colony))&&
  (colony.airSites?.[g.site.id]?.[airSlot(sp,index)]??0)<=g.campaign.time

// Store deadlines in the planet's campaign record. A tactical countdown
// would freeze when you leave, and rebuilding a ground outpost would
// throw away the corridor you just earned. Purging removes the record.
function disableDefence(g,colony,a){
  if(!g.site?.id||a.role!==airRole(colony,caste(a),a.vxIndex)||!airReady(g,colony,caste(a),a.vxIndex))return
  const sites=colony.airSites??={}
  const timers=sites[g.site.id]??={}
  timers[airSlot(caste(a),a.vxIndex)]=g.campaign.time+30*60
  const clear=airCastes.every(sp=>!airReady(g,colony,sp))&&
    Array.from({length:patrolSize(g,colony)},(_,i)=>i).every(i=>!airReady(g,colony,'vxSkyreaver',i))
  const left=Math.ceil((Math.min(...Object.values(timers).filter(t=>t>g.campaign.time))-g.campaign.time)/60)
  g.alert?.(a.name+' destroyed • '+(clear?'Hive AA clear for up to '+left+' min':'Regrows in 30 min'),'info',6)
}

// Use the game's drone flight controller so anti-drone weapons, radar,
// visibility and crash physics all see the same target. No operator is
// required. The flight controller steers toward dest and banks on turns.
function skyPatrol(a,dt,g){
  const pad=g.L.pad,t=a.t*.44
  if(a.vxUntil>g.campaign.time)a.dest=a.vxGoal
  else if(a.target?.alive){
    a.dest={x:a.target.pos.x+Math.sin(t)*15,z:a.target.pos.z+Math.cos(t)*15}
  }else a.dest={x:pad.x+Math.sin(t)*25,z:pad.z+Math.cos(t)*25}
}
function releaseSkyreaver(g,w,colony,spawn,x,z,index){
  if(!spawn||!g.drones||!g.enemies)return
  const sp='vxSkyreaver',name=types[sp][0]
  const a=spawn(g,'raiderQuad','hostile',x,z,{name,brain:skyPatrol,
    stats:{name,hp:Math.round(types[sp][1]*mobPower(g.campaign)),speed:14,alt:8,armour:0}})
  if(!a)return
  a.sp=speciesId(sp)
  a.vxIndex=index
  a.role=airRole(colony,sp,index)
  a.faction=hiveKey
  a.w={...a.w,range:26,dmg:7*hostilePower(g.campaign),acc:.67,burst:3,cd:.18,burstGap:2.8,tracer:0xc7ff61}
  a.burstLeft=a.w.burst
  // Keep the flight controller and give it a fresh scene node. Removing
  // the old shell avoids changing any material shared by human drones.
  const rig=w.rigs.get(speciesId(sp))
  a.mesh.removeFromParent()
  a.mesh=new rig.T.J()
  a.mesh.rotation.order='YXZ'
  g.scene.add(a.mesh)
  const slot=rig.attach(a.mesh)
  slot.root.rotation.y=Math.PI/2
  const kill=a.kill
  a.kill=function(game,killer){
    if(this.dead)return
    disableDefence(game,colony,this)
    return kill.call(this,game,killer)
  }
  const sync=a.sync
  a.sync=function(){
    sync.call(this)
    this.age=this.t
    rig.put(slot,this,true,true)
  }
  a.sync()
  return a
}

function tendDefences(g,w,colony,spawn){
  const world=w.W
  const pad=outdoor(g)
  const living=new Set()
  for(const a of [...(g.drones||[])]){
    if(caste(a)!=='vxSkyreaver'||a.dead)continue
    const slot=airSlot(caste(a),a.vxIndex)
    if(!pad||!colony||a.role!==airRole(colony,caste(a),a.vxIndex)||!airReady(g,colony,caste(a),a.vxIndex)||living.has(slot))a.remove(g)
    else living.add(slot)
  }
  for(const a of world.list){
    if(a.sp===skitterId||!a.alive||!airCastes.includes(caste(a)))continue
    // A tactical save can outlive the infection. Let the wildlife renderer
    // retire old bodies without awarding kills against the new colony.
    if(!pad||!colony||a.role!==airRole(colony,caste(a))||!airReady(g,colony,caste(a))||living.has(caste(a))){
      a.alive=false
      a.dead=a.neutral=true
      a.deadT=0
      a.hp=0
      g.invalidateTargets?.()
      continue
    }
    living.add(caste(a))
  }
  if(!pad||!colony)return
  const count=patrolSize(g,colony)
  let arrivals=0
  for(let i=0;i<count;i++){
    const sp='vxSkyreaver'
    if(living.has(airSlot(sp,i))||!airReady(g,colony,sp,i))continue
    const angle=2.094+i*2*Math.PI/count
    if(releaseSkyreaver(g,w,colony,spawn,pad.x+26*Math.sin(angle),pad.z+26*Math.cos(angle),i))arrivals++
  }
  if(arrivals)g.alert?.('Hive air patrol • '+arrivals+' Skyreaver'+(arrivals===1?'':'s')+' airborne','warn',5)
  for(const [i,sp] of airCastes.entries()){
    if(sp==='vxSkyreaver'||living.has(sp)||!airReady(g,colony,sp))continue
    // Only the square around this site's pad is relevant. Never attach
    // a gun to every ground wave or count it toward a garrison objective.
    for(let j=0;j<8;j++){
      const angle=i*2.094+j*.49,r=[36,26,44][i]
      const x=pad.x+r*Math.sin(angle),z=pad.z+r*Math.cos(angle)
      const [a]=world.spawnAround(speciesId(sp),x,z,1,{role:airRole(colony,sp),spread:0})
      if(!a)continue
      armCreature(a)
      a.think=3600
      g.invalidateTargets?.()
      g.alert?.(a.name+' • Hive air defence active','warn',5)
      break
    }
  }
}

// The engine asks every airThreats provider about each passing aircraft.
// Return hits to that caller so armour, damage, crashes and rescue still
// belong to Dropnauts. A gun shares one cooldown across all aircraft.
function intercept(g,world,craft){
  if(!world||world.game!==g||!outdoor(g)||!craft?.pos)return
  const colony=ledger(g.campaign)?.worlds[g.planet?.id]
  const {x,y,z}=craft.pos
  if(!colony||!(y>1)||craft.phase==='falling'||craft.phase==='done'||
     craft.isKestrel&&g.ship?.state==='landed')return
  const hits=[],now=g.campaign.time
  for(const group of [world.list,g.drones||[]])for(const a of group){
    if(a.sp===skitterId||!a.alive||a.hidden||!Object.hasOwn(airGuns,caste(a))||a.role!==airRole(colony,caste(a),a.vxIndex)||
       !airReady(g,colony,caste(a),a.vxIndex))continue
    const [range,damage,delay,color]=airGuns[caste(a)]
    const d=Math.hypot(x-a.pos.x,y,z-a.pos.z)
    if(caste(a)==='vxSkyreaver'&&d<85){
      const pad=g.L.pad,k=Math.min(1,38/(Math.hypot(x-pad.x,z-pad.z)||1))
      a.vxGoal={x:pad.x+(x-pad.x)*k,z:pad.z+(z-pad.z)*k}
      a.vxUntil=now+2
    }
    const vulnerability=craft.st?.aa??1
    if(!(vulnerability>0))continue
    const power=caste(a)==='vxSkyreaver'?mobPower(g.campaign):1
    const amount=damage*power*vulnerability*(g.campaign.difficulty?.aa??1)
    // Each pilot checks for threats separately. Keep the burst in world
    // space for half a second so a neighbouring craft can take splash
    // damage once, without counting the original target a second time.
    const cloud=a.vxCloud
    if(cloud?.until>now&&!cloud.hit.has(craft)&&Math.hypot(x-cloud.x,y-cloud.y,z-cloud.z)<9){
      cloud.hit.add(craft)
      hits.push({from:a,dmg:amount*.5})
    }
    if(!(d<=range)||a.vxFireAt>now)continue
    a.vxFireAt=now+delay
    if(caste(a)==='vxSporePod')a.vxCloud={x,y,z,until:now+.5,hit:new WeakSet([craft])}
    g.fx?.flash?.(x,y,z,caste(a)==='vxSporePod'?2.8:1.3,color)
    hits.push({from:a,dmg:amount})
  }
  return hits
}
