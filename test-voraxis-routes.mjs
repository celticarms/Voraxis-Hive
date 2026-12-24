// Run via node test-voraxis-startup.mjs local.voraxis routes.
// A successful spawn doesn't prove that a scout can get around a wall.
// Exercise the actual grid, request queue and standard JavaScript worker.
// The native port is a stand-in. This tests the game's recovery path
// and the Hive's handling of a pending request, without running C++.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

if(import.meta.main){
  const startup=fileURLToPath(new URL('./test-voraxis-startup.mjs',import.meta.url))
  execFileSync(process.execPath,[startup,process.argv[2]||'local.voraxis','routes'],{stdio:'inherit'})
}

export async function testRoutes(m,world,workerCode,modFile){
  const script=readFileSync(modFile,'utf8')+'\nexport {directChase,paceScout}'
  const {directChase,paceScout}=await import('data:text/javascript;base64,'+
    Buffer.from(script).toString('base64'))
  const {Grid,stepNav,WorkerClient,sN:router,fZ:request,fY:waiting}=m
  const target={alive:true,pos:{x:25.5,z:8.5}}
  const scout=()=>world.make('local.voraxis:vxSkitter',3.5,8.5)
  const chase=animal=>Object.assign(animal,{state:'chase',target,repath:.02,think:.2})
  const clear=new Grid(0,0,32,18)
  const times=new Set()
  for(let i=0;i<760;i++){
    const animal=scout()
    paceScout(animal,clear,[target],i)
    assert(animal.repath>0)
    times.add(animal.repath)
  }
  assert.equal(times.size,32)
  const runner=chase(scout())
  assert(directChase(runner,clear,.02))
  assert.deepEqual(runner.path,[target.pos])

  // Make a short detour. A request for this target must stay pending
  // until the game can supply a real route past the obstruction.
  async function checkDetour(whilePending){
    const grid=new Grid(0,0,32,18)
    grid.markCircle(14.5,8.5,3,1)
    const animal=chase(scout())
    assert(!grid.walkable(animal.pos,target.pos))
    assert(!directChase(animal,grid,.02))
    const ask=()=>request(animal,grid,target.pos.x,target.pos.z,1,{set:(a,path)=>a.path=path})
    stepNav()
    assert.equal(ask(),0)
    assert(waiting(animal))
    assert(!directChase(animal,grid,.02))
    assert(waiting(animal))
    assert.equal(router.client.queue.length,1)
    if(whilePending)await whilePending()
    stepNav()
    await new Promise(resolve=>setImmediate(resolve))
    stepNav()
    assert.equal(ask(),1)
    assert(!waiting(animal))
    assert(animal.path.length>1)
    assert.deepEqual(animal.path.at(-1),target.pos)
    assert(animal.path.some(p=>Math.abs(p.z-8.5)>3))
  }
  const workerBefore=globalThis.Worker,clientBefore=router.client
  const desktopBefore=globalThis.DropnautsDesktop,clockBefore=globalThis.performance
  let closed=false
  try{
    // The browser normally delivers messages asynchronously. Run the
    // bundled worker in its own JS context with the same message boundary.
    globalThis.Worker=class {
      constructor(url){
        assert.match(url.href,/\/path-worker-[\w-]+\.js$/)
        this.self={postMessage:data=>queueMicrotask(()=>this.onmessage({data:structuredClone(data)}))}
        vm.runInNewContext(workerCode,{self:this.self,performance,setTimeout})
      }
      postMessage(data){this.self.onmessage({data:structuredClone(data)})}
    }
    // If the desktop refuses to start the native process, the original
    // JavaScript worker must still be able to answer a scout's request.
    globalThis.DropnautsDesktop={nativePathBuilt:true,nativePath:true,requestNativePath:()=>false}
    const original=m.startWorker()
    await new Promise(resolve=>setImmediate(resolve))
    assert.equal(m.nativeState.state,'refused')
    await checkDetour()
    assert.equal(original.s.remote,1)

    const port={terminate(){closed=true}}
    const client=router.client=new WorkerClient(port,true)
    await checkDetour(async()=>{
      port.onmessage({data:{t:'err',err:'simulated disconnect'}})
      assert(closed&&!client.native&&!client.dead)
      await new Promise(resolve=>setImmediate(resolve))
      assert(client.ready)
    })
    assert.equal(client.s.remote,1)

    // Drop all native replies without reporting an error. Advance only
    // the Node clock so the game can detect the silent worker itself.
    let now=clockBefore.now()
    globalThis.performance={now:()=>now}
    const silent=router.client=new WorkerClient({postMessage(){},terminate(){}},true)
    for(let i=0;i<40&&silent.native;i++){
      now+=200
      await checkDetour()
    }
    assert(!silent.native&&silent.ready&&!silent.dead)
    assert(silent.s.local>0)
    await checkDetour()
    assert.equal(silent.s.remote,1)
    console.log('760 scouts and blocked detours passed after simulated refusal, disconnect and timeout')
  }finally{
    globalThis.performance=clockBefore
    if(desktopBefore===undefined)delete globalThis.DropnautsDesktop
    else globalThis.DropnautsDesktop=desktopBefore
    router.client=clientBefore
    if(workerBefore===undefined)delete globalThis.Worker
    else globalThis.Worker=workerBefore
  }
}
