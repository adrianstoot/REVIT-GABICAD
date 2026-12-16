import fs from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {terrainTIN,earthworks,tinVolume} from './src/tin.js'
const points=[[0,0,0],[10,0,2],[10,6,2],[0,6,0],[5,3,1]]
const tin=terrainTIN(points),grade={elevation:1},excavate={elevation:0,footprint:[[2,1],[7,1],[7,4],[2,4]],mode:'excavate'}
assert.strictEqual(tinVolume(tin,-1),120)
assert.throws(()=>terrainTIN([...points,[0,0,1]]))
assert.throws(()=>earthworks(tin,[grade,grade]))
assert.throws(()=>earthworks(tin,[{footprint:[[15,8],[20,12],[32,20]],elevation:0}]))
const browser=await chromium.launch({channel:'msedge',headless:true})
const page=await browser.newPage()
const cases=[]
try{
 await page.goto(process.env.GABI_URL||'http://127.0.0.1:48727/')
 const base={op:'box',a:[0,0,0],b:[2,2,2]},tool={op:'box',a:[1,1,1],b:[4,3,3]}
 const square=z=>[[0,0,z],[1,0,z],[1,1,z],[0,1,z]]
 const ring=[[-5,-3],[5,-3],[5,3],[-5,3]]
 const aperture=[[-1,-1],[1,-1],[1,1],[-1,1]]
 const roof={op:'pitch',ring,holes:[],thickness:.24}
 const tests=[
  ...Object.entries({cut:7,join:19,intersect:1,switch:11}).map(([op,v])=>[{op,base,tool},v]),
  [{op:'fillet',base,radius:.1,axis:'Z'},8-.02*(4-Math.PI)],
  [{op:'chamfer',base,radius:.1,axis:'Z'},7.96],
  [{op:'sweep',section:square(0),path:[[0,0,0],[0,0,4]]},4],
  [{op:'loft',sections:[square(0),square(3).map(([x,y,z])=>[2*x,2*y,z])]},7],
  [{op:'blend',sections:[square(0),square(2),square(5)]},5],
  [{...roof,percent:[40,40,40,40]},14.4],
  [{...roof,percent:[25,0,45,0],holes:[aperture]},13.44],
  [{...roof,percent:[35,30,27,42],holes:[aperture]},13.44],
  [{...roof,ring:[[0,0],[6,0],[6,4],[4,6],[0,6]],percent:[25,25,25,25,25]},8.16],
  [{op:'stack',length:10,bands:[[1,.4,0],[2,.2,-.05]],openings:[[0,.9,0,2.1]]},8-.9*(.4+1.1*.2)],
  [{op:'terrain',base:-1,points},120],
  [{op:'terrain',base:-1,points,grades:[grade]},120,15,15],
  [{op:'terrain',base:-1,points,grades:[excavate]},106.5,13.5,0],
  [{op:'terrain',base:-1,points,grades:[{...excavate,mode:'grade',elevation:1}]},121.5,1.2,2.7],
  [{op:'terrain',base:-1,points,grades:[{...excavate,footprint:[[-1,-1],[1,-1],[1,3],[-1,3]]}]},119.7,.3,0]
 ]
 const results=await page.evaluate(async list=>{
  const w=new Worker('./occt.js',{type:'module'}),out=[]
  for(const [recipe] of list)out.push(await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('Timeout '+recipe.op)),18000)
   w.onmessage=({data})=>{clearTimeout(timer);const {positions,indices,svg,step,hidden,...r}=data;resolve({...r,n:indices?.length,svg:svg?.length,step:step?.size})}
   w.onerror=e=>reject(Error(e.message))
   w.postMessage({recipe,files:recipe.op==='cut'})
  }))
  w.terminate()
  return out
 },tests)
 for(const [i,[recipe,volume,cut,fill]] of tests.entries()){
  const m=results[i],pass=!!m.n&&Math.abs(m.volume-volume)<1e-5&&(cut==null||Math.abs(m.earthwork.cut-cut)<1e-6&&Math.abs(m.earthwork.fill-fill)<1e-6)&&(i!==0||m.step>1000&&m.svg>50)
  console.log(i,recipe.op,pass?'OK':JSON.stringify(m).slice(0,240))
  cases.push({i,op:recipe.op,expected:volume,pass,...m})
 }
 fs.writeFileSync('output/occt-report.json',JSON.stringify(cases,null,2))
 assert(cases.every(c=>c.pass))
}finally{await browser.close()}
