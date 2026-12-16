import * as T from 'three'
import polygon from 'polygon-clipping'
import {len,along} from './model.js'
import {isCoreLayer} from './layer-joins.js'

const rect=(x0,y0,x1,y1)=>[[[x0,y0],[x1,y0],[x1,y1],[x0,y1],[x0,y0]]]
export function wallProfilePolygons(e,openings){
 const x=len(e)/2
 const holes=openings.filter(o=>o.w>0&&o.h>0&&Number.isFinite(o.t)).map(o=>rect(o.t-x-o.w/2,o.off||0,o.t-x+o.w/2,(o.off||0)+o.h))
 const shell=rect(-x,0,x,e.h)
 return holes.length?polygon.difference(shell,...holes):[shell]
}

// Triangulate each continuous wall face with its holes. Box seams above and below
// the jambs would otherwise be indistinguishable from real edges in a vector export.
export function perforatedWall(e,openings,miter,layers,emit){
 const x=len(e)/2
 const shapes=wallProfilePolygons(e,openings).map(rings=>{
  const loop=r=>r.slice(0,-1).map(([x,y])=>new T.Vector2(x,y))
  const s=new T.Shape(loop(rings[0]))
  s.holes=rings.slice(1).map(r=>new T.Path(loop(r)))
  return s
 })
 if(!shapes.length)return
 let z0=-e.w/2
 for(const l of layers){
  if(!(l.t>0))continue
  const mesh=new T.ExtrudeGeometry(shapes,{bevelEnabled:false,steps:1,depth:l.t})
  const p=mesh.attributes.position
  for(let i=0;i<p.count;i++){
   const dx=p.getX(i),z=z0+p.getZ(i),t=(z+e.w/2)/e.w
   const end=miter?.joinedA&&Math.abs(dx+x)<1e-5?'A':miter?.joinedB&&Math.abs(dx-x)<1e-5?'B':null
   p.setZ(i,z)
   if(end)p.setX(i,miter['left'+end][0]*t+miter['right'+end][0]*(1-t))
  }
  mesh.computeVertexNormals()
  const outline=new T.EdgesGeometry(mesh,10)
  emit(mesh,outline,l)
  outline.dispose();mesh.dispose()
  z0+=l.t
 }
}

// Return exposed finish layers across both jambs and free ends. Stop each return
// at the axis when wrapped from both faces. All coordinates here are in metres.
export function layerReturns(e,openings,miter){
 if(!e.layers?.some(l=>l.wrap)||e.curve)return []
 const L=len(e),hw=e.w/2,run=[]
 if(!miter?.joinedA)run.push([0,1])
 if(!miter?.joinedB)run.push([L,-1])
 for(const o of openings)if(Number.isFinite(o.t)&&o.w>0)run.push([o.t-o.w/2,-1],[o.t+o.w/2,1])
 const faces=[]
 for(const dir of [-1,1]){
  const list=dir<0?[...e.layers].reverse():e.layers
  let thickness=0
  for(const l of list){
   if(isCoreLayer(l))break
   if(l.wrap&&l.t>0){faces.push({dir,layer:l,d:thickness});thickness+=l.t}
  }
 }
 const both=faces.some(f=>f.dir===1)&&faces.some(f=>f.dir===-1)
 const patches=[]
 for(const [x,sign] of run)for(const {dir,layer,d} of faces){
  const u=x+sign*d,v=x+sign*(d+layer.t)
  if(Math.min(u,v)<-1e-6||Math.max(u,v)>L+1e-6)continue
  const z0=(d-hw)*dir,z1=both?0:hw*dir
  patches.push({layer,poly:[along(e,u,z0),along(e,v,z0+layer.t*dir),along(e,v,z1),along(e,u,z1)]})
 }
 return patches
}
export function planRanges(e,openings){
 const L=len(e),ranges=[]
 let start=0
 for(const o of [...openings].sort((a,b)=>a.t-b.t)){
  if(!Number.isFinite(o.t)||!o.w)continue
  const a=Math.max(0,o.t-o.w/2),b=Math.min(L,o.t+o.w/2)
  if(a>=L||b<=0)continue
  if(a>start)ranges.push([start,a])
  start=Math.max(start,b)
 }
 if(start<L)ranges.push([start,L])
 return ranges
}

// Resolve the same mitred ends and openings for PDF and CAD. Curved offsets follow arc length.
export function planPanels(e,openings,miter){
 const L=len(e),hw=e.w/2
 return planRanges(e,openings).map(([start,end])=>{
  const n=e.curve?Math.min(4096,Math.max(3,Math.ceil((end-start)/.04))):1
  const side=sign=>Array.from({length:n+1},(_,i)=>{
   if(!e.curve&&miter){
    if(i===0&&start===0)return sign>0?miter.leftA:miter.rightA
    if(i===n&&end===L)return sign>0?miter.leftB:miter.rightB
   }
   return along(e,start+(end-start)*i/n,sign*hw)
  })
  return [...side(1),...side(-1).reverse()]
 })
}
export function doorPlan(e,thickness){
 const x=e.flip?-1:1,y=e.flipFace?1:-1
 const hinge=along(e,-x*e.w/2,y*thickness/2)
 const point=a=>along(e,x*e.w*(Math.cos(a)-.5),y*(thickness/2+e.w*Math.sin(a)))
 return {hinge,tip:point(Math.PI/2),arc:Array.from({length:25},(_,i)=>point(Math.PI*i/48))}
}
