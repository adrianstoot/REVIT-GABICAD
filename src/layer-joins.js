// Phase IV: Official Autodesk Revit 2026/2027 Compound Layer Function Priority (1–5 + Custom Priority)
// & Core Boundary Cleanup Engine for Wall–Wall, Wall–Floor, Wall–Roof & Wall–Column Joins (2D, 3D & Vector Sections).
import {len,dist,project,along,height} from './model.js'
import {computeWallMiter} from './wall-joins.js'

export function defaultLayerPriority(fn){
 if(fn==='Estructura')return 1
 if(fn==='Soporte')return 2
 if(fn==='Capa térmica o de aire')return 3
 if(fn==='Acabado 1')return 4
 if(fn==='Acabado 2')return 5
 return 6 // Membrana (0 mm)
}

export function effectivePriority(layer){
 if(!layer)return 5
 if(layer.fn==='Membrana')return 6
 const p=Number(layer.prio)
 return Number.isFinite(p)&&p>=1&&p<=5?Math.round(p):defaultLayerPriority(layer.fn)
}

export function isCoreLayer(layer){
 if(!layer)return false
 return layer.core!=null?!!layer.core:layer.fn==='Estructura'
}

// Official Autodesk Revit 2026/2027 Layer Precedence Law:
// Returns 'A_CUTS_B' | 'B_CUTS_A' | 'MERGE_CLEAN' (same priority + same mat, hide seam!) | 'MEET_LINE' (same prio, diff mat)
export function compareLayerPrecedence(la,lb){
 const cA=isCoreLayer(la),cB=isCoreLayer(lb)
 // Core Boundary Exception: layers inside Core Boundary pass through non-core layers of joined elements!
 if(cA&&!cB)return 'A_CUTS_B'
 if(!cA&&cB)return 'B_CUTS_A'
 const pA=effectivePriority(la),pB=effectivePriority(lb)
 if(pA<pB)return 'A_CUTS_B'
 if(pA>pB)return 'B_CUTS_A'
 return la.mat===lb.mat?'MERGE_CLEAN':'MEET_LINE'
}

function lineIntersect2D(p1,d1,p2,d2){
 const cr=d1[0]*d2[1]-d1[1]*d2[0]
 if(Math.abs(cr)<1e-6)return null
 const rx=p2[0]-p1[0],rz=p2[1]-p1[1]
 const t=(rx*d2[1]-rz*d2[0])/cr
 return [p1[0]+d1[0]*t,p1[1]+d1[1]*t,t]
}

// Normalize layers array for any compound element (adds resolved priority, core, z0..z1 offsets from centerline)
export function resolvedLayers(e){
 const total=e.k==='wall'?e.w:e.h
 const list=e.layers?.length?e.layers:[{fn:'Estructura',prio:1,core:true,mat:e.mat,t:total}]
 let cursor=-total/2
 return list.map((l,index)=>{
  const z0=cursor,z1=cursor+l.t
  cursor+=l.t
  return {
   ...l,index,
   prio:effectivePriority(l),
   core:isCoreLayer(l),
   z0,z1
  }
 })
}

// Find T-junction host wall at endpoint P of wall e (returns {host, sideSign: +1|-1, uOut, hostLayers, hitPt})
function findTJunctionHost(e,isB,levelWalls){
 const L=len(e)
 if(!e.b||L<1e-4||!levelWalls?.length)return null
 const ux=(e.b[0]-e.a[0])/L,uz=(e.b[1]-e.a[1])/L
 const P=isB?e.b:e.a
 const uOut=isB?[ux,uz]:[-ux,-uz]
 let best=null,bestD=Infinity
 for(const o of levelWalls){
  if(o.id===e.id||!o.b||o.curve||o.allowJoin===false||o.joinDisplay==='No limpiar unión')continue
  const Lo=len(o);if(Lo<1e-4)continue
  const oux=(o.b[0]-o.a[0])/Lo,ouz=(o.b[1]-o.a[1])/Lo
  if(Math.abs(ux*ouz-uz*oux)<0.08)continue
  const tol=Math.max(e.w/2+o.w/2+0.12,0.22)
  // Skip pure L-corners (endpoint-to-endpoint) — those use clean face-to-face miter
  if(dist(P,o.a)<=tol||dist(P,o.b)<=tol)continue
  const pr=project(o,P)
  if(pr>0&&pr<Lo){
   const hit=along(o,pr),d=dist(P,hit)
   if(d<=e.w/2+o.w/2+0.1&&d<bestD){
    bestD=d
    const onx=-ouz,onz=oux
    // Determine which side of host wall o we are approaching from (+on or -on)
    const fromP=[P[0]-uOut[0]*Math.min(.5,L*.4)-hit[0],P[1]-uOut[1]*Math.min(.5,L*.4)-hit[1]]
    const approachSign=(fromP[0]*onx+fromP[1]*onz)>=0?1:-1
    best={host:o,hit,oux,ouz,onx,onz,approachSign,uOut}
   }
  }
 }
 return best
}

// Compute exact per-layer stop offset inside host wall o for a single layer L_e approaching from approachSign!
// Walks through host wall o's layers from the approached face inward until encountering a layer that STOPS or MERGES L_e.
function solveLayerStopPlaneInHost(layerE,hostInfo){
 const {host,hit,oux,ouz,onx,onz,approachSign}=hostInfo
 const hLayers=resolvedLayers(host)
 // Order host layers from the approached exterior/interior face inward!
 const ordered=approachSign>0?hLayers.slice().reverse():hLayers.slice()
 let stopZ=approachSign>0?host.w/2:-host.w/2 // default: outer face of host wall
 let stopAction='buttWithSeam',matchedLayer=null
 for(const hl of ordered){
  if(hl.t<=0)continue
  const rel=compareLayerPrecedence(layerE,hl)
  if(rel==='A_CUTS_B'){
   // layerE punches clean through hl -> advance stop plane to far side of hl!
   stopZ=approachSign>0?hl.z0:hl.z1
   stopAction='cuts'
   matchedLayer=hl
  }else if(rel==='MERGE_CLEAN'){
   // Same priority & same material -> penetrate to centerline of hl and hide seam line!
   stopZ=(hl.z0+hl.z1)/2
   stopAction='mergedNoSeam'
   matchedLayer=hl
   break
  }else{
   // Stopped by equal-priority (diff mat) or higher-priority layer -> stop cleanly at near face of hl!
   stopZ=approachSign>0?hl.z1:hl.z0
   stopAction=rel==='MEET_LINE'?'buttWithSeam':'stoppedBy'
   matchedLayer=hl
   break
  }
 }
 const planePt=[hit[0]+onx*stopZ,hit[1]+onz*stopZ]
 return {planePt,dir:[oux,ouz],stopAction,hostId:host.id,hostLayer:matchedLayer?.index??0,hideEndSeam:stopAction==='mergedNoSeam'}
}

// Compute exact world-space 4-corner polygons for EVERY layer of a compound wall,
// resolving BOTH L-corners (layer-by-layer miter!) AND T-junctions (exact Revit Priority 1–5 + Core Boundary penetration!)
export function solveCompoundWallLayerPolygons(e,levelWalls,baseMiter=null){
 if(!e.b||!e.layers?.length||e.curve)return null
 const m=baseMiter||computeWallMiter(e,levelWalls)
 if(!m)return null
 const [ux,uz]=m.u,[nx,nz]=m.n,hw=e.w/2
 const layers=resolvedLayers(e)
 const hostA=m.uncleaned?null:findTJunctionHost(e,false,levelWalls)
 const hostB=m.uncleaned?null:findTJunctionHost(e,true,levelWalls)

 const lerpPt=(p0,p1,f)=>[p0[0]+(p1[0]-p0[0])*f,p0[1]+(p1[1]-p0[1])*f]
 const out=[]
 for(const l of layers){
  if(l.t<=0)continue
  const f0=(l.z0+hw)/Math.max(1e-5,e.w)
  const f1=(l.z1+hw)/Math.max(1e-5,e.w)
  // Default mitered corners interpolated cleanly across overall wall miter!
  let pA0=lerpPt(m.rightA,m.leftA,f0),pA1=lerpPt(m.rightA,m.leftA,f1)
  let pB0=lerpPt(m.rightB,m.leftB,f0),pB1=lerpPt(m.rightB,m.leftB,f1)
  let hideSeamA=false,hideSeamB=false
  const joinMeta=[]

  // Apply exact Revit Priority 1–5 + Core Boundary T-junction penetration at End A!
  if(hostA){
   const stopA=solveLayerStopPlaneInHost(l,hostA)
   const base0=[e.a[0]+nx*l.z0,e.a[1]+nz*l.z0],base1=[e.a[0]+nx*l.z1,e.a[1]+nz*l.z1]
   const i0=lineIntersect2D(base0,[-ux,-uz],stopA.planePt,stopA.dir)
   const i1=lineIntersect2D(base1,[-ux,-uz],stopA.planePt,stopA.dir)
   if(i0&&Math.abs(i0[2])<e.w*3+1.5)pA0=[i0[0],i0[1]]
   if(i1&&Math.abs(i1[2])<e.w*3+1.5)pA1=[i1[0],i1[1]]
   hideSeamA=stopA.hideEndSeam
   joinMeta.push({end:'A',partnerId:stopA.hostId,partnerLayer:stopA.hostLayer,action:stopA.stopAction})
  }
  // Apply exact Revit Priority 1–5 + Core Boundary T-junction penetration at End B!
  if(hostB){
   const stopB=solveLayerStopPlaneInHost(l,hostB)
   const base0=[e.b[0]+nx*l.z0,e.b[1]+nz*l.z0],base1=[e.b[0]+nx*l.z1,e.b[1]+nz*l.z1]
   const i0=lineIntersect2D(base0,[ux,uz],stopB.planePt,stopB.dir)
   const i1=lineIntersect2D(base1,[ux,uz],stopB.planePt,stopB.dir)
   if(i0&&Math.abs(i0[2])<e.w*3+1.5)pB0=[i0[0],i0[1]]
   if(i1&&Math.abs(i1[2])<e.w*3+1.5)pB1=[i1[0],i1[1]]
   hideSeamB=stopB.hideEndSeam
   joinMeta.push({end:'B',partnerId:stopB.hostId,partnerLayer:stopB.hostLayer,action:stopB.stopAction})
  }
  out.push({
   layer:l,
   poly:[pA0,pB0,pB1,pA1],
   hideSeamA,hideSeamB,joinMeta
  })
 }
 return out
}

// Resolve Wall–Floor / Wall–Roof / Wall–Column Vertical Section Compound Priority Cleanup!
// Given a vertical wall cross-section [u0..u1, y0..y1] and horizontal slab [sU0..sU1, sY0..sY1],
// returns cleaned per-layer vertical cut rectangles with exact Priority 1–5 + Core Boundary clipping!
export function resolveVerticalCompoundCleanups(wallLayerRects,slabLayerRects){
 // Each rect: {elId, layer, u0, u1, y0, y1, mat, prio, core}
 const clippedWalls=[]
 const clippedSlabs=slabLayerRects.map(r=>({...r,cuts:[]}))
 for(const w of wallLayerRects){
  let pieces=[{...w}]
  for(const s of clippedSlabs){
   const next=[]
   for(const p of pieces){
    const ou0=Math.max(p.u0,s.u0),ou1=Math.min(p.u1,s.u1)
    const oy0=Math.max(p.y0,s.y0),oy1=Math.min(p.y1,s.y1)
    if(ou1-ou0<=1e-4||oy1-oy0<=1e-4){next.push(p);continue}
    const rel=compareLayerPrecedence(p.layer,s.layer)
    if(rel==='A_CUTS_B'){
     // Wall layer (e.g. Exterior Brick Finish or Core) beats Slab layer -> clip Slab!
     s.cuts.push({u0:ou0,u1:ou1,y0:oy0,y1:oy1,merged:false})
     next.push(p)
    }else if(rel==='B_CUTS_A'||rel==='MERGE_CLEAN'){
     // Slab layer (e.g. Floor Concrete Structure P1 Core) punches through Wall Finish (P4/P5) or merges cleanly!
     if(p.y0<oy0-1e-4)next.push({...p,y1:oy0,hideTopSeam:rel==='MERGE_CLEAN'})
     if(p.y1>oy1+1e-4)next.push({...p,y0:oy1,hideBotSeam:rel==='MERGE_CLEAN'})
    }else{
     next.push(p)
    }
   }
   pieces=next
  }
  clippedWalls.push(...pieces)
 }
 // Subtract cuts from slab pieces
 const finalSlabs=[]
 for(const s of clippedSlabs){
  let sp=[{...s}]
  for(const c of s.cuts){
   const next=[]
   for(const p of sp){
    const ou0=Math.max(p.u0,c.u0),ou1=Math.min(p.u1,c.u1)
    const oy0=Math.max(p.y0,c.y0),oy1=Math.min(p.y1,c.y1)
    if(ou1-ou0<=1e-4||oy1-oy0<=1e-4){next.push(p);continue}
    if(p.u0<ou0-1e-4)next.push({...p,u1:ou0})
    if(p.u1>ou1+1e-4)next.push({...p,u0:ou1})
   }
   sp=next
  }
  finalSlabs.push(...sp)
 }
 return {wallRects:clippedWalls,slabRects:finalSlabs}
}

// Compute complete structured compound layer join metadata for Element Info / Schedules / IFC!
export function layerJoinMetadata(d,e){
 if(!e?.layers?.length)return null
 const layers=resolvedLayers(e)
 const wallPolys=e.k==='wall'&&e.b&&!e.curve
  ?solveCompoundWallLayerPolygons(e,d.items.filter(w=>w.k==='wall'&&w.l===e.l&&w.b&&!w.curve))
  :null
 return layers.map((l,i)=>({
  index:i+1,
  fn:l.fn,
  priority:l.prio,
  core:l.core,
  wrap:!!l.wrap,
  mat:l.mat,
  thickness_mm:+(l.t*1000).toFixed(1),
  joins:wallPolys?.[i]?.joinMeta||[]
 }))
}
