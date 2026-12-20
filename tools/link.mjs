// Run with node tools/link.mjs [path/to/app.asar] [SwiftShader|Warp|Both].
// Capture the final sources Three.js would send to WebGL, including its
// defines, expanded shader chunks and our material hooks. Only the test
// exposes these private r170 functions. It never starts the game or writes
// to the game archive, saves or mod files.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const moduleFrom=source=>import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))

async function readThree(){
  const disk=readFileSync(process.argv[2]||'C:/Program Files (x86)/Steam/steamapps/common/Dropnauts/resources/app.asar')
  const assets=JSON.parse(disk.toString('utf8',16,16+disk.readUInt32LE(12))).files.dist.files.assets.files
  const entry=Object.entries(assets).find(([k])=>k.startsWith('three-')&&k.endsWith('.js'))?.[1]
  assert(entry,'Missing Three.js bundle')
  const start=8+disk.readUInt32LE(4)+Number(entry.offset)
  const source=disk.toString('utf8',start,start+entry.size)
  // The bundler renames WebGLPrograms on each build. Locate the material
  // table it contains and export its factory only in this in-memory module.
  const table=source.indexOf('MeshDepthMaterial:"depth",MeshDistanceMaterial:"distanceRGBA"')
  const factory=source.slice(0,table).match(/function ([\w$]+)\([\w$,]+\)\{[^{}]*\{$/)?.[1]
  assert(table>=0&&factory,'Recheck Three.js WebGLPrograms for the installed build')
  const T=await moduleFrom(source+'\nexport {'+factory+' as makePrograms}')
  assert.equal(T.aD.REVISION,'170')
  return T
}

function capturePrograms(T){
  // Intercept shaderSource, the final handoff to the browser. The native
  // ANGLE validator below performs the actual compilation and linking.
  const gl={
    VERTEX_SHADER:0x8b31,FRAGMENT_SHADER:0x8b30,
    createProgram:()=>({}),createShader:type=>({type}),
    shaderSource(shader,source){shader.source=source},
    compileShader(){},attachShader(){},bindAttribLocation(){},linkProgram(){}
  }
  const A=T.aD
  const renderer={
    getContext:()=>gl,getRenderTarget:()=>null,shadowMap:{enabled:true,type:A.PCFShadowMap},
    state:{buffers:{depth:{getReversed:()=>false}}},
    outputColorSpace:A.SRGBColorSpace,toneMapping:A.NoToneMapping
  }
  const maps={get:()=>null},extensions={has:()=>false}
  const capabilities={precision:'highp',getMaxPrecision:()=>'highp',logarithmicDepthBuffer:false,vertexTextures:true}
  const clipping={numPlanes:0,numIntersection:0}
  const scene=new A.Scene()
  const lights={
    directional:[{}],point:[{}],spot:[],rectArea:[],hemi:[],spotLightMap:[],
    directionalShadowMap:[{}],pointShadowMap:[{}],spotShadowMap:[],numSpotLightShadowsWithMaps:0,numLightProbes:0
  }
  const programs=new T.makePrograms(renderer,maps,maps,extensions,capabilities,{},clipping)
  const sources=new Map()
  return (name,mesh,material)=>{
    const params=programs.getParameters(material,lights,[{},{}],scene,mesh)
    const key=programs.getProgramCacheKey(params)
    params.uniforms=programs.getUniforms(material)
    material.onBeforeCompile(params,renderer)
    // Capture each case separately. A cache hit could mask a missing hook
    // or one creature borrowing the shader for another rig.
    const program=programs.acquireProgram(params,name)
    const vertex=program.vertexShader.source,fragment=program.fragmentShader.source
    for(const source of [vertex,fragment]){
      assert(source.startsWith('#version 300 es'),name+' needs GLSL ES 3.00')
      assert(!source.includes('#include <'),name+' has unexpanded shader chunks')
    }
    assert.equal(/^#define USE_INSTANCING$/m.test(vertex),!!mesh.isInstancedMesh,name+' wrong instancing mode')
    assert.match(vertex,/\bvxJoint\b/,name+' missing animation shader')
    // A failed string replacement can leave valid GLSL and frozen limbs.
    // Also verify every custom shader input has a backing field in JS.
    assert.match(vertex,/transformed\s*=\s*vxTurn\s*\*\s*transformed\s*\+\s*vxOffset/,name+' missing motion')
    if(material.isMeshLambertMaterial){
      assert.match(vertex,/vxLight\s*=\s*vxGlow/,name+' missing glow attribute')
      assert.match(fragment,/totalEmissiveRadiance\s*=\s*vxLight/,name+' missing glow')
    }
    for(const [,storage,type,field] of vertex.matchAll(/\b(attribute|uniform)\s+(float|vec[234])\s+(vx\w+)/g)){
      if(storage==='attribute'){
        const attr=mesh.geometry.getAttribute(field)
        assert.equal(attr?.itemSize,type==='float'?1:Number(type.at(-1)),name+' bad attribute '+field)
      }else assert(params.uniforms[field]?.value!=null,name+' missing uniform '+field)
    }
    if(sources.has(key))assert(sources.get(key)===vertex+'\0'+fragment,name+' shader cache collision')
    else sources.set(key,vertex+'\0'+fragment)
    return {name,vertex,fragment}
  }
}

async function main(){
  const T=await readThree()
  const url=new URL('../local.voraxis/',import.meta.url)
  const script=readFileSync(new URL('main.js',url),'utf8')
  const {GpuBrood,types,loadCreatureModels}=await moduleFrom(script+'\nexport {GpuBrood,types}')
  const loaded=await loadCreatureModels({url:url.href,log(){},warn:assert.fail},async path=>{
    assert(path.startsWith(url.href))
    return {ok:true,json:async()=>JSON.parse(readFileSync(new URL(path),'utf8'))}
  })
  assert.equal(loaded,Object.keys(types).length)
  const capture=capturePrograms(T),cases=[]
  for(const id of Object.keys(types)){
    const batch=new GpuBrood(new T.J(),T,id)
    batch.reserve(1)
    const {mesh,material,depth,distance}=batch.gpu
    assert(mesh.isInstancedMesh)
    assert.equal(mesh.material,material)
    assert.equal(mesh.customDepthMaterial,depth)
    assert.equal(mesh.customDistanceMaterial,distance)
    const {root:single}=batch.attach(new T.J())
    assert(single.isMesh&&!single.isInstancedMesh)
    for(const object of [mesh,single]){
      const label=id+' '+(object.isInstancedMesh?'instanced':'single')
      for(const pass of ['material','customDepthMaterial','customDistanceMaterial'])
        cases.push(capture(label+' '+pass,object,object[pass]))
    }
    single.removeFromParent()
    batch.dispose()
  }
  const scriptPath=fileURLToPath(new URL('./validate.ps1',import.meta.url))
  const backend=process.argv[3]||'Both'
  const run=spawnSync('pwsh',['-NoProfile','-File',scriptPath,'-','-Backend',backend],{
    input:JSON.stringify(cases),stdio:['pipe','inherit','inherit']
  })
  if(run.error)throw run.error
  if(run.status!==0)throw Error('ANGLE validation failed')
}

main().catch(err=>{
  // Data URLs in Node stack traces include the full game bundle.
  const stack=(err.stack||String(err)).replace(/data:text\/javascript;base64,[\w+/=]+/g,'<in-memory module>')
  console.error(stack.split('\n').slice(0,8).map(line=>line.slice(0,240)).join('\n'))
  process.exitCode=1
})
