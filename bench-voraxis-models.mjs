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
const current=await source(readFileSync('local.voraxis/main.js','utf8')+'\nexport {Swarm,SkitterSwarm}')
let reads=0,bytes=0
const url=new URL('./local.voraxis/',import.meta.url).href
assert.equal(await current.loadCreatureModels({url,log(){},warn:assert.fail},async path=>{
  const data=readFileSync(new URL(path))
  bytes+=data.length
  reads++
  return {ok:true,json:()=>JSON.parse(data)}
}),10)
function make(Swarm){
  const rig=new Swarm(new T.J(),T,'vxSkitter')
  const bugs=Array.from({length:760},(_,i)=>({
    slot:rig.alloc(),animal:{sp:'local.voraxis:vxSkitter',pos:{x:i%32*5,z:Math.floor(i/32)*5},
      yaw:i*.17,phase:i/760,stride:1,atk:0,alive:true,age:1,head:.1,flinch:.2,death:0,
      fall:1,def:{hp:12},hp:11}
  }))
  return {rig,bugs,times:[]}
}
const tests=[make(old.Swarm),make(current.Swarm),make(current.SkitterSwarm)]
function frame({rig,bugs},time){
  for(const {slot,animal} of bugs){
    animal.phase+=.034
    animal.atk=(time%30)/30
    rig.put(slot,animal,true)
  }
  rig.flush()
}
// Rotate all three paths through first, middle and last position.
// The GPU case times only preparation of its instance data in Node.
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
assert.equal(reads,10)
console.log('Recipe bytes',bytes,'startup reads',reads,'additional reads during test',reads-10)
for(const [i,{rig,times}] of tests.entries()){
  times.sort((a,b)=>a-b)
  const meshes=rig.gpu?[rig.gpu.mesh]:rig.batches.map(b=>b.mesh)
  const instances=meshes.reduce((n,m)=>n+m.count,0)
  const triangles=meshes.reduce((n,m)=>n+m.count*(m.geometry.index??m.geometry.attributes.position).count/3,0)
  const bytes=meshes.reduce((n,m)=>n+m.count*(m.instanceMatrix.itemSize+(rig.gpu?7:0))*4,0)
  console.log(['1.0.6','JSON CPU','JSON GPU preparation'][i],{frames:times.length,meshBatches:meshes.length,instances,triangles,bytes,
    medianMs:+times[150].toFixed(3),p95Ms:+times[284].toFixed(3)})
  rig.dispose()
}
