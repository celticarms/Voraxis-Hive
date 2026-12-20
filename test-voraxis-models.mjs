// Run from a checkout with Node 24. Give the installed app.asar as the
// first argument and optionally an older release's main.js as the second.
// Compare the validated full-detail JSON with the raw artist recipes.
// The built-in rescue shapes still get a separate missing-file test.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const disk=readFileSync(process.argv[2]||'C:/Program Files (x86)/Steam/steamapps/common/Dropnauts/resources/app.asar')
const assets=JSON.parse(disk.toString('utf8',16,16+disk.readUInt32LE(12))).files.dist.files.assets.files
const entry=Object.entries(assets).find(([k])=>k.startsWith('three-')&&k.endsWith('.js'))[1]
const start=8+disk.readUInt32LE(4)+Number(entry.offset)
const moduleFrom=source=>import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
const T=await moduleFrom(disk.subarray(start,start+entry.size))
// Expose the renderer only in this test. The artists' files are always
// parsed as JSON, and the script never writes to a mod or a save.
const url=new URL('./local.voraxis/',import.meta.url)
const script=readFileSync(new URL('main.js',url),'utf8')
const current=await moduleFrom(script+'\nexport {Brood,Swarm,GpuBrood,broodGPU,types,creatureFiles}')
const legacy=await moduleFrom((process.argv[3]?readFileSync(process.argv[3],'utf8'):script)+'\nexport {Brood,creatureModels}')
const {Brood,Swarm,types,creatureFiles,loadCreatureModels,checkCreatureModel}=current
const files=new Map()
for(const name of Object.values(creatureFiles)){
  const path='models/'+name+'.json'
  files.set(path,JSON.parse(readFileSync(new URL(path,url),'utf8')))
}
// Use an independent module and bypass the loader for the reference.
// This catches dropped parts or changed transforms during validation.
for(const [id,name] of Object.entries(creatureFiles))
  legacy.creatureModels.set(id,structuredClone(files.get('models/'+name+'.json')))
assert.deepEqual(Object.keys(creatureFiles).sort(),Object.keys(types).sort())
const warnings=[]
async function load(change=()=>{}){
  warnings.length=0
  let calls=0
  const count=await loadCreatureModels({url:url.href,log(){},warn:msg=>warnings.push(msg)},async (path,opts)=>{
    assert.equal(opts.cache,'no-store')
    assert(path.startsWith(url.href))
    const file=path.slice(url.href.length)
    const data=structuredClone(files.get(file))
    calls++
    return change(data,file)??{ok:true,json:async()=>data}
  })
  assert.equal(calls,10)
  return count
}
assert.equal(await load(),10,warnings.join('\n'))
function actor(id){
  return {sp:'local.voraxis:'+id,def:{speed:[0,0,.5],hp:100},alive:true,hp:53,pos:{x:3,z:-7},yaw:.36,
    age:2.2,phase:.21,stride:0,death:0,atk:0,head:.2,flinch:.1,fall:-1,target:{pos:{x:5,z:11}}}
}
function snapshot(slot){
  slot.root.updateMatrixWorld(true)
  const result=[]
  slot.root.traverseVisible(o=>{
    if(o.isMesh)result.push({
      type:o.geometry.type,params:o.geometry.parameters,color:o.material.color.getHexString(),
      glow:o.material.emissive?.getHexString(),shadow:o.castShadow,center:o.center?.toArray(),
      world:o.matrixWorld.toArray()
    })
  })
  return result
}
const same=(left,right)=>left.type===right.type&&left.color===right.color&&left.glow===right.glow&&
  left.shadow===right.shadow&&JSON.stringify(left.params)===JSON.stringify(right.params)&&
  JSON.stringify(left.center)===JSON.stringify(right.center)&&left.world.every((n,i)=>Math.abs(n-right.world[i])<1e-6)
// Mesh order can change when artists rearrange lines. Match every piece
// exactly once, including the mid-flight dart. Health now uses the HUD.
for(const id of Object.keys(types)){
  const rigs=[new legacy.Brood(new T.J(),T,id),new Brood(new T.J(),T,id)]
  const slots=rigs.map(r=>r.alloc())
  const a=actor(id)
  for(const [state,visible,attached] of [
    [{},true,false],[{stride:1,atk:.27,vxCrowned:true},true,false],
    [{atk:.7},true,true],[{vxCrowned:false},true,true],[{},false,false],
    [{alive:false,death:1,hp:0},true,false]
  ]){
    Object.assign(a,state)
    rigs.forEach((rig,i)=>rig.put(slots[i],a,visible,attached))
    const [before,after]=slots.map(snapshot)
    assert.equal(after.length,before.length,id)
    for(const piece of before){
      const index=after.findIndex(p=>same(piece,p))
      assert(index>=0,id+' '+piece.type+' differs from reference')
      after.splice(index,1)
    }
  }
  rigs.forEach(r=>r.dispose())
}
console.log('All ten models match the reference through six poses, including the crown, quill, fog and death')

// Simulate a modder adding a new horn, a plate and a pair of eyes. Check
// both the ordinary army mesh and the batched version used in swarms.
const edit=data=>{
  if(data.id.endsWith(':vxSkitter')){
    data.tiles.mint={color:'#33ffcc',emissive:'#007755'}
    data.parts.push(
      {joint:'head',op:'cone',tile:'mint',r:.1,h:.5,rx:.25,seg:8},
      {joint:'tail3',op:'box',tile:'mint',w:.6,h:.2,d:.3,ry:.61},
      {joint:'body',op:'cyl',tile:'mint',r:.3,h:.65,seg:9,rz:.2},
      ...[-.2,.2].map(x=>({joint:'head',op:'sphere',tile:'mint',r:.08,x,seg:7,rings:4})))
  }
  if(data.id.endsWith(':vxMother'))for(const form of ['normal','hive'])
    data.parts.push({joint:'head',form,tile:'bone',op:'box',w:1,h:1,d:1})
}
assert.equal(await load(edit),10)
const regular=new Brood(new T.J(),T,'vxSkitter'),group=new Swarm(new T.J(),T,'vxSkitter')
const s=regular.alloc(),pack=group.alloc(),bug=actor('vxSkitter')
for(const atk of [0,.42]){
  bug.atk=atk
  regular.put(s,bug,true)
  group.put(pack,bug,true)
  group.flush()
  s.root.updateMatrixWorld(true)
  const extras=[]
  s.root.traverse(o=>{if(o.isMesh&&o.material.color.getHexString()==='33ffcc')extras.push(o)})
  assert.equal(extras.length,5)
  assert.equal(extras.filter(p=>p.parent===s.head).length,3)
  for(const p of extras){
    const batch=group.batches.find(b=>b.geometry.type===p.geometry.type&&b.material.color.getHexString()==='33ffcc')
    assert.equal(batch.mesh.count,p.geometry.type==='SphereGeometry'?2:1)
    const matrix=new T.n()
    assert(Array.from({length:batch.mesh.count},(_,i)=>i).some(i=>{
      batch.mesh.getMatrixAt(i,matrix)
      return matrix.elements.every((n,j)=>Math.abs(n-p.matrixWorld.elements[j])<1e-5)
    }))
  }
}
const mother=new Brood(new T.J(),T,'vxMother'),queen=mother.alloc()
for(const vxCrowned of [true,false,true]){
  mother.put(queen,{...actor('vxMother'),vxCrowned},true)
  assert.equal(queen.variants.length,6)
  for(const {mesh,hive} of queen.variants)assert.equal(mesh.visible,vxCrowned===hive)
}
for(const rig of [regular,group,mother]){
  const resources=[...rig.shapes.values(),...rig.colors.values()]
  let disposed=0
  for(const res of resources)res.addEventListener('dispose',()=>disposed++)
  rig.dispose()
  assert.equal(disposed,resources.length)
  assert.equal(rig.scene.children.length,0)
}
console.log('Artist edits, extra shapes, swarm batching, mother variants and disposal passed')

for(const change of [
  m=>m.parts[0].joint='leftWing',m=>m.parts[0].tile='missing',m=>m.parts[0].op='unknown',
  m=>m.parts[0].x=Infinity,m=>m.parts[0].h=-1,m=>m.parts[0].form='hive',
  m=>m.id='local.voraxis:vxClaw',m=>m.hp=999,m=>m.tiles.bone.color='broken',
  m=>m.parts=Array(97).fill(m.parts[0]),m=>m.parts=m.parts.filter(p=>p.joint!=='body')
]){
  const bug=structuredClone(files.get('models/skitterling.json'))
  change(bug)
  assert.throws(()=>checkCreatureModel('vxSkitter',bug))
}
assert.equal(await load(data=>{
  edit(data)
  if(data.id.endsWith(':vxClaw'))return {ok:false,status:404}
  if(data.id.endsWith(':vxSkyreaver'))return {ok:true,json:()=>JSON.parse('{')}
  if(data.id.endsWith(':vxSpine'))data.parts=data.parts.filter(p=>p.joint!=='dart')
}),7)
assert.equal(warnings.length,3)
for(const file of ['riftclaw','spinecaster','skyreaver'])assert(warnings.some(w=>w.includes(file+'.json')))
for(const id of ['vxClaw','vxSpine','vxSkyreaver','vxSkitter']){
  const rig=new Brood(new T.J(),T,id),slot=rig.alloc()
  assert.equal(rig.colors.has('mint'),id==='vxSkitter')
  rig.put(slot,{...actor(id),atk:.3},true)
  if(id==='vxSpine')assert(slot.dart.visible)
  assert(snapshot(slot).length>2)
  rig.dispose()
}
assert.equal(await load(),10)
const restored=new Brood(new T.J(),T,'vxSkitter')
assert(!restored.colors.has('mint'))
restored.dispose()
console.log('Invalid edits rejected, individual file fallback and clean reload passed')

// The draw loop can fall back to the CPU on a different renderer. Exercise
// the installed Three.js classes directly without pretending to time a GPU
// in Node. The offline shader tests separately check animation and linking.
const targetRenderer={isWebGLRenderer:true,capabilities:{isWebGL2:true}}
assert(current.broodGPU(T,targetRenderer))
assert(!current.broodGPU(T,null))
assert(!current.broodGPU({...T,aD:null},targetRenderer))
assert(!current.broodGPU({...T,aD:{...T.aD,REVISION:'unknown'}},targetRenderer))
for(const artist of [false,true]){
  assert.equal(await load(artist?edit:undefined),10)
  const scene=new T.J()
  const rig=new current.GpuBrood(scene,T,'vxSkitter'),gpu=rig.gpu
  const A=T.aD,slots=[]
  for(const [material,key] of [[gpu.material,'lambert'],[gpu.depth,'depth'],[gpu.distance,'distanceRGBA']]){
    const shader={...A.ShaderLib[key],uniforms:{}}
    material.onBeforeCompile(shader)
    assert.equal(shader.uniforms.vxPivot.value.length,12)
    assert(shader.vertexShader.includes('transformed=vxTurn*transformed+vxOffset;'))
    assert(shader.vertexShader.includes('objectNormal=vxTurn*objectNormal;'))
    if(key==='lambert')assert(shader.fragmentShader.includes('totalEmissiveRadiance = vxLight;'))
  }
  const shape=gpu.template,attrs=shape.attributes
  const {body,head,legs,tail}=rig.pose
  // An index is allowed to reuse a vertex. Compare every triangle corner
  // in draw order so a missing plate, a changed winding or a hard edge
  // accidentally smoothed across a joint still fails this test.
  let corner=0
  const seen=new Set()
  for(const batch of rig.batches)for(const part of batch.parts){
    const expected=batch.geometry.clone().applyMatrix4(part.local)
    const {position,normal}=expected.attributes
    const code=[body,head,...legs,...tail].indexOf(part.joint)
    for(let i=0;i<(expected.index?.count??position.count);i++){
      const v=expected.index?expected.index.getX(i):i
      const offset=shape.index.getX(corner++)
      seen.add(offset)
      for(const [src,dst] of [[position,attrs.position],[normal,attrs.normal]]){
        const a=new A.Vector3().fromBufferAttribute(src,v)
        const b=new A.Vector3().fromBufferAttribute(dst,offset)
        assert(a.equals(b))
      }
      assert.equal(attrs.vxJoint.getX(offset),code)
      for(const [field,color] of [['color',batch.material.color],['vxGlow',batch.material.emissive]])
        assert.deepEqual(new A.Color().fromBufferAttribute(attrs[field],offset).toArray(),
          color.toArray().map(Math.fround))
    }
    expected.dispose()
  }
  assert.equal(corner,shape.index.count)
  assert.equal(seen.size,attrs.position.count)
  if(!artist){
    assert.equal(corner/3,880)
    assert.equal(attrs.position.count,924)
  }
  let disposed=0
  for(const n of [2,760]){
    while(slots.length<n)slots.push(rig.alloc())
    slots.forEach((s,i)=>rig.put(s,{...actor('vxSkitter'),phase:i/760,stride:1,atk:.35},true))
    rig.flush()
    const {mesh}=gpu
    assert.equal(mesh.count,n)
    assert.equal(mesh.customDepthMaterial,gpu.depth)
    assert.equal(mesh.customDistanceMaterial,gpu.distance)
    assert.equal(mesh.geometry.attributes.vxWalk.getX(n-1),Math.fround((n-1)/760))
    mesh.addEventListener('dispose',()=>disposed++)
    mesh.geometry.addEventListener('dispose',()=>disposed++)
  }
  assert.equal(disposed,2)
  // Hiding the animal in front must move the next visible bug into its
  // buffer position. Dead bugs still draw with no health strip.
  for(const slot of slots)rig.put(slot,null,false)
  rig.put(slots[24],{...actor('vxSkitter'),alive:false,death:1,fall:-1,hp:0},true)
  rig.flush()
  assert.equal(gpu.mesh.count,1)
  assert(!slots[24].root.parent)
  assert.equal(gpu.mesh.geometry.attributes.vxHit.getZ(0),-1)
  assert.equal(gpu.mesh.instanceMatrix.updateRanges[0].count,16)
  rig.put(slots[24],null,false)
  rig.flush()
  assert(!gpu.mesh.visible)
  for(const resource of [gpu.template,gpu.material,gpu.depth,gpu.distance])
    resource.addEventListener('dispose',()=>disposed++)
  rig.dispose()
  assert.equal(disposed,8)
  assert.equal(scene.children.length,0)
}
console.log('GPU geometry, palette, shadow hooks, custom edits, fog, deaths and 760-slot cleanup passed')
