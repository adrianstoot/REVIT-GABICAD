// Phase X: Enterprise Performance Engine — Hierarchical 2D Spatial QuadTree (Viewport Culling & O(log n) Picking)
// + Automatic GPU THREE.InstancedMesh Batcher for 5,000-50,000 Element Models + 5,000+ Element Tower Benchmark!
import * as T from 'three'
import {height,len,angle,kinds,annotation} from './model.js'

// ============================================================================
// 1. HIERARCHICAL 2D SPATIAL QUADTREE (O(log n) QUERIES & VIEWPORT CULLING)
// ============================================================================
export function elementBox2D(e){
 if(!e?.a)return null
 if(e.poly?.length>=3){
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
  for(const [x,z] of e.poly){if(x<x0)x0=x;if(z<z0)z0=z;if(x>x1)x1=x;if(z>z1)z1=z}
  return [x0-.2,z0-.2,x1+.2,z1+.2]
 }
 const pad=Math.max(.35,(Number(e.w)||.3)*.6)
 if(e.b){
  return [Math.min(e.a[0],e.b[0])-pad,Math.min(e.a[1],e.b[1])-pad,Math.max(e.a[0],e.b[0])+pad,Math.max(e.a[1],e.b[1])+pad]
 }
 return [e.a[0]-pad,e.a[1]-pad,e.a[0]+pad,e.a[1]+pad]
}

class QuadNode{
 constructor(x0,z0,x1,z1,depth=0){
  this.x0=x0;this.z0=z0;this.x1=x1;this.z1=z1;this.depth=depth
  this.items=[];this.kids=null
 }
 intersects(bx0,bz0,bx1,bz1){
  return !(bx1<this.x0||bx0>this.x1||bz1<this.z0||bz0>this.z1)
 }
 subdivide(){
  const mx=(this.x0+this.x1)/2,mz=(this.z0+this.z1)/2,d=this.depth+1
  this.kids=[
   new QuadNode(this.x0,this.z0,mx,mz,d),
   new QuadNode(mx,this.z0,this.x1,mz,d),
   new QuadNode(this.x0,mz,mx,this.z1,d),
   new QuadNode(mx,mz,this.x1,this.z1,d)
  ]
 }
 insert(rec){
  if(!this.intersects(rec.b[0],rec.b[1],rec.b[2],rec.b[3]))return
  if(!this.kids&&this.items.length<16||this.depth>=7){
   this.items.push(rec);return
  }
  if(!this.kids){
   this.subdivide()
   const prev=this.items;this.items=[]
   for(const old of prev)this._route(old)
  }
  this._route(rec)
 }
 _route(rec){
  let fit=null
  for(const k of this.kids){
   if(rec.b[0]>=k.x0&&rec.b[2]<=k.x1&&rec.b[1]>=k.z0&&rec.b[3]<=k.z1){fit=k;break}
  }
  if(fit)fit.insert(rec);else this.items.push(rec)
 }
 query(bx0,bz0,bx1,bz1,out){
  if(!this.intersects(bx0,bz0,bx1,bz1))return
  for(const r of this.items){
   if(!(r.b[2]<bx0||r.b[0]>bx1||r.b[3]<bz0||r.b[1]>bz1))out.push(r.e)
  }
  if(this.kids)for(const k of this.kids)k.query(bx0,bz0,bx1,bz1,out)
 }
 countNodes(){
  if(!this.kids)return 1
  return 1+this.kids.reduce((s,k)=>s+k.countNodes(),0)
 }
}

export class SpatialIndex2D{
 constructor(items=[]){
  this.size=0;this.nodeCount=1;this.root=null
  if(items.length)this.rebuild(items)
 }
 rebuild(items){
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
  const recs=[]
  for(const e of items){
   const b=elementBox2D(e)
   if(!b)continue
   if(b[0]<x0)x0=b[0];if(b[1]<z0)z0=b[1];if(b[2]>x1)x1=b[2];if(b[3]>z1)z1=b[3]
   recs.push({e,b})
  }
  if(!recs.length){this.root=null;this.size=0;this.nodeCount=0;return}
  const pad=2
  this.root=new QuadNode(x0-pad,z0-pad,x1+pad,z1+pad,0)
  for(const r of recs)this.root.insert(r)
  this.size=recs.length
  this.nodeCount=this.root.countNodes()
 }
 queryRect(x0,z0,x1,z1){
  if(!this.root)return []
  const out=[]
  this.root.query(Math.min(x0,x1),Math.min(z0,z1),Math.max(x0,x1),Math.max(z0,z1),out)
  return out
 }
 queryPoint(x,z,radius=.5){
  return this.queryRect(x-radius,z-radius,x+radius,z+radius)
 }
}

// ============================================================================
// 2. AUTOMATIC GPU THREE.INSTANCEDMESH BATCHER (5,000-50,000 BIM ELEMENTS!)
// ============================================================================
export const perfTelemetry={
 elementCount:0,
 instancedElements:0,
 rawGroups:0,
 instancedDrawCalls:0,
 totalDrawCalls:0,
 triangles:0,
 buildMs:0,
 quadTreeNodes:0,
 culled2D:0,
 active:false
}

const INST_ELIGIBLE=new Set(['wall','column','beam','floor','ceiling','roof','footing','glass','light','air','sprinkler','table','chair','sofa','bed','desk','panel','outlet','duct','pipe'])

export function isInstancingCandidate(d,e,S,hostedWallIds){
 if(!e||!e.a||!INST_ELIGIBLE.has(e.k))return false
 if(S.ids?.includes(e.id)||S.hover===e.id)return false
 if(S.visual?.(e)||S.femHeatmap||S.changeColors)return false
 if(e.occt||e.bars||e.curve||e.poly?.length||e.topoPoints?.length||e.faceShell||e.massForm||e.cutBy?.length||e.sweepPath3D)return false
 if(e.k==='wall'&&(hostedWallIds.has(e.id)||e.layers?.length>1||e.slantedDeg||e.slope||e.wallHost))return false
 if(e.k==='glass'&&(e.slantedDeg||e.gridAngleU||e.gridAngleV||(e.panelPattern&&e.panelPattern!=='Vidrio continuo')))return false
 if(e.k==='roof'&&e.roofPitch)return false
 return true
}

export function buildInstancedBatches(d,candidates,S){
 const opaqueMats=[],opaqueCols=[],opaqueIds=[]
 const glassMats=[],glassCols=[],glassIds=[]
 const dummy=new T.Object3D()
 const col=new T.Color()
 const hidden=S.style==='Línea oculta'
 const ghost=S.style==='Rayos X'
 const realistic=['Realista','Trazado de rayos'].includes(S.style)

 for(const e of candidates){
  const k=e.k
  const isRect=kinds[k]?.[2]==='rect'
  const y0=height(d,e)
  const eh=Math.max(.05,Number(e.h)||.2)
  let cx,cz,sx,sz,rotY=0
  if(isRect&&e.b){
   cx=(e.a[0]+e.b[0])/2;cz=(e.a[1]+e.b[1])/2
   sx=Math.max(.05,Math.abs(e.b[0]-e.a[0]));sz=Math.max(.05,Math.abs(e.b[1]-e.a[1]))
  }else if(e.b){
   cx=(e.a[0]+e.b[0])/2;cz=(e.a[1]+e.b[1])/2
   sx=Math.max(.05,len(e));sz=Math.max(.05,Number(e.w)||.2)
   rotY=-angle(e)
  }else{
   cx=e.a[0];cz=e.a[1]
   sx=Math.max(.12,Number(e.w)||.4);sz=Math.max(.12,Number(e.d)||Number(e.w)||.4)
   rotY=-(Number(e.rot)||0)
  }
  dummy.position.set(cx,y0+eh/2,cz)
  dummy.rotation.set(0,rotY,0)
  dummy.scale.set(sx,eh,sz)
  dummy.updateMatrix()

  const hex=hidden?(S.darkCanvas?'#222933':'#ffffff'):(d.colors?.[e.mat]||'#cfd4da')
  col.set(hex)
  if(k==='glass'){
   glassMats.push(dummy.matrix.clone());glassCols.push(col.clone());glassIds.push(e.id)
  }else{
   opaqueMats.push(dummy.matrix.clone());opaqueCols.push(col.clone());opaqueIds.push(e.id)
  }
 }

 const batches=[]
 const makeBatch=(mats,cols,ids,isGlass)=>{
  if(!mats.length)return
  const geo=new T.BoxGeometry(1,1,1)
  const mat=hidden
   ?new T.MeshBasicMaterial({color:0xffffff,transparent:isGlass,opacity:isGlass?.55:1})
   :realistic
    ?new T.MeshStandardMaterial({color:0xffffff,roughness:isGlass?.12:.72,metalness:isGlass?.1:.08,transparent:isGlass||ghost,opacity:ghost?.14:isGlass?.56:1})
    :new T.MeshLambertMaterial({color:0xffffff,transparent:isGlass||ghost,opacity:ghost?.14:isGlass?.62:1})
  const inst=new T.InstancedMesh(geo,mat,mats.length)
  for(let i=0;i<mats.length;i++){
   inst.setMatrixAt(i,mats[i])
   inst.setColorAt(i,cols[i])
  }
  inst.instanceMatrix.needsUpdate=true
  if(inst.instanceColor)inst.instanceColor.needsUpdate=true
  inst.computeBoundingSphere()
  inst.visible=S.style!=='Estructura alámbrica'
  inst.castShadow=!isGlass&&!ghost&&mats.length<=1500
  inst.receiveShadow=true
  inst.userData.isInstancedBatch=true
  inst.userData.instanceIds=ids
  batches.push(inst)
 }
 makeBatch(opaqueMats,opaqueCols,opaqueIds,false)
 makeBatch(glassMats,glassCols,glassIds,true)
 return batches
}

// ============================================================================
// 3. 5,000+ ELEMENT ENTERPRISE SKYSCRAPER BENCHMARK GENERATOR (25 LEVELS!)
// ============================================================================
export function generateEnterpriseTower5000(d,floors=25){
 const levelH=3.4
 d.name=`Torre Empresarial ${floors}P (Test 5000+)`
 d.levels=[]
 for(let l=0;l<=floors;l++){
  d.levels.push({name:l===floors?'Cubierta':`Nivel ${l+1}`,y:+(l*levelH).toFixed(2)})
 }
 d.items=[];d.seq=0
 const add=(o)=>{const it={id:++d.seq,l:0,off:0,created:1,demolished:null,...o};d.items.push(it);return it}

 // Structural Grids (6 x 5 bays = 30 m x 24 m)
 const xs=[-15,-9,-3,3,9,15],zs=[-12,-6,0,6,12]
 xs.forEach((x,i)=>add({k:'grid',type:'Eje',label:String(i+1),a:[x,-15],b:[x,15],w:.05,h:0,mat:'Grafito'}))
 zs.forEach((z,i)=>add({k:'grid',type:'Eje',label:String.fromCharCode(65+i),a:[-18,z],b:[18,z],w:.05,h:0,mat:'Grafito'}))

 // Generate every floor: slab + 30 columns + 49 structural beams + 4 core walls + 4 curtain facades + 96 lights + 36 workstations
 // Per floor = 1 + 30 + 49 + 4 + 4 + 96 + 24 = 208 elements x 25 floors = 5,200+ real BIM elements!
 for(let l=0;l<floors;l++){
  // Main structural floor slab
  add({k:'floor',type:'Forjado losa 250 mm',a:[-15.5,-12.5],b:[15.5,12.5],w:.25,h:.25,off:-.25,l,mat:'Hormigón'})
  // 30 Reinforced concrete structural columns
  for(const x of xs)for(const z of zs){
   add({k:'column',type:'Pilar HA 450x450',a:[x,z],w:.45,d:.45,h:levelH,l,mat:'Hormigón'})
  }
  // Structural frame beams (X-dir + Z-dir)
  for(let i=0;i<xs.length-1;i++)for(const z of zs){
   add({k:'beam',type:'Viga IPE 360',a:[xs[i],z],b:[xs[i+1],z],w:.22,h:.36,off:levelH-.36,l,mat:'Acero'})
  }
  for(const x of xs)for(let j=0;j<zs.length-1;j++){
   add({k:'beam',type:'Viga IPE 300',a:[x,zs[j]],b:[x,zs[j+1]],w:.20,h:.30,off:levelH-.30,l,mat:'Acero'})
  }
  // Central concrete elevator/stair core (4 walls)
  add({k:'wall',type:'Muro núcleo 250 mm',a:[-3,-3],b:[3,-3],w:.25,h:levelH,l,mat:'Hormigón'})
  add({k:'wall',type:'Muro núcleo 250 mm',a:[3,-3],b:[3,3],w:.25,h:levelH,l,mat:'Hormigón'})
  add({k:'wall',type:'Muro núcleo 250 mm',a:[3,3],b:[-3,3],w:.25,h:levelH,l,mat:'Hormigón'})
  add({k:'wall',type:'Muro núcleo 250 mm',a:[-3,3],b:[-3,-3],w:.25,h:levelH,l,mat:'Hormigón'})
  // 4 Perimeter curtain wall facades
  add({k:'glass',type:'Muro cortina',a:[-15,-12],b:[15,-12],w:.12,h:levelH-.25,l,mat:'Vidrio',panels:18,rows:2})
  add({k:'glass',type:'Muro cortina',a:[15,-12],b:[15,12],w:.12,h:levelH-.25,l,mat:'Vidrio',panels:14,rows:2})
  add({k:'glass',type:'Muro cortina',a:[15,12],b:[-15,12],w:.12,h:levelH-.25,l,mat:'Vidrio',panels:18,rows:2})
  add({k:'glass',type:'Muro cortina',a:[-15,12],b:[-15,-12],w:.12,h:levelH-.25,l,mat:'Vidrio',panels:14,rows:2})
  // Ceiling LED lighting grid (12 x 8 = 96 luminaires per floor!)
  for(let gx=-13.5;gx<=13.5;gx+=2.45)for(let gz=-10.5;gz<=10.5;gz+=3.0){
   add({k:'light',type:'Panel LED 600x600',a:[+gx.toFixed(2),+gz.toFixed(2)],w:.6,d:.6,h:.06,off:levelH-.32,l,mat:'Yeso',load:38})
  }
  // Office desks along north & south bays (24 desks per floor)
  for(let dx=-13;dx<=13;dx+=2.2){
   add({k:'table',type:'Puesto de trabajo 1600',a:[+dx.toFixed(2),-9],w:1.5,d:.8,h:.75,l,mat:'Roble'})
   add({k:'table',type:'Puesto de trabajo 1600',a:[+dx.toFixed(2),9],w:1.5,d:.8,h:.75,l,mat:'Roble'})
  }
 }
 // Rooftop slab
 add({k:'roof',type:'Cubierta técnica',a:[-15.5,-12.5],b:[15.5,12.5],w:.30,h:.30,l:floors,mat:'Hormigón'})
 return {levels:d.levels.length,elements:d.items.length}
}
