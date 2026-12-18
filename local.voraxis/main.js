// Voraxis Hive
// Why are the comments so long?
// I wrote this mod so you can learn from it, even if it's your first one.
// The extra detail explains why each part works and what to expect when
// you change it. For example, section 5 shows why a wave of 24 can
// bring just eight Skitterlings to a newly infected planet.
// If you already know the basics, use the guide below to jump ahead.
//
// Sections 1 through 5 cover creature stats, startup and combat.
// Sections 6 through 8 build and animate the 3D creatures.
// Sections 9 through 13 follow an infestation from its first spore to a purge.
// Section 14 shows how the tracker reads a campaign without changing it.
// Section 15 connects the same creatures to army battles and reinforcements.
// Section 16 gives inspected Hive units their own portraits and field notes.
// Section 17 grows the Spore Ark that carries new infestations into orbit.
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
  vxMother: ['Broodmother',650,.35,2.8,20,2,3,1.7]
}

// Only health scales with infestation stage. Armour and bite damage
// come from the shared row above. An encounter away from a colony uses
// the same health as Spores. Never edit the shared species when one
// planet matures, or every other Broodmother would change with it.
const motherHealth=[650,900,1200]
const hatchSeconds=6,hatchCount=10
function motherHp(colony){
  return motherHealth[(colony?.stage??1)-1]??motherHealth[0]
}

// Each wave holds a time, a warning and pairs of species keys and counts.
// For a first experiment, change the first 24 to 12 and restart the game.
// In a fresh standalone encounter you'll see up to twelve Skitterlings.
// Section 5 adjusts the times and counts for campaign colonies.
const waves = [
  [10,'Scouts inbound',[['vxSkitter',24],['vxClaw',4]]],
  [37.5,'Warrior and spine battery',[['vxGuard',1],['vxSpine',3],['vxSkitter',12]]],
  [72.5,'Siege Behemoth and Broodmother',[['vxSiege',1],['vxMother',1]]]
]

// Each stage adds a set of three attacks. The first two use the
// original packs. Only the very last attack brings the Broodmother.
// Earlier sets finish with a mixed pack so a kill on wave three cannot
// skip the rest of a Hive World battle. Times count from deployment.
const assault=[50,'Warrior and Riftclaws',[['vxGuard',1],['vxClaw',4],['vxSkitter',12]]]
const schedules=[waves]
for(let stage=1;stage<=3;stage++){
  const plan=[]
  for(let set=0;set<stage;set++){
    const offset=set*75
    const last=set===stage-1
    plan.push([offset+5,...waves[0].slice(1)],
              [offset+25,...waves[1].slice(1)],
              [offset+50,...(last?waves[2]:assault).slice(1)])
  }
  schedules.push(plan)
}

// The ground lies in the x and z directions. Height is y. Math.hypot gives
// the straight-line distance along the ground, ignoring hills.
const distance=(a,b)=>Math.hypot(a.pos.x-b.pos.x,a.pos.z-b.pos.z)
const active=u=>u?.alive && u.pos && !u.dead && !u.extracted && !u.boarded &&
  !u.indoors && !u.transit && !u.away && !u.civTraffic

// 2. Loading the mod and showing it in Galaxy Options
// Dropnauts calls this function once with the modding tools in api.
// The game changes file names on updates. Preload links and the resource
// history tell us which modules the game is already using.
export default async function setup(api) {
  const base=new URL('./assets/',document.baseURI).href
  const files=[...document.querySelectorAll('link[rel="modulepreload"],script[type="module"][src]')]
    .map(el=>el.href||el.src).concat(performance.getEntriesByType('resource').map(r=>r.name))
  const find=pattern=>files.find(url=>url?.startsWith(base)&&pattern.test(url))
  const boot=find(/\/boot-[\w-]+\.js(?:\?.*)?$/)
  const threeURL=find(/\/three-[\w-]+\.js(?:\?.*)?$/)

  // Some builds clear their resource history. Try the known startup
  // files only when we couldn't find the loaded one.
  const [core,three]=await Promise.all([
    boot?import(boot):import(base+'boot-BvNZvVKJ.js').catch(()=>import(base+'boot-Ic72MHNm.js')).catch(()=>import(base+'boot-DDGX5QbZ.js')),
    import(threeURL||base+'three-DNGhLaq4.js')
  ])
  if(core.za?.wildDog?.temper!=='hostile'||!Object.isExtensible(core.za)||!three.ag||!three.J)
    throw Error('Voraxis Hive cannot find compatible wildlife and rendering modules')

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
  install(api,core.za,three,()=>get('wildlife'),g=>get('vehicles')?.targets?.(g,'friendly')||[],campaignLayer(api,core,three,()=>get('space')))
  installArmy(api,core,three)
  showGalaxyEntry()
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
const guarded=new WeakSet()
function guardQuills(unit){
  if(guarded.has(unit)||typeof unit.damage!=='function')return
  const damage=unit.damage
  unit.damage=function(...args){
    const [,source,game,options]=args
    if(source?.sp==='vxSpine' && game?.squad?.includes(this)){
      // Wildlife can attack before our first update after a spawn or reload.
      // Check once more here so that first shot follows the same rule.
      if(distance(source,this)>quillReach(game,source,this))return
      // Wildlife bites normally leave no firing time. Return Fire checks
      // lastShot so nearby soldiers can identify the shooter even when
      // armour absorbs the hit. Hold Fire still belongs to the player.
      source.lastShot=game.time
      args[3]={...options,zone:'torso'}
    }
    // Armour can absorb a hit completely. Compare health after the game
    // resolves damage so a blocked quill never sends a soldier to the ward.
    // Wildlife carries a species key. Converted army units carry a faction.
    const before=this.hp
    const result=damage.apply(this,args)
    if(this.hp<before&&!this.dead&&this.id!=null&&game?.squad?.includes(this)&&
       (Object.hasOwn(types,source?.sp)||source?.faction===hiveKey)){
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
// The game exports its wildlife table under the short name za. We call it
// species here. Start with the wild dog's chase and attack rules, then
// replace the fields that differ for each creature.
export function install(api,species,T,wildlife,vehicles=()=>[],campaign=null) {
  if(species?.wildDog?.temper!=='hostile'||!Object.isExtensible(species)||!T.ag||!T.J)
    throw Error('Voraxis Hive needs compatible wildlife and rendering modules')
  const boosted={}, definitions={}

  // The brackets unpack a row from section 1. The three speed values cover
  // walking, trotting and running. A Spinecaster's long reach lets it attack
  // from a distance using the game's usual line-of-sight check.
  for(const [id,[name,hp,armour,run,damage,bite,reach,size]] of Object.entries(types)){
    const def=species[id]=definitions[id]={...species.wildDog,name,hp,armour,damage,bite,reach,
      speed:[1.1,run*.65,run],h:.94*size,stride:1.15*size,sight:70,pool:size*1.3}

    // Make the Warrior bonus once. Switching between two definitions avoids
    // multiplying the same bonus again on every update.
    boosted[id]={...def,speed:[1.2,run*.75,run*1.18],bite:bite*.8}
  }
  definitions.vxCore.speed=[0,0,0]
  definitions.vxCore.sight=0
  const rush={...definitions.vxSiege,speed:[1,3,12],damage:44}
  const brace={...definitions.vxSiege,speed:[1,2,.1]}
  const quills=new WeakMap()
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
  function fight(g,w,dt,canSpawn){
    const hive=w.W.list.filter(a=>a.alive && !a.frozen && !a.hidden && Object.hasOwn(types,a.sp))
    const leader=hive.find(a=>a.sp==='vxGuard')
    for(const a of hive){
      if(a.sp==='vxCore'){
        a.think=3600
        a.path=a.target=null
        a.state='graze'
        a.v=0
      }else if(a.sp==='vxSiege'){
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
        a.def=state.charge>10?brace:state.charge>8?rush:definitions.vxSiege
      } else if(a.sp==='vxMother'){
        if(canSpawn && (state.hatch-=dt)<=0){
          state.hatch=hatchSeconds

          // For example, 40 active Skitterlings leave room for two more.
          // Refresh the target list so soldiers can spot the new arrivals.
          const room=42-hive.filter(b=>b.sp==='vxSkitter').length
          if(room>0){
            w.W.spawnAround('vxSkitter',a.pos.x,a.pos.z,Math.min(hatchCount,room),{role:'enc',spread:7})
            g.invalidateTargets?.()
          }
        }
      } else if(a!==leader){

        // A nearby Warrior shortens the attack delay by 20%. Once the Warrior
        // dies or moves out of range, the next update restores the usual stats.
        a.def=leader && distance(a,leader)<24 ? boosted[a.sp] : definitions[a.sp]
        if(a.sp==='vxSpine'){
          // Wildlife reads reach to decide whether to stop or chase. A getter
          // checks sight at that instant, even when the target just changed.
          // Keep a pair of definitions per animal so the Warrior can still
          // change its attack speed without sharing one shooter's visibility.
          let pair=quills.get(a)
          if(!pair){
            pair=[definitions.vxSpine,boosted.vxSpine].map(base=>({
              ...base,get reach(){return quillReach(g,a,a.target)}
            }))
            quills.set(a,pair)
          }
          a.def=pair[a.def===boosted.vxSpine?1:0]
        }
      }
    }
  }

  // 5. Running encounters and resuming saves
  // Dropnauts calls these functions by name. A site save stores our data
  // under the registered system name. A live save passes it back directly.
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
    garrisons[colony.stage].forEach((sp,i)=>{
      const role=prefix+i
      if(lost.includes(i)||living.has(role))return
      for(const a of w.W.spawnAround(sp,x,z,1,{role,spread:i?12:0})){
        a.faction=hiveKey
        spawned=true
      }
    })
    if(spawned)g.invalidateTargets?.()
  }
  const system={
    ...campaign,
    name:'hive',
    siteLoaded(g,data){reset(data?.ext?.[system.name])},
    liveRestore(g,data){reset(data)},
    snapshot:save,liveSnapshot:save,
    update(g,dt){
      const w=wildlife()
      if(!g.site||!g.scene||!g.nav||w?.W?.game!==g||!w.rigs)return

      // A rig draws all animals of one species. After a reload the old drawing
      // slots are stale. Clearing them asks the game to allocate fresh models.
      for(const id of Object.keys(types)){
        if(w.rigs.get(id) instanceof Brood)continue
        w.rigs.get(id)?.dispose()
        w.rigs.set(id,new Brood(g.scene,T,id))
        for(const a of w.W.list)if(a.sp===id)a.slot=null
      }
      if(!(dt>0))return
      const strategic=campaign && g.campaign?.systems?.length
      const colony=strategic && ledger(g.campaign)?.worlds[g.planet?.id]

      // A planet can be infected again. A new serial number starts fresh waves
      // even when the player returns to a site saved during an earlier outbreak.
      const changed=colony&&(state.serial!==colony.serial||state.gate!==(colony.gate||0))
      // Only active outposts block the assault. The clock for the
      // 3/6/9 waves must not run while the player fights the garrison.
      const locked=colony&&!unlocked(colony)
      if(changed){
        if(state.serial===colony.serial&&state.wave>0&&locked)
          g.alert?.('Broodmother locked again • Clear the remaining Voraxis outposts.','warn',7)
        reset({serial:colony.serial,gate:colony.gate||0})
      }
      let mother=false
      for(const a of w.W.list)if(Object.hasOwn(types,a.sp)){
        a.faction=hiveKey
        if(a.sp==='vxMother' && a.alive && !a.leaving){
          // Wildlife saves the role string. Recover the colony number from it so
          // a restored Broodmother can still trigger the purge in section 13.
          if(colony && !locked && a.role===bossRole(colony)){
            mother=true
            a.vxSerial=colony.serial
            // Wildlife restores current health, but rebuilds the maximum
            // from the species table. Restore only the bar's denominator.
            // Using the saved maximum also keeps a wounded boss wounded
            // if her planet advances a stage during this encounter.
            a.maxHp=state.motherMax??motherHp(colony)
          }
        }
      }
      const squad=g.squad?.filter(active)||[]
      for(const unit of squad)guardQuills(unit)
      const eligible=squad.length && g.L && !g.L.underground && !g.L.sealed &&
        g.site.mode!=='outpost' && !g.extracting && !g.waveLive
      fight(g,w,dt,eligible && (!strategic||colony&&!locked))
      if(strategic&&!colony)return
      if(locked){
        if(!eligible)return
        const n=g.site.vxPost
        if(n&&!colony.cleared.includes(n))defend(g,w,colony,n,squad,dt)
        else if(!state.warned){
          state.warned=true
          g.alert?.('Broodmother locked • '+colony.cleared.length+'/'+required(colony)+' cleared. Choose a Voraxis Outpost in Site List.','info',8)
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
      const nav=g.nav,p=squad[0].pos
      state.retry=state.elapsed+2.5

      // Try sixteen directions around the first deployed soldier. Convert the
      // navigation grid cell back to world coordinates. Adding half a cell
      // puts the spawn center in the middle of the square.
      for(let i=0;i<16;i++){
        const angle=i*2.4+state.wave*2.1
        const cell=nav.nearestFree(p.x+52*Math.sin(angle),p.z+52*Math.cos(angle),5)
        if(!cell)continue
        const x=nav.minX+cell[0]+.5,z=nav.minZ+cell[1]+.5
        if(squad.some(u=>Math.hypot(x-u.pos.x,z-u.pos.z)<44))continue
        let count=0
        for(const [sp,n] of wave[2]){
          if(colony && sp==='vxSiege' && (colony.stage<3||state.replace))continue
          const boss=colony && sp==='vxMother'

          // Scale only the Skitterling count. A group of 24 becomes eight,
          // 16 or 24 as the colony grows. Math.ceil rounds fractions up.
          const amount=colony && sp==='vxSkitter'?Math.ceil(n*colony.stage/3):n
          const batch=w.W.spawnAround(sp,x,z,amount,{role:boss?bossRole(colony):'enc',spread:11})
          for(const a of batch){
            a.faction=hiveKey
            if(boss){
              a.vxSerial=colony.serial
              state.motherMax=motherHp(colony)
              a.hp=a.maxHp=state.motherMax
            }
          }
          count+=batch.length
        }

        // If all placements failed, leave the wave number alone and try later.
        if(!count)continue
        state.wave++
        if(colony&&state.wave===total)state.finalWave=total
        g.invalidateTargets?.()
        const warning=state.wave===total?'Kill the Broodmother to purge this planet':wave[1]
        const message=colony?levels[colony.stage]+' • Wave '+state.wave+'/'+total+' • '+warning:wave[1]
        g.alert?.('Voraxis Hive • '+message,'warn',5)
        break
      }
    }
  }
  api.registerSystem(system)
  api.log('Voraxis Hive loaded')
}

// 6. Building a creature from reusable shapes
// Wildlife handles visibility, terrain height, combat, death and serialization.
class Brood {
  constructor(scene,T,id) {
    this.id=id
    this.scene=scene
    this.T=T
    this.slots=new Set()

    // T.ag makes a faceted shell and T.d makes a cone. All creatures of
    // this species share those shapes and the same five materials.
    // Color slots 0 through 4 are dark shell, violet, bone, muscle and amber.
    this.shell=new T.ag(1,1)
    this.spike=new T.d(1,1,6)
    // A little light from the plates keeps the purple outline and pale
    // spines readable on dark ground. The visibility check in put still
    // hides the whole creature when the squad loses sight of it.
    const glow=[0x351953,0x8039ac,0xb19470,0x842142,0xff740c]
    this.colors=[0x321d49,0x8747ae,0xffe0ad,0xb72d52,0xff922b].map((color,i)=>
      new T.t({color,flatShading:true,emissive:glow[i]}))
    // A sprite faces the camera even when its parent turns. All members
    // of this species can share two materials. Only the width of the red
    // strip changes per creature, so one wound cannot drain a whole pack.
    this.meters=[0x180e1e,0xff5349].map(color=>new T.aP({
      color,depthWrite:false,depthTest:false,fog:false,toneMapped:false
    }))
  }
  alloc() {

    // The root moves the entire animal. The body can lean or fall without
    // changing the animal's position on the navigation grid.
    const T=this.T, root=new T.J(), body=new T.J(), legs=[], arms=[], tail=[]
    const id=this.id, size=types[id][7]
    root.name='fauna:'+id
    root.scale.setScalar(size)
    root.userData.fauna=true
    root.add(body)

    // A joint is an empty group. Moving it also moves everything attached
    // to it. A leg can swing at the hip while the foot stays attached.
    function joint(parent,x,y,z) {
      const j=new T.J()
      parent.add(j)
      j.position.set(x,y,z)
      return j
    }

    // Each piece takes a parent, color number, position, scale and two
    // rotations in radians. Set point to true for a cone. For example,
    // the first body piece uses color 3 and stretches along the z axis.
    const piece=(parent,c,x,y,z,w,h,d,rx=0,rz=0,point=false)=>{
      const mesh=new T.v(point?this.spike:this.shell,this.colors[c])
      mesh.position.set(x,y,z)
      mesh.scale.set(w,h,d)
      mesh.rotation.set(rx,0,rz)
      mesh.castShadow=true
      mesh.userData.noInstance=true
      parent.add(mesh)
      return mesh
    }
    const head=joint(body,0,.04,.55)
    if(id==='vxCore'){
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

      // 7. Making the six silhouettes
      // Here s means left or right. Multiplying x by -1 mirrors the same
      // design across the body. The loop also builds a front and rear leg.
      for(const s of [-1,1]){
        piece(head,4,s*.21,.03,.4,.08,.055,.11)
        piece(head,2,s*.14,-.18,.47,.069,.34,.07,2.45,0,true)
        for(const z of [.27,-.4]){
          const leg=joint(body,s*.23,0,z)
          legs.push(leg)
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
        const arm=joint(body,s*.37,.13,.27)
        arms.push(arm)
        piece(arm,3,s*.21,.14,.13,.115,.34,.13,.7,-s*.77)
        piece(arm,1,s*.41,.27,.47,.16,.15,.48,-.22)
        piece(arm,2,s*.41,-.07,.92,.14,.95,.17,2.67,s*-.18,true)
      }

      // Attach each segment to the one before it. A small turn near the base
      // moves the entire tail, while a turn at the tip moves just that piece.
      let link=body
      for(let i=0;i<6;i++){
        link=joint(link,0,i<3?-.09:.075,i?-.27:-.55)
        tail.push(link)
        piece(link,i===5?2:i%2,0,0,-.13,.2-i*.026,.17-i*.02,.255)
      }
    }
    const dart=id==='vxSpine'?piece(root,4,0,0,0,.07,1.5,.07,0,0,true):null
    // Attach both strips to the root so hiding a creature in fog also
    // hides its health. Keep the smallest bars readable when zoomed out.
    // The root already scales everything by size, so divide it out once.
    const width=(1.06+.95*size)/size
    const [track,fill]=this.meters.map((material,i)=>{
      const strip=new T.aO(material)
      strip.visible=false
      strip.renderOrder=900+i
      strip.raycast=()=>{}
      strip.position.y=2.45
      const height=i ? .15 : .26
      strip.scale.set(width+(i?0:.12/size),height/size,1)
      strip.center.y=.5-.85*size/height
      root.add(strip)
      return strip
    })
    const slot={root,body,head,legs,arms,tail,dart,track,fill,width}
    this.slots.add(slot)
    this.scene.add(root)
    return slot
  }

  // 8. Turning game movement into animation
  // The game tells us whether this animal is visible through the fog.
  // Hide the whole model before skipping any animation work.
  put({root,body,head,legs,arms,tail,dart,track,fill,width},a,visible,attached=false){
    root.visible=visible
    if(!visible)return
    // Wildlife stores maximum health in the species definition. Army
    // creatures copy the living unit's current and maximum HP below.
    // Sprite centres use fractions of their own width. Dividing by the
    // fraction remaining keeps the left edge anchored as health falls.
    const fraction=Math.min(1,a.hp/(a.maxHp??a.def.hp))
    track.visible=fill.visible=!!a.alive&&fraction>0
    if(fill.visible){
      fill.scale.x=width*fraction
      fill.center.x=.5/fraction
    }

    // One full step runs from phase 0 to 1. Multiplying by two times pi
    // turns that into a full sine wave. The attack uses half a wave so
    // the arm moves forward and returns to rest in a single strike.
    const {x,z}=a.pos, cycle=a.phase*Math.PI*2, step=Math.sin(cycle)*a.stride
    const swing=Math.sin(Math.PI*Math.max(0,a.atk))
    // Army models inherit position and heading from the unit's own mesh.
    if(!attached){
      root.position.set(x,(a.y||0)+(this.gy?.(x,z)||0),z)
      root.rotation.y=a.yaw
    }
    if(a.sp==='vxCore'){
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
    if(a.sp==='vxSiege' && a.def.speed[2]<1)body.rotation.x+=.35
    if(a.sp==='vxMother')body.scale.x=1+.05*Math.sin(a.age*3)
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
    for(const res of [this.shell,this.spike,...this.colors,...this.meters])res.dispose()
  }
}

// 9. Campaign rules
// Dropnauts requires a mod's new keys to begin with its mod ID.
// Use the same key for faction and roster. A reinforcement can arrive
// with just the roster name, without an explicit faction field.
const hiveKey='local.voraxis:hive'
const faction={
  name:'Voraxis Hive',short:'Voraxis',glyph:'hex',col:'#c77bff',roster:hiveKey,
  aggression:1,rep0:-100,trades:false,bribable:false,galaxy:{systems:0},
  info:'A predatory swarm. Destroy the Broodmother on an infected world to break its colony.'
}

// Dropnauts sends campaign seconds, including changes in game speed.
// Keep the tuning values in minutes so 60 means one hour in the nest
// itself. The 150-second maintenance check only handles territory,
// protection and retries when a finished Ark has no destination.
const minute=60, interval=150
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
    if(patient.until==null){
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
const sporesTime=30*minute, nestTime=60*minute, arkTime=120*minute
const arkClass='local.voraxis:sporeArk'
const levels=['','Spores','Nest','Hive world']
const protectedHolding=p=>p.start||p.held==='player'||p.ward?.faction==='player'||
  p.sites?.some(s=>s.status!=='lost'&&(s.mode==='outpost'||s.outpost))
const safeWorld=p=>protectedHolding(p)||
  p.sites?.some(s=>!s.vxPost&&s.mode==='fob'&&['active','held'].includes(s.status))
const landable=p=>p.sites?.some(s=>!s.orbitSite&&!['outpost','route'].includes(s.mode))
// Each colony keeps its own queue in the save. A stage change adds
// new targets without taking away victories on the existing ones.
const required=a=>3*2**(a.stage-1)
const rebuildTime=60*minute
const unlocked=a=>(a.cleared?.length||0)>=required(a)
const postLabel=n=>'Voraxis Outpost '+String(n).padStart(2,'0')
const bossRole=a=>'vx'+a.serial+'-boss-'+(a.gate||0)
const postRole=(a,n)=>'vxPost-'+a.serial+'-'+n+'-'+(a.rebuilds?.[n]||0)+'-'
// Each stage adds eleven guards. The spire stays in slot zero and every
// existing guard keeps its slot. For example, if the squad kills Skitterling
// number 4 and leaves, its slot is still empty when the planet becomes a
// Nest. Inserting new guards at the front would give that loss to a different
// creature. Keeping the original twelve slots also protects older saves.
// Spawning and kill counting both read this table so they agree on the
// final target even when the infestation grows during a fight.
const spores=['vxCore','vxGuard','vxClaw','vxClaw',...Array(8).fill('vxSkitter')]
const nest=[...spores,'vxGuard','vxClaw','vxClaw','vxSpine','vxSpine',...Array(6).fill('vxSkitter')]
const hiveWorld=[...nest,'vxGuard','vxClaw','vxClaw','vxSpine','vxSiege',...Array(6).fill('vxSkitter')]
const garrisons={1:spores,2:nest,3:hiveWorld}
const ledger=c=>c?.factions?.[hiveKey]?.brood

// 10. Joining the war and starting the first outbreak
// Keep state on the native, namespaced faction record so saves stay independent.
export function campaignLayer(api,core,T,space=()=>null){
  const ships=core.UW
  const ready=!!(ships?.corvette&&T?.ag&&Object.isExtensible(ships))
  // Range sets the furthest shot. The preferred distance tells the pilot
  // where to settle. Closing to 540 lets shorter-range defenders shoot back
  // even though the Ark can open fire from 850 on its way in.
  if(ready)ships[arkClass]={
    name:'Voraxis Spore Ark',prop:arkClass,bbox:[104,28,58],
    hp:850,speed:58,turn:.46,ai:'standoff',pref:540,evasion:.06,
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
  const track=tracker()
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
        delete site.vxPost
        id=base+'-'+(++attempt)
        site=p.sites.find(x=>x.id===id)
      }
      if(!site){
        for(let j=0;j<120;j++){
          const lat=((n*37+j*17)%121)-60,lon=((n*137+j*83)%360)-180
          const point=core.O9?core.O9(p,lat,lon,1,8):{lat,lon}
          if(!point||p.sites.some(x=>Math.hypot(x.lat-point.lat,
            ((x.lon-point.lon+540)%360)-180)<(j<90?6:1)))continue
          site={id,...point,name:postLabel(n),status:'unknown',mode:'fob',type:'rural'}
          p.sites.push(site)
          break
        }
      }
      if(!site)continue
      site.vxPost=n
      site.name=postLabel(n)+(a.cleared.includes(n)?' (cleared)':'')
    }
  }
  function seed(c,s,p){
    const h=ledger(c)

    // Every new outbreak gets a unique number, even on a previously purged
    // planet. Section 13 checks it before accepting a Broodmother kill.
    h.worlds[p.id]={stage:1,left:sporesTime,serial:++h.serial}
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
      for(const a of Object.values(h.worlds)){
        if(a.stage===3)h.arkWait??=arkTime
        else a.left??=a.stage===1?sporesTime:nestTime
      }
      for(const s of c.systems)for(const p of s.planets){
        const a=h.worlds[p.id]
        if(a)posts(p,a)
      }
      track(c)
      return
    }
    row.brood={fastTimers:true,worlds:{},claims:{},immune:{},serial:0,clock:0,turn:0}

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
    for(const site of p.sites)if(site.vxPost){
      site.name='Ruins of '+postLabel(site.vxPost)
      delete site.vxPost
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
    const duration=!origin?60:origin.s===s?45:90
    ledger(c).ark={from:origin?.p.id??null,to:p.id,system:s.id,left:duration,duration}
    note(c,s,p,'Spore Ark inbound for '+p.name+' in '+duration+'s. Intercept in orbit to prevent infestation.')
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
  // most one spreading Ark every two hours.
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
        if(!a.cleared||p.sites.filter(site=>site.vxPost&&!site.outpost&&site.mode!=='outpost').length<required(a))posts(p,a)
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
          a.left=nestTime
          posts(p,a)
          note(c,s,p,'A nest has formed on '+p.name+' in '+s.name+'.')
        }else if(a.stage===2&&a.left<=0){
          a.stage=3
          delete a.left
          posts(p,a)
          h.arkWait??=arkTime
          if(!protectedHolding(p))occupy(c,s,p,a)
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
      h.arkWait=arkTime
    }
  }

  // 13. Connecting a battlefield kill to the campaign
  // Follow the serial from seed in section 10 through the role in section 5.
  // A leftover Broodmother from an old invasion cannot clear a newer one.
  api.on('faunaKilled',(animal,killer,g)=>{
    const c=g?.campaign,id=g?.planet?.id,a=ledger(c)?.worlds[id]
    if(!a||!animal||g.site?.orbitSite)return
    if(typeof animal.role==='string'&&animal.role.startsWith('vxPost-')){
      const n=g.site?.vxPost
      if(!Number.isInteger(n)||n<1||a.cleared.includes(n)||n>required(a))return
      const prefix=postRole(a,n)
      const slot=Number(animal.role.slice(prefix.length))
      const garrison=garrisons[a.stage]
      if(animal.role!==prefix+slot||garrison[slot]!==animal.sp)return
      const lost=a.losses[n]??=[]
      if(lost.includes(slot))return
      lost.push(slot)
      if(lost.length!==garrison.length){
        if(slot===0||lost.length===garrison.length-1)
          g.alert?.(postLabel(n)+' • '+(garrison.length-lost.length)+' targets left.','info',4)
        return
      }
      a.cleared.push(n)
      a.rebuildLeft??=rebuildTime
      g.site.name=postLabel(n)+' (cleared)'
      const message=postLabel(n)+' cleared • '+a.cleared.length+'/'+required(a)+
        (unlocked(a)?' • Broodmother waves unlocked.':' • Choose another outpost.')
      g.alert?.(message,'info',7)
      const system=c.systems.find(s=>s.planets.some(p=>p.id===id))
      if(system)note(c,system,g.planet,g.planet.name+' • '+message)
      return
    }
    // Check again on death. An old queen from before a rebuild cannot
    // purge a planet, even if the player later unlocks another assault.
    if(animal.sp!=='vxMother'||!unlocked(a)||animal.role!==bossRole(a))return
    const s=c.systems.find(s=>s.planets.some(p=>p.id===id))
    if(s){
      purge(c,s,s.planets.find(p=>p.id===id))
      g.alert?.('Broodmother dead • Planet purged','info',6)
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
      lostSystem.delete(c)
      if(!ledger(c))init(c)
      const h=ledger(c)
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
        // of this step. A newly landed colony gets all thirty minutes.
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

// 14. Drawing the infestation tracker
// Use text nodes for generated planet names. No changes to native map labels.
function tracker(){
  if(typeof document==='undefined')return ()=>{}
  let current,box,title,body,position,second=-1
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
    box.replaceChildren(close,title,body)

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
      if(a)rows.push({name:s.name+' / '+p.name,stage:a.stage,left:a.left,colony:a})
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
    if(h.ark){
      const a=h.ark,s=current.systems.find(x=>x.id===a.system)
      const name=id=>current.systems.flatMap(x=>x.planets).find(p=>p.id===id)?.name
      const status=a.battle!=null?'Orbital battle':a.left>0?'Arrival in '+Math.ceil(a.left)+'s':'In orbit'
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
      const progress=a.cleared.length+'/'+required(a)+' outposts cleared'
      const next=a.rebuildLeft!=null?' • #'+a.cleared[0]+' rebuilds in '+minutes(a.rebuildLeft):''
      add(levels[r.stage]+' · '+r.name+' · '+status+' • '+progress+next+(unlocked(a)?' • Broodmother unlocked':''),['','#bdc5da','#ffcf91','#fa97b2'][r.stage])
    }
    place()
  }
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
    if(!rigs.has(a.sp))rigs.set(a.sp,new Brood(g.scene,T,a.sp))
    const rig=a.rig=rigs.get(a.sp)
    if(a.slot)a.slot.root.removeFromParent()
    a.slot=rig.alloc()
    rig.slots.delete(a.slot)
    a.mesh=u.mesh
    u.body.pool=null
    // Dropnauts draws soldier arms separately from the torso. Hiding
    // the torso alone leaves a pair of hands floating over a Skitterling.
    // Our models include their own limbs, so skip that second drawing pass.
    u.body.armsBaked=true
    for(const child of u.mesh.children)child.visible=false
    u.mesh.scale.setScalar(1)
    u.mesh.add(a.slot.root)
  }

  function convert(u,g){
    if(animals.has(u))return animals.get(u)
    const sp=kind(u.role),def=core.za[sp]
    const health=u.maxHp>0?Math.min(1,u.hp/u.maxHp):1
    const a={sp,def,pos:u.pos,yaw:u.yaw||0,phase:0,stride:0,head:0,flinch:0,
      atk:0,death:0,fall:1,age:0,alive:true,scan:0,repath:0,bite:0,charge:0,hatch:hatchSeconds}
    animals.set(u,a)
    u.faction=u.roster=hiveKey
    identify(u,a)
    const colony=ledger(g.campaign)?.worlds[g.planet?.id]
    u.maxHp=sp==='vxMother'?motherHp(colony):def.hp
    u.hp=Math.ceil(u.maxHp*health)
    u.speed=def.speed[2]
    u.weapon=u.weaponKey='unarmed'
    u.w=core.eT.unarmed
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

  // Give each fresh light infantry slot a small pack. Only the original
  // member can call for companions. Otherwise four runners would become
  // sixteen, then sixty-four, as each generation called for the next.
  // Mark the request during setup and spend it on the first active tick,
  // once the game has finished placing the original unit on the map.
  const spawning=new WeakSet()
  function enlist(u,g){
    const a=convert(u,g)
    if(!spawning.has(g)&&!u.ai?.vxPack)
      a.pack=a.sp==='vxSkitter'?3:a.sp==='vxClaw'?1:0
  }

  // A hatchling belongs beside its mother. Normal reinforcements can be
  // moved to the map edge, so tell the game we've already picked a cell.
  // Restore its previous setting even if another mod interrupts a spawn.
  function companions(u,g,role,count){
    const nav=g.nav,old=g._arrPut
    if(!nav||!g.spawnEnemy||spawning.has(g))return
    // Count live units again for each pack. Two mothers can hatch during
    // the same frame, before either one's next target scan.
    let room=role==='runner'?36:12
    for(const v of g.units)if(v.alive&&!v.dead&&belongs(v)&&
      (animals.get(v)?.sp||kind(v.role))===roles[role])room--
    if(room<=0)return
    spawning.add(g)
    try{
      g._arrPut=true
      // Two adjacent packs can choose the same tile. Try another angle
      // if the tile already holds a creature or a soldier. Limit retries
      // so a blocked doorway never stalls the rest of the battle.
      let remaining=Math.min(count,room)
      for(let i=0;i<12&&remaining>0;i++){
        const angle=i*2.4+u.yaw,r=2+(i%6)*.4
        const cell=nav.nearestFree(u.pos.x+r*Math.sin(angle),u.pos.z+r*Math.cos(angle),2)
        if(!cell)continue
        const x=nav.minX+cell[0]+.5,z=nav.minZ+cell[1]+.5
        if(Math.hypot(x-u.pos.x,z-u.pos.z)<1||!nav.los(u.pos.x,u.pos.z,x,z))continue
        if(g.units.some(v=>active(v)&&Math.hypot(v.pos.x-x,v.pos.z-z)<.9))continue
        g.spawnEnemy(x,z,{mode:'assault',faction:hiveKey,roster:hiveKey,team:u.ai?.team,vxPack:true},role)
        remaining--
      }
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
    if(a.pack){
      const count=a.pack
      a.pack=0
      companions(u,g,a.sp==='vxSkitter'?'runner':'raider',count)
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
    // Hatch through the normal spawn function. Each new Skitterling gets
    // a real battle ID. The cap keeps a long siege from growing forever.
    if(a.sp==='vxMother'&&t&&(a.hatch-=dt)<=0){
      a.hatch=hatchSeconds
      companions(u,g,'runner',hatchCount)
    }
    const d=t?distance(u,t):Infinity
    const reach=a.sp==='vxSpine'?quillReach(g,a,t):def.reach
    const clear=t&&d<=Math.max(27,reach)&&g.nav.los(u.pos.x,u.pos.z,t.pos.x,t.pos.z)
    if(a.sp==='vxSiege'&&!a.charge&&clear&&d>8)a.charge=11
    const rushing=a.charge>8&&a.charge<=10
    u.speed=a.charge>10 ? .1 : rushing?12:def.speed[2]*(a.boost?1.18:1)
    const canHit=clear&&d<=reach
    // Infantry stop to aim when they have a target. Give the pathfinder
    // a destination and set the combat target only once we are in reach.
    u.target=canHit?t:null
    const goal=t?.pos||u.ai?.goal||u.ai?.obj||u.ai?.home
    if(canHit){
      u.path=null
      u.yaw=Math.atan2(t.pos.x-u.pos.x,t.pos.z-u.pos.z)
      if(a.bite<=0){
        a.atk=.001
        a.bite=def.bite*(a.boost ? .8 : 1)
        u.lastShot=g.time
        t.damage(rushing?44:def.damage,u,g,{zone:'torso'})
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
      if(a?.slot)a.slot.track.visible=a.slot.fill.visible=false
      return original.call(this,dt,g)
    }
    // The game can roll a human name after setup has already finished.
    // Restore the species on the first tick and after a save is loaded.
    // The voice system recognises the stalker archetype as a creature.
    // Keep role unchanged so a saved heavy still becomes a Behemoth
    // when we load it again, even though both use the same animal sounds.
    if(this.name!==a.def.name||this.ident!==a.identity)identify(this,a)
    if(this.archetype!=='stalker')this.archetype='stalker'
    dress(this,g,a)
    if(!this.mounted&&!this.boarded&&!this.extracted&&!(this.frozen>g.time))
      battle(this,g,a,dt)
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
  vxSpine:['Ranged hunter','Quill shot','Matches base rifle range. Poor visibility forces it closer.'],
  vxGuard:['Brood leader','Blade arms','Nearby Hive creatures move faster and attack more often while this Warrior lives.'],
  vxSiege:['Siege beast','Ramming horns','Braces before a charge. Its horns hit hardest during the rush.'],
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
  const hull=new T.J(),shell=new T.ag(1,1),horn=new T.d(1,1,7)
  hull.name='Voraxis Spore Ark'
  const paint=[0x2e1645,0x783596,0xc07adc,0xffddb0,0xff7524,0x9f234c].map((color,i)=>
    new T.t({color,flatShading:true,emissive:i===4?0xff4805:i===3?0x653722:0x21092b}))
  function piece(parent,color,x,y,z,length,height,width,shape=shell){
    const m=new T.v(shape,paint[color])
    m.position.set(x,y,z)
    m.scale.set(length,height,width)
    parent.add(m)
    return m
  }
  // A cone normally points up. Aim it between two local points instead,
  // so changing the endpoint also changes the length and angle of a tusk.
  function spine(parent,color,r,x,y,z,a,b,c){
    const tip=new T.V(a-x,b-y,c-z)
    const m=piece(parent,color,(x+a)/2,(y+b)/2,(z+c)/2,r,tip.length(),r,horn)
    m.quaternion.setFromUnitVectors(new T.V(0,1,0),tip.normalize())
  }
  piece(hull,0,-3,12,0,39,10,14)
  piece(hull,5,-21,12,0,19,11,15)
  for(let i=0;i<7;i++){
    const x=26-i*9,r=1-.032*(i-3)**2
    piece(hull,1,x,15,0,9,10*r,17*r).rotation.z=-.27
    piece(hull,2,x-3,17,0,4,9*r,15*r).rotation.z=-.35
    spine(hull,3,2.3,x,21*r,0,x-10,29*r,0)
  }
  for(const side of [-1,1]){
    // Mirrored scythes frame the mouth. Rows of smaller amber sacs mark
    // the joints between chitin plates, like the Broodmother on the ground.
    piece(hull,1,26,12,side*9,13,7,7)
    spine(hull,3,5,31,12,side*10,52,14,side*4)
    piece(hull,4,33,16,side*9,4,2,2)
    for(let i=0;i<5;i++){
      const x=15-i*10,z=side*(14-i*.55)
      spine(hull,1,5,x,12,z,x-13,10,z+side*(15-i))
      spine(hull,3,2,x-8,11,z+side*9,x-18,9,z+side*(16-i))
      piece(hull,4,x,15,z,3,3,3).name='spore'
    }
    for(let i=0;i<3;i++){
      const z=side*(4+i*4)
      piece(hull,4,-34,12,z,6,3,3).name='spore'
      spine(hull,2,2.7,-33,10,z,-52+i*3,8+i*3,z+side*6)
    }
  }
  piece(hull,4,35,12,0,5,4,5).name='spore'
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

