// Offline only. Run node test-voraxis-gpu.mjs [path/to/app.asar] [poses.json].
// The optional file contains shader inputs and reference transforms for
// the offscreen ANGLE test. No campaign, save or running game is needed.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
const disk=readFileSync(process.argv[2]||'C:/Program Files (x86)/Steam/steamapps/common/Dropnauts/resources/app.asar')
const assets=JSON.parse(disk.toString('utf8',16,16+disk.readUInt32LE(12))).files.dist.files.assets.files
const entry=Object.entries(assets).find(([k])=>k.startsWith('three-')&&k.endsWith('.js'))[1]
const start=8+disk.readUInt32LE(4)+Number(entry.offset)
const moduleFrom=source=>import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
const T=await moduleFrom(disk.subarray(start,start+entry.size)),A=T.aD
const url=new URL('./local.voraxis/',import.meta.url)
const script=readFileSync(new URL('main.js',url),'utf8')
const {Brood,Swarm,GpuBrood,makeRig,types,loadCreatureModels}=
  await moduleFrom(script+'\nexport {Brood,Swarm,GpuBrood,makeRig,types}')
const renderer={isWebGLRenderer:true,capabilities:{isWebGL2:true}}
const game={scene:new T.J(),pr:{renderer}}
const cases=[]
const rows=[
  {},{atk:.37,stride:1,phase:.21,vxCrowned:true},
  {atk:.59,stride:.32,phase:.67,flinch:.85,head:-.5,yaw:-1.3,target:{pos:{x:-21,z:-17}}},
  {atk:.6,phase:.9,def:{speed:[0,0,.1]},vxCrowned:true},
  {atk:.4,target:null},{atk:.22,target:{pos:{x:5,z:-7}},yaw:.92},
  {atk:.32,alive:false,death:.5,fall:-1,vxCrowned:true},{atk:0,alive:false,death:1}
]
function animal(id,i){
  return {sp:'local.voraxis:'+id,def:{speed:[0,0,3]},alive:true,pos:{x:5,z:-7},y:.1,yaw:.4,
    age:.4+i*.49,phase:.29,stride:0,death:0,atk:0,head:.2,flinch:.16,fall:1,
    target:{pos:{x:21,z:3}},...rows[i]}
}
function compile(material,key){
  const shader={...A.ShaderLib[key],uniforms:{}}
  material.onBeforeCompile(shader)
  return shader
}
function fixture(rig){
  const {material,depth,distance}=rig.gpu
  const shaders=[compile(material,'lambert'),compile(depth,'depth'),compile(distance,'distanceRGBA')]
  const header=s=>s.vertexShader.split('#include <common>\n')[1].split('bool vxShown()')[0]
  for(const s of shaders){
    assert.equal(header(s),header(shaders[0]))
    assert(s.vertexShader.includes('if(!vxShown()) transformed=vec3(0.);'))
  }
  // Run the real animation function once for each joint and pose. Keep
  // its three basis vectors and position. An invisible piece writes zero.
  const source=shaders[1].vertexShader.split('#include <common>\n')[1].split('#include')[0].split('void main()')[0]
  const vertex='#version 300 es\nprecision highp float;\n'+source.replaceAll('attribute ','in ')+`
out vec3 a,b,c,d;
void main(){
  mat3 m; vec3 t;
  vxAnimate(m,t);
  if(!vxShown()){m=mat3(0.); t=vec3(0.);}
  a=m[0]; b=m[1]; c=m[2]; d=t;
  gl_Position=vec4(0.,0.,0.,1.);
}`
  const pivot=shaders[1].uniforms.vxPivot.value.flatMap(v=>v.toArray())
  return {name:rig.id,vertex,attributes:{vxJoint:{size:1,values:[]}},uniforms:{vxPivot:pivot},expected:[]}
}
function record(probe,pose,inputs,i,codes){
  // The outer transform is checked separately. The CPU rig computes
  // everything beneath it, independently of the shader's instructions.
  pose.root.matrixAutoUpdate=false
  pose.root.matrix.identity()
  pose.root.updateMatrixWorld(true)
  const {body,head,legs,arms,tail,crest,dart}=pose
  const joints=[body,head,...legs,...tail,...arms,crest||dart]
  for(const code of codes){
    const node=joints[code%16]
    assert(node,'No CPU joint for '+probe.name+' '+code)
    probe.attributes.vxJoint.values.push(code)
    for(const [name,field] of Object.entries(inputs)){
      const size=field.itemSize
      const attr=probe.attributes[name]??={size,values:[]}
      const data=field.array.subarray(i*size,(i+1)*size)
      assert(data.every(Number.isFinite),name)
      attr.values.push(...data)
    }
    if(!node.visible||code>=16&&(code>=32)!==crest.visible){
      probe.expected.push(...Array(12).fill(0))
      continue
    }
    // The dart's scale was already baked into the mesh, leaving only
    // its translation and rotation for the shader to reproduce.
    const matrix=node===dart?new T.n().makeRotationFromEuler(dart.rotation).setPosition(dart.position):node.matrixWorld
    probe.expected.push(...matrix.elements.filter((_,k)=>k%4!==3))
  }
}
function compareRoot(pose,root){
  assert.deepEqual(root.position.toArray(),pose.root.position.toArray())
  assert.deepEqual(root.scale.toArray(),pose.root.scale.toArray())
  assert.deepEqual(root.quaternion.toArray(),pose.root.quaternion.toArray())
  assert.equal(root.visible,pose.root.visible)
}

async function checkModels(artist){
  const count=await loadCreatureModels({url:url.href,log(){},warn:assert.fail},async path=>{
    const model=JSON.parse(readFileSync(new URL(path)))
    if(artist&&model.id.endsWith(':vxMother')){
      for(const form of ['normal','hive'])
        model.parts.push({joint:'head',form,tile:'bone',op:'box',w:1,h:1,d:.5})
    }
    return {ok:true,json:()=>model}
  })
  assert.equal(count,10)
  for(const id of artist?['vxMother']:Object.keys(types)){
    const cpu=new Brood(new T.J(),T,id),pose=cpu.alloc()
    const rig=makeRig(game,T,id)
    assert(rig instanceof GpuBrood)
    const probe=fixture(rig)
    if(artist)probe.name+=' custom plates'
    cases.push(probe)
    const shape=rig.gpu.template
    const codes=new Set(shape.attributes.vxJoint.array)
    if(id==='vxMother'){
      assert(codes.has(44),'crowned crest')
      if(artist)assert(codes.has(17)&&codes.has(33),'ordinary and crowned head plates')
    }
    if(id==='vxSpine')assert(codes.has(12),'moving dart')
    assert.equal(shape.index.count,rig.batches.reduce((n,{parts,geometry})=>
      n+parts.length*(geometry.index??geometry.attributes.position).count,0))
    cpu.gy=rig.gy=(x,z)=>x+.3*z
    const slots=rows.map(()=>rig.alloc())
    const actors=rows.map((_,i)=>animal(id,i))
    const before=structuredClone(actors)
    for(const [i,a] of actors.entries()){
      rig.put(slots[i],a,true)
      cpu.put(pose,a,true)
      compareRoot(pose,slots[i].root)
    }
    rig.flush()
    assert.deepEqual(actors,before)
    const {mesh,inputs}=rig.gpu
    assert.equal(mesh.count,actors.length)
    assert.equal(mesh.customDepthMaterial,rig.gpu.depth)
    assert.equal(mesh.customDistanceMaterial,rig.gpu.distance)
    for(const [i,a] of actors.entries()){
      const matrix=new T.n()
      mesh.getMatrixAt(i,matrix)
      assert.deepEqual(matrix.toArray(),slots[i].root.matrix.toArray().map(Math.fround))
      cpu.put(pose,a,true)
      record(probe,pose,inputs,i,codes)
    }
    for(const s of slots)rig.put(s,null,false)
    rig.flush()
    assert(!mesh.visible&&mesh.count===0)
    rig.put(slots[1],actors[0],true)
    rig.flush()
    assert.equal(mesh.count,1)
    cpu.put(pose,actors[0],true)
    compareRoot(pose,slots[1].root)
    record(probe,pose,inputs,0,codes)
    for(const field of Object.values(inputs))assert.equal(field.updateRanges[0].count,field.itemSize)

    // Drones and converted army units bypass flush. Give two of them
    // different ages and headings, then update them in reverse order.
    const hosts=[new T.J(),new T.J()]
    const attachments=hosts.map(h=>rig.attach(h))
    game.scene.add(...hosts)
    const shaders=attachments.map(({root})=>[
      compile(root.material,'lambert'),compile(root.customDepthMaterial,'depth'),
      compile(root.customDistanceMaterial,'distanceRGBA')
    ])
    assert.equal(rig.slots.size,slots.length)
    assert.equal(attachments[0].root.geometry,attachments[1].root.geometry)
    assert.notEqual(attachments[0].root.material,attachments[1].root.material)
    let disposed=0
    const ref=cpu.attach(new T.J())
    for(const j of [1,0]){
      const slot=attachments[j]
      if(id==='vxSkyreaver')slot.root.rotation.y=ref.root.rotation.y=Math.PI/2
      rig.put(slot,actors[j],true,true)
      cpu.put(ref,actors[j],true,true)
      compareRoot(ref,slot.root)
      record(probe,ref,slot.inputs,0,codes)
      for(const m of [slot.root.material,slot.root.customDepthMaterial,slot.root.customDistanceMaterial])
        m.addEventListener('dispose',()=>disposed++)
    }
    for(const [j,slot] of attachments.entries())for(const s of shaders[j]){
      for(const [name,field] of Object.entries(slot.inputs)){
        const value=s.uniforms[name].value
        assert.deepEqual(field.itemSize===1?[value]:Array.from(value),Array.from(field.array))
      }
    }
    let freed=0
    shape.addEventListener('dispose',()=>freed++)
    attachments[0].root.removeFromParent()
    assert.equal(freed,0)
    for(const h of hosts)h.removeFromParent()
    assert.equal(freed,1)
    assert.equal(disposed,6)
    // A whole scene can unload without removing each unit individually.
    const abandoned=rig.attach(new T.J()).root
    for(const m of [abandoned.material,abandoned.customDepthMaterial,abandoned.customDistanceMaterial])
      m.addEventListener('dispose',()=>disposed++)
    rig.dispose()
    assert.equal(freed,2)
    assert.equal(rig.attached,0)
    assert.equal(disposed,9)
    abandoned.removeFromParent()
    assert.equal(disposed,9)
    cpu.dispose()
    assert.equal(game.scene.children.length,0)
  }
}
await checkModels(false)
await checkModels(true)
for(const [three,pr] of [
  [T,{}],[T,{renderer:{isWebGLRenderer:true,capabilities:{isWebGL2:false}}}],
  [{...T,aD:{...A,REVISION:'other'}},game.pr],
  [{...T,aD:{...A,ShaderLib:{...A.ShaderLib,depth:{vertexShader:''}}}},game.pr]
]){
  for(const [id,army,expected] of [['vxClaw',false,Swarm],['vxMother',false,Brood],['vxGuard',true,Brood]]){
    const rig=makeRig({...game,pr},three,id,army)
    assert.equal(rig.constructor,expected)
    rig.dispose()
  }
}
if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify(cases))
console.log('All ten GPU models, mixed poses, custom mother plates, attachments, fog, reuse and CPU fallback passed')
console.log(cases.reduce((n,p)=>n+p.expected.length/12,0),'joint transforms prepared for offscreen comparison')
