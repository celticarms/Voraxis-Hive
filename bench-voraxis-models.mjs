// Usage from the repo root with Node 24 and the installed game:
// node bench-voraxis-models.mjs [path/to/app.asar] [path/to/1.0.6/main.js]
// Measures CPU pose and instance preparation. GPU drawing, AI, pathfinding,
// health bar rendering and the rest of the game are outside this timer.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
const disk=readFileSync(process.argv[2]||'C:/Program Files (x86)/Steam/steamapps/common/Dropnauts/resources/app.asar')
const assets=JSON.parse(disk.toString('utf8',16,16+disk.readUInt32LE(12))).files.dist.files.assets.files
const entry=Object.entries(assets).find(([k])=>k.startsWith('three-')&&k.endsWith('.js'))[1]
const offset=8+disk.readUInt32LE(4)+Number(entry.offset)
const source=code=>import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
const T=await source(disk.subarray(offset,offset+entry.size))
const previous=process.argv[3]?readFileSync(process.argv[3],'utf8'):
  execFileSync('git',['show','v1.0.6:local.voraxis/main.js'],{encoding:'utf8'})
const old=await source(previous+'\nexport {Swarm}')
const current=await source(readFileSync('local.voraxis/main.js','utf8')+'\nexport {Swarm,GpuBrood}')
let reads=0,bytes=0
const url=new URL('./local.voraxis/',import.meta.url).href
assert.equal(await current.loadCreatureModels({url,log(){},warn:assert.fail},async path=>{
  const data=readFileSync(new URL(path))
  bytes+=data.length
  reads++
  return {ok:true,json:()=>JSON.parse(data)}
}),10)
function make(Rig,id,count){
  const rig=new Rig(new T.J(),T,id)
  const bugs=Array.from({length:count},(_,i)=>{
    const pos={x:i%32*5,z:Math.floor(i/32)*5}
    const animal={sp:'local.voraxis:'+id,pos,yaw:i*.17,phase:i/count,stride:1,atk:0,
      alive:true,age:1,head:.1,flinch:.2,death:0,fall:1,def:{hp:12},hp:11}
    // The mixed run includes moving quills and both Behemoth stances.
    // Each renderer gets the same inputs, including when the shot ends.
    if(id==='vxSpine')animal.target={pos:{x:pos.x+10,z:pos.z+15}}
    if(id==='vxSiege')animal.def.speed=i%2?[1,2,.1]:[1.1,2.665,4.1]
    return {slot:rig.alloc(),animal}
  })
  return {rig,bugs}
}
function frame({herds},time){
  for(const {rig,bugs} of herds){
    for(const {slot,animal} of bugs){
      animal.phase+=.034
      animal.atk=(time%30)/30
      rig.put(slot,animal,true)
    }
    rig.flush()
  }
}
// Count the active instance data for one draw. Each species can have
// different animation fields. Static vertices, colours and joints stay
// on the graphics card and do not need to be sent for each creature.
function instanceBytes(mesh){
  const fields=Object.values(mesh.geometry.attributes).filter(a=>a.isInstancedBufferAttribute)
  fields.push(mesh.instanceMatrix)
  if(mesh.instanceColor)fields.push(mesh.instanceColor)
  return fields.reduce((n,a)=>n+mesh.count*a.itemSize*a.array.BYTES_PER_ELEMENT,0)
}
function benchmark(roster,paths){
  const tests=paths.map(([name,Rig])=>({
    name,herds:roster.map(([id,count])=>make(Rig,id,count)),times:[]
  }))
  // Warm up the rigs, then rotate which path runs first in each block.
  // A live game is required to measure shader work and actual frame rate.
  for(let i=0;i<65;i++)for(const test of tests)frame(test,i)
  for(let block=0;block<30;block++){
    for(let index=0;index<tests.length;index++){
      const test=tests[(block+index)%tests.length]
      for(let i=0;i<10;i++){
        const start=performance.now()
        frame(test,block*10+i)
        test.times.push(performance.now()-start)
      }
    }
  }
  console.log('Visible creatures',Object.fromEntries(roster))
  let expectedTriangles
  for(const test of tests){
    // The CPU rig omits quills between attacks. Take the count snapshot
    // halfway through a shot so both paths include every model part.
    frame(test,9)
    const {name,herds,times}=test
    times.sort((a,b)=>a-b)
    const meshes=herds.flatMap(({rig,bugs})=>{
      if(!rig.gpu)return rig.batches.map(b=>b.mesh)
      assert.equal(rig.gpu.mesh.count,bugs.length,rig.id)
      return [rig.gpu.mesh]
    })
    const instances=meshes.reduce((n,m)=>n+m.count,0)
    const triangles=meshes.reduce((n,m)=>n+m.count*(m.geometry.index??m.geometry.attributes.position).count/3,0)
    const bytes=meshes.reduce((n,m)=>n+instanceBytes(m),0)
    // Compare the two rigs using the same JSON. An artist can change
    // the triangle count without changing the frozen 1.0.6 reference.
    if(herds[0].rig.gpu)assert.equal(triangles,expectedTriangles,name+' should draw the same geometry')
    else expectedTriangles=triangles
    console.log(name,{frames:times.length,meshBatches:meshes.length,instances,triangles,bytes,
      medianMs:+times[150].toFixed(3),p95Ms:+times[284].toFixed(3)})
    for(const {rig} of herds)rig.dispose()
  }
}
const paths=[['JSON CPU',current.Swarm],['JSON GPU preparation',current.GpuBrood]]
benchmark([['vxSkitter',760]],[['1.0.6',old.Swarm],...paths])
// A fixed illustration of a mixed attack, separate from the Ironclad
// opening pack. Neither benchmark changes the game's wave definitions.
benchmark([['vxClaw',80],['vxGuard',40],['vxSpine',32],['vxSiege',8]],paths)
assert.equal(reads,10)
console.log('Recipe bytes',bytes,'startup reads',reads,'additional reads during test',reads-10)
