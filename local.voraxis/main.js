const types = {
  vxSkitter: ['Skitterling',15,.02,10,4,.92,1.45,.49],
  vxClaw: ['Riftclaw',72,.18,8.4,12,1.2,2.3,1],
  vxSpine: ['Spinecaster',45,.08,5.8,8,2.6,29,.88],
  vxGuard: ['Hive Warrior',180,.32,6.6,17,1.45,2.7,1.32],
  vxSiege: ['Siege Behemoth',800,.46,4.1,29,1.85,3.9,2.1],
  vxMother: ['Broodmother',650,.27,2.8,15,2,3,1.7]
}
const waves = [
  [20,'Scouts inbound',[['vxSkitter',8],['vxClaw',2]]],
  [75,'Warrior and spine battery',[['vxGuard',1],['vxSpine',3],['vxSkitter',4]]],
  [145,'Siege Behemoth and Broodmother',[['vxSiege',1],['vxMother',1]]]
]
const distance=(a,b)=>Math.hypot(a.pos.x-b.pos.x,a.pos.z-b.pos.z)
const active=u=>u?.alive && u.pos && !u.dead && !u.extracted && !u.boarded &&
  !u.indoors && !u.transit && !u.away && !u.civTraffic

export default async function setup(api) {
  const base=new URL('./assets/',document.baseURI).href
  const files=[...document.querySelectorAll('link[rel="modulepreload"],script[type="module"][src]')]
    .map(el=>el.href||el.src).concat(performance.getEntriesByType('resource').map(r=>r.name))
  const find=pattern=>files.find(url=>url?.startsWith(base)&&pattern.test(url))
  const boot=find(/\/boot-[\w-]+\.js(?:\?.*)?$/)
  const threeURL=find(/\/three-[\w-]+\.js(?:\?.*)?$/)
  const [core,three]=await Promise.all([
    boot?import(boot):import(base+'boot-Ic72MHNm.js').catch(()=>import(base+'boot-DDGX5QbZ.js')),
    import(threeURL||base+'three-DNGhLaq4.js')
  ])
  if(core.za?.wildDog?.temper!=='hostile'||!Object.isExtensible(core.za)||!three.ag||!three.J)
    throw Error('Voraxis Hive cannot find compatible wildlife and rendering modules')
  const get=name=>window.__sys?.get?.(name) || window.__sys?.[name]
  install(api,core.za,three,()=>get('wildlife'),g=>get('vehicles')?.targets?.(g,'friendly')||[],campaignLayer(api,core))
}

export function install(api,species,T,wildlife,vehicles=()=>[],campaign=null) {
  if(species?.wildDog?.temper!=='hostile'||!Object.isExtensible(species)||!T.ag||!T.J)
    throw Error('Voraxis Hive needs compatible wildlife and rendering modules')
  const boosted={}, definitions={}
  for(const [id,[name,hp,armour,run,damage,bite,reach,size]] of Object.entries(types)){
    const def=species[id]=definitions[id]={...species.wildDog,name,hp,armour,damage,bite,reach,
      speed:[1.1,run*.65,run],h:.94*size,stride:1.15*size,sight:70,pool:size*1.3}
    boosted[id]={...def,speed:[1.2,run*.75,run*1.18],bite:bite*.8}
  }
  const rush={...definitions.vxSiege,speed:[1,3,12],damage:44}
  const brace={...definitions.vxSiege,speed:[1,2,.1]}
  let state
  function reset(data){
    state={elapsed:0,wave:0,retry:0,hatch:12,charge:0,...data}
  }
  reset()
  const save=()=>({...state})
  function fight(g,w,dt,canSpawn){
    const hive=w.W.list.filter(a=>a.alive && !a.frozen && !a.hidden && Object.hasOwn(types,a.sp))
    const leader=hive.find(a=>a.sp==='vxGuard')
    for(const a of hive){
      if(a.sp==='vxSiege'){
        // Use native chase movement so even a rushing beast respects collision.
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
          state.hatch=16
          const room=12-hive.filter(b=>b.sp==='vxSkitter').length
          if(room>0){
            w.W.spawnAround('vxSkitter',a.pos.x,a.pos.z,Math.min(3,room),{role:'enc',spread:7})
            g.invalidateTargets?.()
          }
        }
      } else if(a!==leader){
        a.def=leader && distance(a,leader)<24 ? boosted[a.sp] : definitions[a.sp]
      }
    }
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
      for(const id of Object.keys(types)){
        if(w.rigs.get(id) instanceof Brood)continue
        w.rigs.get(id)?.dispose()
        w.rigs.set(id,new Brood(g.scene,T,id))
        for(const a of w.W.list)if(a.sp===id)a.slot=null
      }
      if(!(dt>0))return
      const strategic=campaign && g.campaign?.systems?.length
      const colony=strategic && ledger(g.campaign)?.worlds[g.planet?.id]
      if(colony && state.serial!==colony.serial)reset({serial:colony.serial})
      let mother=false
      for(const a of w.W.list)if(Object.hasOwn(types,a.sp)){
        a.faction=hiveKey
        if(a.sp==='vxMother' && a.alive && !a.leaving){
          mother=true
          if(colony && a.role==='vx'+colony.serial)a.vxSerial=colony.serial
        }
      }
      const squad=g.squad?.filter(active)||[]
      const eligible=squad.length && g.L && !g.L.underground && !g.L.sealed &&
        g.site.mode!=='outpost' && !g.extracting && !g.waveLive
      fight(g,w,dt,eligible && (!strategic||colony))
      if(strategic&&!colony)return
      if(colony && state.wave===3&&!mother){
        state.wave=2
        state.retry=state.elapsed+15
        state.replace=true
      }
      const wave=waves[state.wave]
      if(!eligible||!wave)return
      const due=colony?[10,40,80][state.wave]:wave[0]
      if((state.elapsed+=dt)<Math.max(due,state.retry))return
      const nav=g.nav,p=squad[0].pos
      state.retry=state.elapsed+5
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
          const amount=colony && sp==='vxSkitter'?Math.ceil(n*colony.stage/3):n
          const batch=w.W.spawnAround(sp,x,z,amount,{role:boss?'vx'+colony.serial:'enc',spread:11})
          for(const a of batch){
            a.faction=hiveKey
            if(boss)a.vxSerial=colony.serial
          }
          count+=batch.length
        }
        if(!count)continue
        state.wave++
        g.invalidateTargets?.()
        const message=colony?(state.wave===3?'Kill the Broodmother to purge this planet':levels[colony.stage]+' • '+wave[1]):wave[1]
        g.alert?.('Voraxis Hive • '+message,'warn',5)
        break
      }
    }
  }
  api.registerSystem(system)
  api.log('Voraxis Hive loaded')
}
// Wildlife handles visibility, terrain height, combat, death and serialization.
class Brood {
  constructor(scene,T,id) {
    this.id=id
    this.scene=scene
    this.T=T
    this.slots=new Set()
    this.shell=new T.ag(1,1)
    this.spike=new T.d(1,1,6)
    this.colors=[0x321d49,0x8747ae,0xffe0ad,0xb72d52,0xff922b].map((color,i)=>
      new T.t({color,flatShading:true,emissive:i===4?0xff5200:0}))
  }
  alloc() {
    const T=this.T, root=new T.J(), body=new T.J(), legs=[], arms=[], tail=[]
    const id=this.id, size=types[id][7]
    root.name='fauna:'+id
    root.scale.setScalar(size)
    root.userData.fauna=true
    root.add(body)
    function joint(parent,x,y,z) {
      const j=new T.J()
      parent.add(j)
      j.position.set(x,y,z)
      return j
    }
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
    piece(body,3,0,0,0,.38,.33,.78)
    for(let i=0;i<4;i++){
      piece(body,i%2,0,.17,.34-i*.26,.49-i*.04,.28,.39,-.28)
      piece(body,2,0,.48,.28-i*.26,.087,.39,.1,-.72,0,true)
    }
    const head=joint(body,0,.04,.55)
    piece(head,0,0,0,.14,.31,.26,.43)
    piece(head,1,0,.14,.08,.34,.2,.48,.25)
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
    let link=body
    for(let i=0;i<6;i++){
      link=joint(link,0,i<3?-.09:.075,i?-.27:-.55)
      tail.push(link)
      piece(link,i===5?2:i%2,0,0,-.13,.2-i*.026,.17-i*.02,.255)
    }
    const dart=id==='vxSpine'?piece(root,4,0,0,0,.07,1.5,.07,0,0,true):null
    const slot={root,body,head,legs,arms,tail,dart}
    this.slots.add(slot)
    this.scene.add(root)
    return slot
  }
  put({root,body,head,legs,arms,tail,dart},a,visible){
    root.visible=visible
    if(!visible)return
    const {x,z}=a.pos, cycle=a.phase*Math.PI*2, step=Math.sin(cycle)*a.stride
    const swing=Math.sin(Math.PI*Math.max(0,a.atk))
    root.position.set(x,(a.y||0)+(this.gy?.(x,z)||0),z)
    root.rotation.y=a.yaw
    // The native attack resolves on impact with a line-of-sight check.
    // Animate its quill along the same line without applying damage twice.
    if(dart){
      dart.visible=!!(a.alive && a.target?.pos && a.atk>0 && a.atk<.6)
      if(dart.visible){
        const dx=a.target.pos.x-x,dz=a.target.pos.z-z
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
    legs.forEach((l,i)=>l.rotation.x=(i===0||i===3?1:-1)*step*.66)
    arms.forEach((l,i)=>l.rotation.x=-.24+1.1*swing+(i?1:-1)*step*.14)
    tail.forEach((l,i)=>l.rotation.y=.17*Math.sin(cycle-i*.66))
  }
  flush(){}
  release(slot){slot.root.removeFromParent();this.slots.delete(slot)}
  dispose(){
    for(const slot of this.slots)this.release(slot)
    for(const res of [this.shell,this.spike,...this.colors])res.dispose()
  }
}

const hiveKey='local.voraxis:hive'
const faction={
  name:'Voraxis Hive',short:'Voraxis',glyph:'hex',col:'#c77bff',roster:'bloomborn',
  aggression:1,rep0:-100,trades:false,bribable:false,galaxy:{systems:0},
  info:'A predatory swarm. Destroy the Broodmother on an infected world to break its colony.'
}
const interval=300
const levels=['','Spores','Nest','Hive world']
const safeWorld=p=>p.start||p.held==='player'||p.ward?.faction==='player'||
  p.sites?.some(s=>s.status!=='lost'&&(s.mode==='outpost'||s.outpost||s.mode==='fob'&&['active','held'].includes(s.status)))
const landable=p=>p.sites?.some(s=>!s.orbitSite&&!['outpost','route'].includes(s.mode))
const ledger=c=>c?.factions?.[hiveKey]?.brood

// Keep state on the native, namespaced faction record so saves stay independent.
export function campaignLayer(api,core){
  const war=Object.values(core).find(m=>['joinWar','flipSystem','flipWorld','worldHolder','wardHeld','warNote']
    .every(k=>typeof m?.[k]==='function'))
  if(!war||typeof core.Oa!=='function'||!core.jP?.lost)
    throw Error('Voraxis needs the Dropnauts campaign war module')
  api.patchTable({table:'FACTIONS',add:{[hiveKey]:faction}})
  const track=tracker()
  const note=(c,s,p,text)=>war.warNote(c,'world','Voraxis • '+text,s.id,true,p.id,false,{faction:hiveKey})
  function seed(c,s,p){
    const h=ledger(c)
    h.worlds[p.id]={stage:1,serial:++h.serial}
    note(c,s,p,'Spores detected on '+p.name+' in '+s.name+'. Kill the Broodmother outdoors. Ctrl+Shift+H opens the hive tracker.')
  }
  function init(c){
    if(!c?.war||!c.factions||!c.systems?.length)return
    const row=c.factions[hiveKey]??={log:[],tributes:0}
    Object.assign(row,{rep:-100,war:true,forever:true,stance:'war',pact:false,ceasefire:0})
    if(!c.war.members.includes(hiveKey)){
      const rel=Object.fromEntries(c.war.members.map(k=>[k,'war']))
      war.joinWar(c,hiveKey,{armies:false,rel})
    }
    if(row.brood){track(c);return}
    row.brood={worlds:{},claims:{},immune:{},serial:0,clock:0,turn:0}
    const candidates=[]
    for(const s of c.systems)for(const p of s.planets){
      if(landable(p)&&!safeWorld(p)&&s.owner!=='player')
        candidates.push({s,p,rank:(s.anchor?4:0)+(s.owner==='lost'?0:1)+(p.ward?.kind==='none'?0:1)+
          ((c.lanes||[]).some(pair=>pair.includes(s.id))?0:8)})
    }
    candidates.sort((a,b)=>a.rank-b.rank)
    if(candidates.length){
      const {s,p}=candidates[0]
      seed(c,s,p)
    }
    track(c)
  }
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
    delete h.worlds[p.id]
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
  function advance(c){
    const h=ledger(c)
    h.turn++
    const sources=new Set(),pool=[]
    for(const s of c.systems){
      for(const p of s.planets){
        const a=h.worlds[p.id]
        if(!a){
          if(!safeWorld(p)&&landable(p)&&s.owner!=='player'&&!(h.immune[p.id]>h.turn))pool.push({s,p})
          continue
        }
        if(safeWorld(p)||a.stage===3&&war.worldHolder(p)!==hiveKey){
          purge(c,s,p)
          continue
        }
        if(a.stage===1){
          a.stage=2
          note(c,s,p,'A nest has formed on '+p.name+' in '+s.name+'.')
        }else if(a.stage===2){
          a.stage=3
          occupy(c,s,p,a)
        }
        if(a.stage===3)sources.add(s.id)
      }
      if(sources.has(s.id)||h.claims[s.id])control(c,s)
    }
    if(!sources.size)return
    const frontier=new Set(sources)
    for(const [x,y] of c.lanes||[]){
      if(sources.has(x))frontier.add(y)
      if(sources.has(y))frontier.add(x)
    }
    const targets=pool.filter(({s})=>frontier.has(s.id))
    if(targets.length){
      const {s,p}=targets[h.turn%targets.length]
      seed(c,s,p)
    }
  }
  api.on('faunaKilled',(animal,killer,g)=>{
    if(animal?.sp!=='vxMother')return
    const c=g?.campaign,h=ledger(c),id=g?.planet?.id
    if(!h?.worlds[id]||animal.vxSerial!==h.worlds[id].serial)return
    const s=c.systems.find(s=>s.planets.some(p=>p.id===id))
    if(s){
      purge(c,s,s.planets.find(p=>p.id===id))
      g.alert?.('Broodmother dead • Planet purged','info',6)
    }
  })
  return {
    campaignInit:init,campaignLoaded:init,
    campaignUpdate(c,dt){
      if(!ledger(c))init(c)
      const h=ledger(c)
      if(!h||!(dt>0))return
      h.clock+=dt
      while(h.clock>=interval){h.clock-=interval;advance(c)}
      track(c)
    }
  }
}

// Use text nodes for generated planet names. No changes to native map labels.
function tracker(){
  if(typeof document==='undefined')return ()=>{}
  let current,box,second=-1
  function draw(){
    const h=ledger(current)
    if(!box||!h)return
    second=Math.floor(h.clock)
    const rows=[]
    for(const s of current.systems)for(const p of s.planets){
      const a=h.worlds[p.id]
      if(a)rows.push({name:s.name+' / '+p.name,stage:a.stage})
    }
    rows.sort((a,b)=>b.stage-a.stage||a.name.localeCompare(b.name))
    const title=document.createElement('strong')
    title.textContent='VORAXIS HIVE    •    '+rows.length+' infected'
    title.style.color='#e1adff'
    const close=document.createElement('button')
    close.textContent='Close'
    close.style.cssText='float:right;cursor:pointer;color:white;background:#4a305d;border:0;padding:4px 9px'
    close.onclick=()=>{box.remove();box=null}
    box.replaceChildren(close,title)
    const add=(text,color)=>{
      const line=document.createElement('div')
      line.textContent=text
      line.style.cssText='padding:7px 0;border-bottom:1px solid #483657;color:'+color
      box.append(line)
    }
    add(rows.length?'Next cycle in '+(interval-second)+'s • Kill the Broodmother on an outdoor mission to purge a world.':'No active infestation.','#c6c0d5')
    for(const r of rows)add(levels[r.stage]+'   ·   '+r.name,['','#bdc5da','#ffcf91','#fa97b2'][r.stage])
  }
  window.addEventListener('keydown',e=>{
    if(e.repeat||!e.ctrlKey||!e.shiftKey||e.code!=='KeyH'||!ledger(current))return
    e.preventDefault()
    e.stopPropagation()
    if(box){box.remove();box=null;return}
    box=document.createElement('aside')
    box.style.cssText='position:fixed;top:12vh;right:2vw;width:min(370px,85vw);max-height:70vh;overflow:auto;z-index:2147483646;padding:16px;background:#141021f7;color:white;border:1px solid #8753ad;font:14px/1.5 system-ui;pointer-events:auto'
    for(const event of ['pointerdown','mousedown','wheel','click'])box.addEventListener(event,e=>e.stopPropagation())
    document.body.append(box)
    draw()
  },true)
  return c=>{
    const changed=c!==current
    current=c
    if(box&&(changed||second!==Math.floor(ledger(c)?.clock)))draw()
  }
}
