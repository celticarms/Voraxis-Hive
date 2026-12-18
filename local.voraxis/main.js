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
  const asset = file => import(new URL('./assets/'+file, document.baseURI).href)
  const [core, three] = await Promise.all([asset('boot-DDGX5QbZ.js'), asset('three-DNGhLaq4.js')])
  const get=name=>window.__sys?.get?.(name) || window.__sys?.[name]
  install(api,core.za,three,()=>get('wildlife'),g=>get('vehicles')?.targets?.(g,'friendly')||[])
}

export function install(api,species,T,wildlife,vehicles=()=>[]) {
  if(species?.wildDog?.temper!=='hostile'||!Object.isExtensible(species)||!T.ag||!T.J)
    throw Error('Voraxis Hive requires Dropnauts boot-DDGX5QbZ')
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
      const squad=g.squad?.filter(active)||[]
      const eligible=squad.length && g.L && !g.L.underground && !g.L.sealed &&
        g.site.mode!=='outpost' && !g.extracting && !g.waveLive
      fight(g,w,dt,eligible)
      const wave=waves[state.wave]
      if(!eligible||!wave||(state.elapsed+=dt)<Math.max(wave[0],state.retry))return
      const nav=g.nav,p=squad[0].pos
      state.retry=state.elapsed+5
      for(let i=0;i<16;i++){
        const angle=i*2.4+state.wave*2.1
        const cell=nav.nearestFree(p.x+52*Math.sin(angle),p.z+52*Math.cos(angle),5)
        if(!cell)continue
        const x=nav.minX+cell[0]+.5,z=nav.minZ+cell[1]+.5
        if(squad.some(u=>Math.hypot(x-u.pos.x,z-u.pos.z)<44))continue
        let count=0
        for(const [sp,n] of wave[2])
          count+=w.W.spawnAround(sp,x,z,n,{role:'enc',spread:11}).length
        if(!count)continue
        state.wave++
        g.invalidateTargets?.()
        g.alert?.('Voraxis Hive • '+wave[1],'warn',5)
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
