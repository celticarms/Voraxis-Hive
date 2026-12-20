// These checks exercise our mod in isolation. No personal saves, game
// installation or live window are needed. The full game replay verifies
// the private queue shape and HUD exports against the installed build.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const script=readFileSync(new URL('./local.voraxis/main.js',import.meta.url),'utf8')
const {creatureBars,directChase,paceScout}=await import('data:text/javascript;base64,'+
  Buffer.from(script+'\nexport {creatureBars,directChase,paceScout}').toString('base64'))

const settings={bars:'auto'}
const calls=[]
let depth=0
const ctx={save(){depth++},restore(){depth--}}
const hud=creatureBars({
  oK:settings,ii:{foe:'#c56d65'},
  g4(c,x,y,f,color,width,options){
    assert.equal(c,ctx)
    assert.equal(depth,1)
    calls.push({x,y,f,color,width,...options})
  },
  g5(g,x,y){return !!g.mouse&&Math.abs(g.mouse.x-x)<26&&Math.abs(g.mouse.y-y)<26},
  gY(a,f){return f+.05}
})
const game={time:10,site:{},selected:[],pr:{worldToScreen(p,c,out){return Object.assign(out,{x:p.x,y:p.z})}}}
function scout(){
  return {sp:'local.voraxis:vxSkitter',alive:true,hp:12,maxHp:12,lastHit:-99,
    slot:{root:{visible:true,position:{x:140,y:0,z:200},scale:{y:.49}}}}
}
const a=scout(),world={game,list:[a]}
function draw(n){
  calls.length=0
  hud(ctx,game,world)
  assert.equal(depth,0)
  assert.equal(calls.length,n)
}
draw(0)
a.hp=6
draw(0)
a.lastHit=7
draw(1)
assert.deepEqual(calls[0],{x:140,y:190,f:.5,low:false,color:'#c56d65',width:16,chip:.55})
a.lastHit=5
draw(0)
game.mouse={x:154,y:200}
draw(1)
game.mouse=null
game.selected=[{target:a}]
draw(1)
game.selected=[]
a.hp=4
draw(1)
a.hp=8
a.lastHit=10
world.list.push(...Array.from({length:59},scout))
draw(1)
world.list.push(scout())
draw(0)
settings.bars='always'
draw(1)
a.hp=12
draw(0)
a.hp=2
for(const [object,key,value] of [[a,'dead',true],[a,'hidden',true],[a,'alive',false],
  [a.slot.root,'visible',false],[a.slot.root.position,'x',-25]]){
  const saved=object[key]
  object[key]=value
  draw(0)
  object[key]=saved
}
game.drones=[{...a,sp:'local.voraxis:vxSkyreaver'}]
game.units=[{...a,side:'hostile'}]
world.list.push({...a,sp:'wildDog'})
draw(1)
console.log('Auto/Always, damage, targeting, hover, crowding, fog, drone and army HUD checks passed')

function chase(){
  return {state:'chase',repath:1.3,pos:{x:1.5,z:4},target:{alive:true,pos:{x:18.2,z:-1.4}},
    _pq:{wait:true,n:1,tx:18.2,tz:-1.4,no:1},path:null}
}
const pane={minX:-20,minZ:-20,walkable:()=>true,fcost:[],fcSeg:()=>0}
const nav={paneAt:()=>pane}
const first=chase(),second=chase()
assert(directChase(first,nav)&&directChase(second,nav))
assert.deepEqual(first.path,[{x:18.5,z:-1.5}])
assert(!first._pq.wait&&first.repath===1.3)
first.path.shift()
assert.equal(second.path.length,1)
assert(!directChase(first,nav))
for(const change of [
  b=>b._pq=null,b=>b._pq.wait=false,b=>b._pq.n=2,b=>b.target.dead=true,b=>b.target.pos.x+=.1,
  b=>b._pl=true,b=>b.repath=0,b=>b.state='leave',b=>b.pos.x=17,
  (b,n)=>n.paneAt=null,(b,n)=>n.paneAt=x=>x>5?{}:pane,
  (b,n,blocked)=>n.paneAt=()=>blocked,(b,n,blocked,costly)=>n.paneAt=()=>costly
]){
  const blocked={...pane,walkable:()=>false},costly={...pane,fcSeg:()=>1}
  const b=chase(),n={...nav}
  change(b,n,blocked,costly)
  const before=structuredClone(b)
  assert.equal(directChase(b,n),false)
  assert.deepEqual(b,before)
}
console.log('Independent waypoints, blocked and costly routes, stale requests and moving targets passed')

// A burst of 760 animals arriving on the same update must spread its
// route searches, while leaving the native first decision unchanged.
const fresh=()=>({state:'graze',pos:{x:1.5,z:4},path:null,repath:0,think:.15,_pq:null,_pl:false})
const squad=[{pos:{x:48,z:10}},{pos:{x:-28,z:4}}]
const sample=()=>{
  const times=[]
  for(let i=0;i<760;i++){
    const a=fresh()
    paceScout(a,nav,squad,i)
    assert.deepEqual(a,{...fresh(),repath:a.repath})
    assert(a.repath>0&&a.repath<=4/3)
    times.push(a.repath)
  }
  return times
}
const times=sample()
assert.deepEqual(times,sample())
assert.equal(new Set(times).size,32)
for(const time of new Set(times))assert(times.filter(t=>t===time).length<=24)
let nearest=false
const samePane={...pane,walkable:(start,end)=>{nearest=end.x<start.x&&end.z===start.z;return true}}
paceScout(fresh(),{paneAt:()=>samePane},squad,0)
assert(nearest)
const blocked={...pane,walkable:()=>false},costly={...pane,fcSeg:()=>1}
for(const n of [{},{paneAt:x=>x>0?pane:blocked},{paneAt:()=>blocked},{paneAt:()=>costly}]){
  const a=fresh()
  paceScout(a,n,squad,0)
  assert.deepEqual(a,fresh())
}
for(const overrides of [{state:'leave'},{repath:1},{_pq:{}},{_pl:true},{path:[{}]},{_pl:undefined}]){
  const a={...fresh(),...overrides}
  paceScout(a,nav,squad,0)
  assert.deepEqual(a,{...fresh(),...overrides})
}
// The direct route check comes before a scheduled search on clear
// ground. Keep the game in charge of a new target or a collision.
const due=()=>({...chase(),_pq:null,_pl:false,id:103,think:.14,repath:.02})
const runner=due()
assert(directChase(runner,nav,1/30))
assert.deepEqual(runner.path,[{x:18.5,z:-1.5}])
assert(runner.repath>=1.22&&runner.repath<=1.82)
assert.equal(runner._pq,null)
assert(!directChase(runner,nav,1/30))
for(const overrides of [{think:.01},{repath:0},{_pl:true},{_pq:undefined},{id:undefined},{repath:.25}]){
  const a={...due(),...overrides}
  assert(!directChase(a,nav,1/30))
  assert.deepEqual(a,{...due(),...overrides})
}
for(const surface of [blocked,costly]){
  const a=due()
  assert(!directChase(a,{paneAt:()=>surface},1/30))
  assert.deepEqual(a,due())
}
console.log('760 simultaneous scouts, deterministic search spread, immediate decisions and guarded chase refresh passed')
