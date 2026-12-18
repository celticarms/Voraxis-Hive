const id = 'localRiftclaw'
export default async function setup(api) {
  const asset = file => import(new URL('./assets/'+file, document.baseURI).href)
  const [core, three] = await Promise.all([asset('boot-DDGX5QbZ.js'), asset('three-DNGhLaq4.js')])
  install(api, core.za, three, () => window.__sys?.wildlife)
}

export function install(api, species, T, wildlife) {
  if (species?.wildDog?.temper !== 'hostile' || !Object.isExtensible(species) || !T.ag || !T.J)
    throw Error('Riftclaw needs the Dropnauts boot-DDGX5QbZ wildlife and rendering modules')
  species[id] = {...species.wildDog, name:'Riftclaw', h:.94, hp:72, armour:.18,
    speed:[1.8,4.5,8.4], stride:1.15, damage:12, bite:1.2, reach:2.3, sight:58, pool:1.3}
  let done, elapsed, retry
  function reset(data) {
    done = !!data?.done
    elapsed = data?.elapsed || 0
    retry = 20
  }
  reset()
  const save = () => ({done, elapsed})
  const system = {
    name:'brood',
    siteLoaded(game, state) { reset(state?.ext?.[system.name]) },
    liveRestore(game, data) { reset(data) },
    snapshot:save, liveSnapshot:save,
    update(game, dt) {
      const w = wildlife()
      if (!game.site || !game.scene || !game.nav || w?.W?.game !== game || !w.rigs) return
      // A restored animal can be drawn once before the mod's first update.
      if (!(w.rigs.get(id) instanceof Brood)) {
        w.rigs.get(id)?.dispose()
        w.rigs.set(id, new Brood(game.scene,T))
        for (const a of w.W.list) if (a.sp===id) { a.slot=null; done=true }
      }
      if (done || !game.L || game.L.underground || game.L.sealed || game.site.mode==='outpost'
          || game.extracting || game.waveLive || !(dt>0)) return
      const squad = game.squad?.filter(u=>u.alive && u.pos && !u.dead && !u.extracted &&
        !u.boarded && !u.indoors && !u.transit && !u.away)
      if (!squad?.length || (elapsed+=dt)<retry) return
      retry=elapsed+5
      const nav=game.nav, p=squad[0].pos
      for (let i=0;i<16;i++) {
        const angle=i*2.4, x=p.x+48*Math.sin(angle), z=p.z+48*Math.cos(angle)
        const cell=nav.nearestFree(x,z,5)
        if (!cell) continue
        const cx=nav.minX+cell[0]+.5, cz=nav.minZ+cell[1]+.5
        if (squad.some(u=>Math.hypot(cx-u.pos.x,cz-u.pos.z)<40)) continue
        const pack=w.W.spawnAround(id,cx,cz,2,{role:'enc',spread:5})
        if (!pack.length) continue
        done=true
        game.invalidateTargets?.()
        game.alert?.('Riftclaw movement nearby. Watch your flanks!', 'warn', 5)
        return
      }
    }
  }
  api.registerSystem(system)
  api.log('Riftclaw Brood loaded')
}

// Wildlife handles visibility, terrain height, combat, death and serialization.
class Brood {
  constructor(scene,T) {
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
    root.name='fauna:'+id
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
    const slot={root,body,head,legs,arms,tail}
    this.slots.add(slot)
    this.scene.add(root)
    return slot
  }
  put({root,body,head,legs,arms,tail},a,visible){
    root.visible=visible
    if(!visible)return
    const {x,z}=a.pos, cycle=a.phase*Math.PI*2, step=Math.sin(cycle)*a.stride
    const swing=Math.sin(Math.PI*Math.max(0,a.atk))
    root.position.set(x,(a.y||0)+(this.gy?.(x,z)||0),z)
    root.rotation.y=a.yaw
    body.position.set(0,.81+.05*Math.abs(step)-.48*a.death,.22*swing)
    body.rotation.set(.18*swing-.14*a.flinch,0,a.death*a.fall*1.45)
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
