// Phase IV: True B-Rep / BVH-CSG Solid Boolean Kernel, Rational NURBS Curve & Surface Evaluator,
// Rotation-Minimizing Bishop Frame 3D Profile Sweeps & Swept Blends, Curved Walls with True Curved
// CSG Openings, and Full Topological & Exact Quantity Metadata Registry (Revit 2027.4).
import * as T from 'three'
import {Brush,Evaluator,SUBTRACTION,ADDITION,INTERSECTION} from 'three-bvh-csg'
import {get,len,angle,along,height,dist} from './model.js'
import {inPhase} from './phases.js'
import {clampedKnotVector,evalNURBSCurve,evalNURBSSurface,evalWallCurveAt,sampleWallCurve,wallCurveLength,evalWallCurveByDist,projectOntoWallCurve} from './nurbs-math.js'
export {clampedKnotVector,evalNURBSCurve,evalNURBSSurface,evalWallCurveAt,sampleWallCurve,wallCurveLength,evalWallCurveByDist,projectOntoWallCurve}

const csgEval=new Evaluator()
csgEval.useGroups=false
csgEval.attributes=['position','normal','uv']

// Global live B-Rep topological metadata registry keyed by element ID
export const brepRegistry=new Map()
export function clearBRepRegistry(){brepRegistry.clear()}

// ============================================================================
// 2. ROTATION-MINIMIZING BISHOP FRAME + ARBITRARY 2D PROFILE SWEEPS / BLENDS
// ============================================================================
export const SWEEP_PROFILES={
 'Rectangular':(w=.22,h=.28)=>[[-w/2,0],[w/2,0],[w/2,h],[-w/2,h]],
 'Cornisa clásica':(w=.30,h=.32)=>[[0,0],[w*.35,0],[w*.35,h*.22],[w*.68,h*.38],[w*.68,h*.58],[w,h*.76],[w,h],[0,h]],
 'Moldura cóncava (Escocia)':(w=.24,h=.24)=>[[0,0],[w,0],[w,h*.2],[w*.72,h*.32],[w*.48,h*.55],[w*.32,h*.8],[w*.2,h],[0,h]],
 'Perfil L (Angular)':(w=.25,h=.25)=>[[0,0],[w,0],[w,h*.28],[w*.28,h*.28],[w*.28,h],[0,h]],
 'Perfil U (Canal)':(w=.26,h=.24)=>[[0,0],[w,0],[w,h],[w*.76,h],[w*.76,h*.26],[w*.24,h*.26],[w*.24,h],[0,h]],
 'Perfil T':(w=.28,h=.26)=>[[-w*.16,0],[w*.16,0],[w*.16,h*.7],[w/2,h*.7],[w/2,h],[-w/2,h],[-w/2,h*.7],[-w*.16,h*.7]],
 'Bocel / Media caña':(w=.20,h=.20)=>{
  const pts=[[0,0]];for(let i=0;i<=10;i++){const a=-Math.PI/2+i*Math.PI/10;pts.push([w*Math.cos(a),h*.5+h*.5*Math.sin(a)])};pts.push([0,h]);return pts
 },
 'Vierteaguas (Trapecio)':(w=.32,h=.16)=>[[0,0],[w,0],[w,h*.55],[0,h]],
 'Ranura en V (Telar)':(w=.08,h=.12)=>[[.02,0],[.02,h],[-w,h*.5]]
}

export function getSweepProfile2D(name,w=.22,h=.26,customPts=null){
 if(name==='Personalizado'&&Array.isArray(customPts)&&customPts.length>=3)return customPts
 const fn=SWEEP_PROFILES[name]||SWEEP_PROFILES['Rectangular']
 return fn(Math.max(.02,w),Math.max(.02,h))
}

// Compute Rotation-Minimizing Bishop Frames along an arbitrary 3D polyline (zero torsion twist!)
export function computeRMF(pts3D,upHint=new T.Vector3(0,1,0)){
 const n=pts3D.length
 const V=pts3D.map(p=>p instanceof T.Vector3?p.clone():new T.Vector3(p[0],p[1],p[2]))
 const tangents=[]
 for(let i=0;i<n;i++){
  const a=V[Math.max(0,i-1)],b=V[Math.min(n-1,i+1)]
  const t=b.clone().sub(a)
  if(t.lengthSq()<1e-10)t.set(1,0,0)
  tangents.push(t.normalize())
 }
 // Initial right & up vectors orthogonal to tangents[0]
 const t0=tangents[0]
 let r0=new T.Vector3().crossVectors(t0,upHint)
 if(r0.lengthSq()<1e-5)r0.crossVectors(t0,new T.Vector3(1,0,0))
 r0.normalize()
 const s0=new T.Vector3().crossVectors(r0,t0).normalize()
 const frames=[{pos:V[0],T:t0,R:r0,S:s0}]
 // Double reflection method (Wang et al. 2008)
 for(let i=0;i<n-1;i++){
  const v1=V[i+1].clone().sub(V[i])
  const c1=v1.dot(v1)
  if(c1<1e-10){frames.push({pos:V[i+1],T:tangents[i+1],R:frames[i].R.clone(),S:frames[i].S.clone()});continue}
  const rL=frames[i].R.clone().addScaledVector(v1,-2/c1*v1.dot(frames[i].R))
  const tL=frames[i].T.clone().addScaledVector(v1,-2/c1*v1.dot(frames[i].T))
  const v2=tangents[i+1].clone().sub(tL)
  const c2=v2.dot(v2)
  const rNext=c2>1e-10?rL.clone().addScaledVector(v2,-2/c2*v2.dot(rL)):rL.clone()
  rNext.normalize()
  const sNext=new T.Vector3().crossVectors(rNext,tangents[i+1]).normalize()
  frames.push({pos:V[i+1],T:tangents[i+1],R:rNext,S:sNext})
 }
 return frames
}

// Ensure CCW 2D polygon winding so swept solids always have outward normals
function ensureCCW2D(poly){
 let area=0
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length]
  area+=(a[0]*b[1]-b[0]*a[1])
 }
 return area<0?poly.slice().reverse():poly.slice()
}

// Build a watertight manifold 3D solid sweeping a 2D closed profile (or Swept Blend with endScale / endProfile) along any 3D path!
export function buildSweptSolid3D(path3D,profile2D,opts={}){
 if(!path3D||path3D.length<2||!profile2D||profile2D.length<3)return null
 const profA=ensureCCW2D(profile2D)
 const closed=!!opts.closed
 const endScale=Number.isFinite(opts.endScale)?opts.endScale:1
 const frames=computeRMF(path3D,opts.upHint||new T.Vector3(0,1,0))
 const nF=frames.length,nP=profA.length
 const rings=[]
 for(let i=0;i<nF;i++){
  const f=nF>1?i/(nF-1):0
  const sc=1+(endScale-1)*f
  const {pos,R,S}=frames[i]
  const ring=[]
  for(let j=0;j<nP;j++){
   const px=profA[j][0]*sc,py=profA[j][1]*sc
   ring.push([
    pos.x+R.x*px+S.x*py,
    pos.y+R.y*px+S.y*py,
    pos.z+R.z*px+S.z*py
   ])
  }
  rings.push(ring)
 }
 const positions=[],uvs=[]
 const pushTri=(a,b,c)=>{
  positions.push(...a,...b,...c)
  uvs.push(0,0,1,0,1,1)
 }
 const segCount=closed?nF:nF-1
 for(let i=0;i<segCount;i++){
  const r0=rings[i],r1=rings[(i+1)%nF]
  for(let j=0;j<nP;j++){
   const jn=(j+1)%nP
   pushTri(r0[j],r1[j],r1[jn])
   pushTri(r0[j],r1[jn],r0[jn])
  }
 }
 // Watertight planar end caps via Three.js ShapeUtils earcut triangulation!
 if(!closed){
  const capTris=T.ShapeUtils.triangulateShape(profA.map(([x,y])=>new T.Vector2(x,y)),[])
  const rStart=rings[0],rEnd=rings[nF-1]
  for(const [i0,i1,i2] of capTris){
   pushTri(rStart[i0],rStart[i1],rStart[i2]) // outward (-T) since R x S = -T!
   pushTri(rEnd[i0],rEnd[i2],rEnd[i1])       // outward (+T)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
 geo.computeVertexNormals()
 return geo
}

// ============================================================================
// 3. EXACT SYNCHRONOUS BVH-CSG SOLID BOOLEAN ENGINE
// ============================================================================
export function normalizeForCSG(rawGeo){
 if(!rawGeo?.attributes?.position)return null
 const g=rawGeo.index?rawGeo.toNonIndexed():rawGeo.clone()
 const count=g.attributes.position.count
 if(count<3)return null
 if(!g.attributes.normal)g.computeVertexNormals()
 if(!g.attributes.uv){
  const uv=new Float32Array(count*2)
  const pos=g.attributes.position
  for(let i=0;i<count;i++){uv[i*2]=pos.getX(i);uv[i*2+1]=pos.getY(i)+pos.getZ(i)}
  g.setAttribute('uv',new T.BufferAttribute(uv,2))
 }
 // Remove extraneous attributes that could mismatch between Brush A and Brush B
 for(const k of Object.keys(g.attributes)){
  if(!['position','normal','uv'].includes(k))g.deleteAttribute(k)
 }
 g.computeBoundingBox()
 g.computeBoundingSphere()
 return g
}

export function csgBoolean(geoA,geoB,op='SUBTRACT'){
 const a=normalizeForCSG(geoA),b=normalizeForCSG(geoB)
 if(!a)return null
 if(!b)return a
 // Fast AABB early-exit when solids don't overlap (for SUBTRACT & INTERSECT)
 if(!a.boundingBox.intersectsBox(b.boundingBox)){
  if(op==='SUBTRACT')return a
  if(op==='INTERSECT')return null
 }
 try{
  const brushA=new Brush(a),brushB=new Brush(b)
  brushA.updateMatrixWorld();brushB.updateMatrixWorld()
  const csgCode=op==='UNION'?ADDITION:op==='INTERSECT'?INTERSECTION:SUBTRACTION
  const res=csgEval.evaluate(brushA,brushB,csgCode)
  const out=res.geometry
  if(!out?.attributes?.position||out.attributes.position.count<3)return op==='SUBTRACT'?a:null
  out.computeVertexNormals()
  out.computeBoundingBox()
  return out
 }catch{
  return a
 }
}

// ============================================================================
// 4. EXACT B-REP TOPOLOGICAL & QUANTITY METADATA COMPUTATION
// ============================================================================
export function computeBRepMetadata(geo,opts={}){
 const empty={
  solidId:opts.id||0,manifold:false,triangleCount:0,vertexCount:0,edgeCount:0,openBoundaryEdges:0,eulerCharacteristic:0,
  volumeNet:0,volumeGross:opts.volumeGross??0,voidVolume:0,surfaceArea:0,lateralArea:0,topArea:0,bottomArea:0,
  centroid:[0,0,0],bbox:{min:[0,0,0],max:[0,0,0]},semanticFaces:[],booleanHistory:opts.booleanHistory||[],
  pickableEdges:opts.pickableEdges||[],curveMeta:opts.curveMeta||null,layerQuantities:opts.layerQuantities||null
 }
 if(!geo?.attributes?.position)return empty
 const pos=geo.attributes.position,idx=geo.index
 const triCount=Math.floor((idx?idx.count:pos.count)/3)
 if(!triCount)return empty

 const v0=new T.Vector3(),v1=new T.Vector3(),v2=new T.Vector3(),e1=new T.Vector3(),e2=new T.Vector3(),cr=new T.Vector3()
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]
 let signedVol6=0,cxSum=0,cySum=0,czSum=0
 let totalArea=0,latArea=0,topArea=0,botArea=0
 const vertMap=new Map(),edgeCountMap=new Map()
 const faceBuckets=new Map() // bucket triangles into semantic faces by quantized normal & role

 const qKey=(x,y,z)=>`${Math.round(x*2000)},${Math.round(y*2000)},${Math.round(z*2000)}`
 const vIdx=v=>{
  const k=qKey(v.x,v.y,v.z)
  let id=vertMap.get(k)
  if(id===undefined){id=vertMap.size;vertMap.set(k,id)}
  return id
 }
 const addEdge=(a,b)=>{
  const k=a<b?`${a}_${b}`:`${b}_${a}`
  edgeCountMap.set(k,(edgeCountMap.get(k)||0)+1)
 }

 for(let t=0;t<triCount;t++){
  const i0=idx?idx.getX(t*3):t*3,i1=idx?idx.getX(t*3+1):t*3+1,i2=idx?idx.getX(t*3+2):t*3+2
  v0.fromBufferAttribute(pos,i0);v1.fromBufferAttribute(pos,i1);v2.fromBufferAttribute(pos,i2)
  for(const v of [v0,v1,v2]){
   if(v.x<min[0])min[0]=v.x;if(v.y<min[1])min[1]=v.y;if(v.z<min[2])min[2]=v.z
   if(v.x>max[0])max[0]=v.x;if(v.y>max[1])max[1]=v.y;if(v.z>max[2])max[2]=v.z
  }
  // Signed tetrahedron volume * 6 = v0 · (v1 × v2)
  cr.crossVectors(v1,v2)
  const dv6=v0.dot(cr)
  signedVol6+=dv6
  cxSum+=dv6*(v0.x+v1.x+v2.x)/4
  cySum+=dv6*(v0.y+v1.y+v2.y)/4
  czSum+=dv6*(v0.z+v1.z+v2.z)/4

  // Exact triangle area & normal
  e1.subVectors(v1,v0);e2.subVectors(v2,v0)
  cr.crossVectors(e1,e2)
  const area=cr.length()*.5
  if(area>1e-9){
   totalArea+=area
   cr.normalize()
   const ay=cr.y
   let role='lateral'
   if(ay>.72){topArea+=area;role='top'}
   else if(ay<-.72){botArea+=area;role='bottom'}
   else{latArea+=area;role=cr.z>=0?'exterior':'interior'}
   const fk=`${role}:${Math.round(cr.x*4)},${Math.round(cr.y*4)},${Math.round(cr.z*4)}`
   let fb=faceBuckets.get(fk)
   if(!fb){fb={role,normal:[+cr.x.toFixed(3),+cr.y.toFixed(3),+cr.z.toFixed(3)],area:0,triCount:0};faceBuckets.set(fk,fb)}
   fb.area+=area;fb.triCount++
  }
  const a=vIdx(v0),b=vIdx(v1),c=vIdx(v2)
  if(a!==b&&b!==c&&c!==a){addEdge(a,b);addEdge(b,c);addEdge(c,a)}
 }

 const volumeNet=Math.abs(signedVol6)/6
 const volumeGross=opts.volumeGross!=null?Math.max(volumeNet,opts.volumeGross):volumeNet
 const voidVolume=Math.max(0,volumeGross-volumeNet)
 const centroid=Math.abs(signedVol6)>1e-9?[+(cxSum/signedVol6).toFixed(4),+(cySum/signedVol6).toFixed(4),+(czSum/signedVol6).toFixed(4)]:[+((min[0]+max[0])/2).toFixed(4),+((min[1]+max[1])/2).toFixed(4),+((min[2]+max[2])/2).toFixed(4)]
 let openBoundaryEdges=0
 for(const cnt of edgeCountMap.values())if(cnt%2!==0)openBoundaryEdges++
 const Vc=vertMap.size,Ec=edgeCountMap.size,Fc=triCount
 const semanticFaces=[...faceBuckets.values()]
  .sort((a,b)=>b.area-a.area)
  .slice(0,16)
  .map((f,i)=>({faceId:`F${i+1}`,role:f.role,normal:f.normal,area:+f.area.toFixed(4),triCount:f.triCount}))

 return {
  solidId:opts.id||0,
  manifold:openBoundaryEdges===0&&triCount>=4,
  triangleCount:Fc,
  vertexCount:Vc,
  edgeCount:Ec,
  openBoundaryEdges,
  eulerCharacteristic:Vc-Ec+Fc,
  volumeNet:+volumeNet.toFixed(6),
  volumeGross:+volumeGross.toFixed(6),
  voidVolume:+voidVolume.toFixed(6),
  surfaceArea:+totalArea.toFixed(4),
  lateralArea:+latArea.toFixed(4),
  topArea:+topArea.toFixed(4),
  bottomArea:+botArea.toFixed(4),
  centroid,
  bbox:{min:min.map(n=>+n.toFixed(4)),max:max.map(n=>+n.toFixed(4))},
  semanticFaces,
  booleanHistory:opts.booleanHistory||[],
  pickableEdges:opts.pickableEdges||[],
  curveMeta:opts.curveMeta||null,
  layerQuantities:opts.layerQuantities||null
 }
}

// ============================================================================
// 5. WORLD-SPACE B-REP SOLID GENERATOR FOR ANY BIM ELEMENT (FOR UNIVERSAL CSG!)
// ============================================================================
function makeExtrudedPolygonGeo(pts2D,y0,h){
 if(!pts2D||pts2D.length<3||h<=1e-4)return null
 const ccw=ensureCCW2D(pts2D)
 const shape=new T.Shape(ccw.map(([x,z])=>new T.Vector2(x,-z)))
 const g=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false})
 g.rotateX(-Math.PI/2)
 g.translate(0,y0,0)
 return normalizeForCSG(g)
}

export function buildCurvedLayerStripGeo(e,zMin,zMax,y0,h,segs=28){
 const {samples}=sampleWallCurve(e,segs)
 const n=samples.length
 if(n<2)return null
 const pos=[],uv=[]
 const tri=(a,b,c)=>{pos.push(...a,...b,...c);uv.push(0,0,1,0,1,1)}
 const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)}
 const botL=[],botR=[],topL=[],topR=[]
 for(const s of samples){
  const [px,pz]=s.pt,[nx,nz]=s.normal
  botL.push([px+nx*zMax,y0,pz+nz*zMax])
  botR.push([px+nx*zMin,y0,pz+nz*zMin])
  topL.push([px+nx*zMax,y0+h,pz+nz*zMax])
  topR.push([px+nx*zMin,y0+h,pz+nz*zMin])
 }
 for(let i=0;i<n-1;i++){
  // +normal (left/exterior) face
  quad(botL[i],botL[i+1],topL[i+1],topL[i])
  // -normal (right/interior) face
  quad(botR[i+1],botR[i],topR[i],topR[i+1])
  // top face
  quad(topL[i],topL[i+1],topR[i+1],topR[i])
  // bottom face
  quad(botR[i],botR[i+1],botL[i+1],botL[i])
 }
 // Start & end caps
 quad(botR[0],botL[0],topL[0],topR[0])
 quad(botL[n-1],botR[n-1],topR[n-1],topL[n-1])
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.computeVertexNormals()
 return normalizeForCSG(geo)
}

// Build a watertight world-space BufferGeometry representing ANY BIM element (for CSG Cut / Join / Switch Join!)
export function buildWorldSolidForElement(d,e){
 if(!e||!e.a)return null
 const y0=height(d,e),h=Math.max(.005,e.h||.1)
 if(e.occt){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(e.occt.positions,3));g.setIndex(e.occt.indices)
  g.computeVertexNormals()
  if(['wall','beam'].includes(e.k))g.rotateY(-angle(e));g.translate((e.a[0]+e.b[0])/2,y0,(e.a[1]+e.b[1])/2)
  return normalizeForCSG(g)
 }
 if(e.k==='wall'&&e.curve&&e.b){
  return buildCurvedLayerStripGeo(e,-e.w/2,e.w/2,y0,h,e.curve.segs||28)
 }
 if((e.k==='sweep'||e.k==='revealWall')&&e.sweepPath3D?.length>=2){
  let prof=getSweepProfile2D(e.sweepProfile||'Rectangular',e.w||.22,e.h||.24,e.customProfile)
  if(e.k==='revealWall'&&e.sweepProfile!=='Ranura en V (Telar)')prof=prof.map(([px,py])=>[-px+.02,py])
  return normalizeForCSG(buildSweptSolid3D(e.sweepPath3D,prof,{endScale:e.sweepEndScale??1,closed:!!e.sweepClosed}))
 }
 if(e.k==='compound'&&e.solids?.length){
  let acc=null
  for(const part of [...e.solids].sort((a,b)=>Number(a.form==='Vacío')-Number(b.form==='Vacío'))){
   const g=buildCompoundPartGeo(part)
   if(!g)continue
   g.rotateY(-(e.rot||0))
   g.translate(e.a[0],y0,e.a[1])
   if(part.form==='Vacío'){if(acc)acc=csgBoolean(acc,g,'SUBTRACT')}
   else acc=acc?csgBoolean(acc,g,'UNION'):g
  }
  return acc
 }
 if(e.poly?.length>=3){
  return makeExtrudedPolygonGeo(e.poly,y0,h)
 }
 if(e.b&&['floor','roof','ceiling','site','pool','mass','slab','shaft','byface','dormer','footing','scope'].includes(e.k)){
  const dx=Math.max(.02,Math.abs(e.b[0]-e.a[0])),dz=Math.max(.02,Math.abs(e.b[1]-e.a[1]))
  const g=new T.BoxGeometry(dx,h,dz)
  g.translate((e.a[0]+e.b[0])/2,y0+h/2,(e.a[1]+e.b[1])/2)
  return normalizeForCSG(g)
 }
 if(e.b){
  const L=Math.max(.02,len(e)),w=Math.max(.02,e.w||.2),ang=angle(e)
  const g=new T.BoxGeometry(L,h,w)
  g.rotateY(-ang)
  g.translate((e.a[0]+e.b[0])/2,y0+h/2,(e.a[1]+e.b[1])/2)
  return normalizeForCSG(g)
 }
 // Point element (column, void cylinder, etc.)
 const w=Math.max(.04,e.w||.3)
 const g=e.round?new T.CylinderGeometry(w/2,w/2,h,20):new T.BoxGeometry(w,h,e.depth||w)
 g.rotateY(-(e.rot||0))
 g.translate(e.a[0],y0+h/2,e.a[1])
 return normalizeForCSG(g)
}

// ============================================================================
// 6. REAL 3D CSG COMPOUND FAMILY BUILDER (TRUE VOID SUBTRACTION + METADATA!)
// ============================================================================
export function buildCompoundPartGeo(part){
 if(part.form==='Vacío')part={...part,form:part.voidForm||'Rectángulo',ellipse:part.voidForm==='Elipse'}
 const {x=0,y=0,z=0,w=.6,h=.6,d:depth=.6,form='Extrusión'}=part
 let g=null
 if(form==='Fundido'){
  g=new T.CylinderGeometry(.32,.5,1,4)
  g.rotateY(Math.PI/4);g.scale(Math.SQRT2*w,h,Math.SQRT2*depth)
  g.translate(x,y+h/2,z)
 }else if(form==='Revolución'){
  const r=Math.max(.02,w/2)
  const pts=[new T.Vector2(0,0),new T.Vector2(r*.88,0),new T.Vector2(r,h*.12),new T.Vector2(r*.52,h*.38),new T.Vector2(r*.45,h*.62),new T.Vector2(r*.92,h*.88),new T.Vector2(r*.82,h),new T.Vector2(0,h)]
  g=new T.LatheGeometry(pts,24)
  g.translate(x,y,z)
 }else if(form==='Barrido'||form==='Fundido de barrido'){
  const curve=new T.CatmullRomCurve3([new T.Vector3(x-w/2,y,z),new T.Vector3(x-w/2,y+h*.78,z),new T.Vector3(x,y+h,z),new T.Vector3(x+w/2,y+h*.78,z),new T.Vector3(x+w/2,y,z)])
  const pts=curve.getPoints(20)
  const prof=getSweepProfile2D(part.profile||'Rectangular',Math.max(.04,Math.min(w,depth)*.26),Math.max(.04,Math.min(w,depth)*.26))
  g=buildSweptSolid3D(pts,prof,{endScale:form==='Fundido de barrido'?(part.endScale??.45):1})
 }else if(part.ellipse){
  g=new T.CylinderGeometry(w/2,w/2,h,24)
  if(Math.abs(depth-w)>1e-3)g.scale(1,1,depth/w)
  g.translate(x,y+h/2,z)
 }else{
  g=new T.BoxGeometry(w,h,depth)
  g.translate(x,y+h/2,z)
 }
 return normalizeForCSG(g)
}

export function buildBRepCompound3D(d,e,c,S,makeMatFn){
 const solids=(e.solids||[]).filter(p=>p.form!=='Vacío')
 const voids=(e.solids||[]).filter(p=>p.form==='Vacío')
 if(!solids.length)return new T.Group()
 if(!voids.length&&!solids.some(p=>p.form==='Fundido de barrido'))return null
 const grp=new T.Group()
 const voidGeos=voids.map(v=>({part:v,geo:buildCompoundPartGeo(v)})).filter(v=>v.geo)
 const boolHist=[]
 let totalGross=0,totalNet=0,mergedSample=null

 for(const [idx,sp] of solids.entries()){
  let geo=buildCompoundPartGeo(sp)
  if(!geo)continue
  const gMeta=computeBRepMetadata(geo,{id:e.id})
  totalGross+=gMeta.volumeNet
  let curVol=gMeta.volumeNet
  for(const [vIdx,vg] of voidGeos.entries()){
   const next=csgBoolean(geo,vg.geo,'SUBTRACT')
   if(next){
    const nVol=computeBRepMetadata(next,{id:e.id}).volumeNet
    const delta=nVol-curVol
    if(Math.abs(delta)>1e-6)boolHist.push({op:'SUBTRACT',toolId:`Vacío#${vIdx+1}`,reason:'void',volumeDelta:+delta.toFixed(6)})
    geo=next;curVol=nVol
   }
  }
  totalNet+=curVol
  if(!mergedSample)mergedSample=geo
  const pCol=d.colors[sp.mat]||c
  const mat=makeMatFn(pCol,sp.mat||e.mat,1)
  const m=new T.Mesh(geo,mat)
  m.userData.baseColor=pCol;m.castShadow=true;m.receiveShadow=true
  m.visible=S.style!=='Estructura alámbrica'
  grp.add(m)
  if(S.style!=='Sombreado'){
   const ls=new T.LineSegments(new T.EdgesGeometry(geo,24),new T.LineBasicMaterial({color:S.darkCanvas?0xdddddd:0x22262a,transparent:true,opacity:.68}))
   ls.userData.baseColor=S.darkCanvas?0xdddddd:0x22262a
   grp.add(ls)
  }
 }
 // In Family Editor preview only, also render subtle orange wireframe showing where Void forms sit
 if(S.preview){
  for(const vg of voidGeos){
   const ls=new T.LineSegments(new T.EdgesGeometry(vg.geo,20),new T.LineBasicMaterial({color:0xf76707,transparent:true,opacity:.8}))
   ls.userData.baseColor=0xf76707
   grp.add(ls)
  }
 }
 const meta=computeBRepMetadata(mergedSample,{id:e.id,volumeGross:totalGross,booleanHistory:boolHist})
 meta.volumeNet=+totalNet.toFixed(6)
 meta.voidVolume=+Math.max(0,totalGross-totalNet).toFixed(6)
 brepRegistry.set(e.id,meta)
 return grp
}

// ============================================================================
// 7. COLLECT ACTIVE BOOLEAN CUTTERS FOR ANY ELEMENT (cutGeo, joins, reveals!)
// ============================================================================
export function collectBooleanCutters(d,e,S){
 const cutters=[]
 const seen=new Set()
 // 1. Explicit e.cutBy cuts
 for(const cid of e.cutBy||[]){
  if(seen.has(cid))continue
  const cEl=get(d,cid)
  if(cEl&&inPhase(d,S,cEl)){seen.add(cid);cutters.push({el:cEl,reason:'cutGeo'})}
 }
 // 2. Explicit d.joins (where a cuts b when kind==='cut' OR join order has a cutting b!)
 for(const j of d.joins||[]){
  if(j.b===e.id&&!seen.has(j.a)){
   const cEl=get(d,j.a)
   if(cEl&&inPhase(d,S,cEl)){
    seen.add(j.a)
    cutters.push({el:cEl,reason:j.kind==='cut'?'cutGeo':'join'})
   }
  }
 }
 // 3. Hosted Wall Reveals (revealWall) along this wall!
 if(e.k==='wall'){
  for(const rv of d.items){
   if(rv.k==='revealWall'&&rv.wallHostId===e.id&&inPhase(d,S,rv)&&!seen.has(rv.id)){
    seen.add(rv.id)
    cutters.push({el:rv,reason:'reveal'})
   }
  }
 }
 return cutters
}

// ============================================================================
// 8. TRUE CURVED WALL (ARC / NURBS) WITH REAL 3D CSG CURVED OPENINGS & METADATA!
// ============================================================================
export function buildBRepCurvedWall3D(d,e,c,S,makeMatFn){
 if(e.k!=='wall'||!e.curve||!e.b)return null
 const y0=height(d,e),h=e.h,w=e.w
 const segs=Math.max(12,Math.min(64,e.curve.segs||28))
 const {samples,totalLength}=sampleWallCurve(e,segs)
 const grp=new T.Group()
 const boolHist=[]

 // Collect hosted doors/windows/openings along the curved wall!
 const openings=d.items.filter(o=>o.host===e.id&&inPhase(d,S,o))
 const openingTools=[]
 for(const o of openings){
  const sAt=evalWallCurveByDist(e,o.t)
  const tangAng=Math.atan2(sAt.tangent[1],sAt.tangent[0])
  // Oversized thickness ensures clean watertight CSG penetration through curved wall curvature!
  const cutDepth=w+Math.max(.4,Math.abs(e.curve.bulge||.25)*o.w*1.6)
  const boxG=new T.BoxGeometry(o.w,o.h,cutDepth)
  boxG.rotateY(-tangAng)
  boxG.translate(sAt.pt[0],y0+o.off+o.h/2,sAt.pt[1])
  openingTools.push({el:o,geo:normalizeForCSG(boxG),sAt,tangAng})
 }
 // Also collect any boolean cutters (cutGeo, joins, reveals)
 const extraCutters=collectBooleanCutters(d,e,S).map(item=>({
  el:item.el,reason:item.reason,geo:buildWorldSolidForElement(d,item.el)
 })).filter(x=>x.geo)

 // Build multi-layer curved wall strips & apply exact 3D CSG subtraction per layer!
 const layerList=e.layers?.length&&S.detail!=='Bajo'?e.layers:[{fn:'Estructura',prio:1,mat:e.mat,t:w}]
 let zCursor=-w/2
 let totalGross=0,totalNet=0,primaryGeo=null
 const layerQuantities=[]

 const toolHistMap=new Map()
 const recordCut=(toolId,reason,delta)=>{
  const k=`${reason}:${toolId}`
  const prev=toolHistMap.get(k)||{op:'SUBTRACT',toolId,reason,volumeDelta:0}
  prev.volumeDelta=+(prev.volumeDelta+delta).toFixed(6)
  toolHistMap.set(k,prev)
 }

 for(const [lIdx,layer] of layerList.entries()){
  if(!(layer.t>0))continue
  const z0=zCursor,z1=zCursor+layer.t
  zCursor+=layer.t
  let geo=buildCurvedLayerStripGeo(e,z0,z1,y0,h,segs)
  if(!geo)continue
  const grossL=computeBRepMetadata(geo,{id:e.id}).volumeNet
  totalGross+=grossL
  let curV=grossL
  for(const ot of openingTools){
   const next=csgBoolean(geo,ot.geo,'SUBTRACT')
   if(next){
    const nv=computeBRepMetadata(next,{id:e.id}).volumeNet
    if(Math.abs(nv-curV)>1e-6)recordCut(ot.el.id,'opening',nv-curV)
    geo=next;curV=nv
   }
  }
  for(const ct of extraCutters){
   const next=csgBoolean(geo,ct.geo,'SUBTRACT')
   if(next){
    const nv=computeBRepMetadata(next,{id:e.id}).volumeNet
    if(Math.abs(nv-curV)>1e-6)recordCut(ct.el.id,ct.reason,nv-curV)
    geo=next;curV=nv
   }
  }
  totalNet+=curV
  if(!primaryGeo)primaryGeo=geo
  layerQuantities.push({
   index:lIdx+1,fn:layer.fn,prio:layer.prio??(layer.fn==='Estructura'?1:layer.fn==='Soporte'?2:layer.fn?.includes('térmica')?3:layer.fn==='Acabado 1'?4:5),
   core:!!layer.core||layer.fn==='Estructura',mat:layer.mat,thickness_mm:+(layer.t*1000).toFixed(1),
   netVolume:+curV.toFixed(5),grossVolume:+grossL.toFixed(5),netArea:+(curV/Math.max(1e-4,layer.t)).toFixed(4)
  })
  const colHex=d.colors[layer.mat]||c
  const mat=makeMatFn(colHex,layer.mat,1)
  const mesh=new T.Mesh(geo,mat)
  mesh.userData.baseColor=colHex;mesh.castShadow=true;mesh.receiveShadow=true
  mesh.visible=S.style!=='Estructura alámbrica'
  grp.add(mesh)
  if(S.style!=='Sombreado'){
   const ls=new T.LineSegments(new T.EdgesGeometry(geo,22),new T.LineBasicMaterial({color:S.darkCanvas?0xdddddd:0x22262a,transparent:true,opacity:.65}))
   ls.userData.baseColor=S.darkCanvas?0xdddddd:0x22262a
   grp.add(ls)
  }
 }

 // Add crisp frames & glazing inside curved wall doors/windows aligned to exact curve tangent!
 for(const {el:o,sAt,tangAng} of openingTools){
  if(o.k==='opening')continue
  const fCol=d.colors[o.mat]||'#b48150'
  const frameGrp=new T.Group()
  frameGrp.position.set(sAt.pt[0],y0+o.off,sAt.pt[1])
  frameGrp.rotation.y=-tangAng
  const fw=.06,fd=w*.72
  const addPart=(px,py,pz,dx,dy,dz,hex,op=1)=>{
   const m=new T.Mesh(new T.BoxGeometry(dx,dy,dz),makeMatFn(hex,o.mat,op))
   m.position.set(px,py,pz);m.userData.baseColor=hex;m.castShadow=op===1;m.receiveShadow=true
   m.visible=S.style!=='Estructura alámbrica'
   frameGrp.add(m)
  }
  addPart(-o.w/2+fw/2,o.h/2,0,fw,o.h,fd,'#424852')
  addPart(o.w/2-fw/2,o.h/2,0,fw,o.h,fd,'#424852')
  addPart(0,o.h-fw/2,0,o.w,fw,fd,'#424852')
  if(o.k==='window'){
   addPart(0,fw/2,0,o.w,fw,fd+.04,'#424852')
   addPart(0,o.h/2,0,o.w-fw*2,o.h-fw*2,.03,'#77b3ce',.52)
  }else{
   addPart(0,o.h/2,0,o.w-fw*2,o.h-fw,.055,fCol,1)
  }
  grp.add(frameGrp)
 }

 // Pickable 3D topological edge chains for 3D Edge Sweeps / Reveals!
 const pickableEdges=[
  {edgeId:'topOuter',label:'Arista superior exterior (curva)',pts:samples.map(s=>[+(s.pt[0]+s.normal[0]*w/2).toFixed(3),+(y0+h).toFixed(3),+(s.pt[1]+s.normal[1]*w/2).toFixed(3)])},
  {edgeId:'topInner',label:'Arista superior interior (curva)',pts:samples.map(s=>[+(s.pt[0]-s.normal[0]*w/2).toFixed(3),+(y0+h).toFixed(3),+(s.pt[1]-s.normal[1]*w/2).toFixed(3)])},
  {edgeId:'bottomOuter',label:'Arista base exterior (curva)',pts:samples.map(s=>[+(s.pt[0]+s.normal[0]*w/2).toFixed(3),+(y0).toFixed(3),+(s.pt[1]+s.normal[1]*w/2).toFixed(3)])}
 ]

 const meta=computeBRepMetadata(primaryGeo,{
  id:e.id,volumeGross:totalGross,booleanHistory:[...toolHistMap.values()],pickableEdges,layerQuantities,
  curveMeta:{type:e.curve.type||'arc',bulge:e.curve.bulge||0,arcLength:+totalLength.toFixed(4),ctrlPoints:e.curve.ctrlPts?.length||2,degree:e.curve.degree||2}
 })
 meta.volumeNet=+totalNet.toFixed(6)
 meta.voidVolume=+Math.max(0,totalGross-totalNet).toFixed(6)
 brepRegistry.set(e.id,meta)
 return grp
}

// ============================================================================
// 9. UNIVERSAL B-REP CSG CUT / JOIN / SWEEP BUILDER FOR ANY ELEMENT
// ============================================================================
export function buildBRepSweptElement3D(d,e,c,S,makeMatFn){
 if(!['sweep','revealWall'].includes(e.k)||!e.sweepPath3D?.length)return null
 let prof=getSweepProfile2D(e.sweepProfile||'Cornisa clásica',e.w||.22,e.h||.26,e.customProfile)
 if(e.k==='revealWall'&&e.sweepProfile!=='Ranura en V (Telar)')prof=prof.map(([px,py])=>[-px+.02,py])
 const geo=buildSweptSolid3D(e.sweepPath3D,prof,{endScale:e.sweepEndScale??1,closed:!!e.sweepClosed})
 if(!geo)return null
 const grp=new T.Group()
 const isVoidReveal=e.k==='revealWall'&&!!e.wallHostId
 const colHex=isVoidReveal?'#3a3f45':(d.colors[e.mat]||c)
 // If this reveal is actively carving a host wall via CSG, render subtle edge indicator only (or solid if standalone)
 const op=isVoidReveal?.18:1
 const m=new T.Mesh(geo,makeMatFn(colHex,e.mat,op))
 m.userData.baseColor=colHex;m.castShadow=!isVoidReveal;m.receiveShadow=true
 m.visible=S.style!=='Estructura alámbrica'&&(!isVoidReveal||S.ids?.includes(e.id))
 grp.add(m)
 if(S.style!=='Sombreado'){
  const ls=new T.LineSegments(new T.EdgesGeometry(geo,24),new T.LineBasicMaterial({color:isVoidReveal?0xf76707:(S.darkCanvas?0xdddddd:0x22262a),transparent:true,opacity:isVoidReveal?.45:.65}))
  ls.userData.baseColor=isVoidReveal?0xf76707:(S.darkCanvas?0xdddddd:0x22262a)
  grp.add(ls)
 }
 const meta=computeBRepMetadata(geo,{
  id:e.id,
  curveMeta:{type:'sweep3D',profile:e.sweepProfile||'Cornisa clásica',pathPoints:e.sweepPath3D.length,endScale:e.sweepEndScale??1}
 })
 brepRegistry.set(e.id,meta)
 return grp
}

// Apply TRUE 3D BVH-CSG subtraction for ANY non-curved element participating in cutGeo / join / switchJoin / reveal!
export function buildBRepBooleanElement3D(d,e,c,S,makeMatFn){
 const cutters=collectBooleanCutters(d,e,S)
 if(!cutters.length)return null
 // Skip wall openings handled elsewhere only if no non-wall-opening CSG cutters exist
 const baseSolid=buildWorldSolidForElement(d,e)
 if(!baseSolid)return null

 // If wall has hosted doors/windows, also subtract them so openings stay intact on CSG-cut walls!
 const y0=height(d,e)
 let geo=baseSolid
 const grossV=computeBRepMetadata(geo,{id:e.id}).volumeNet
 let curV=grossV
 const boolHist=[]

 if(e.k==='wall'&&e.b){
  const ang=angle(e)
  for(const o of d.items.filter(x=>x.host===e.id&&inPhase(d,S,x))){
   const pt=along(e,o.t)
   const og=new T.BoxGeometry(o.w,o.h,e.w+.2)
   og.rotateY(-ang);og.translate(pt[0],y0+o.off+o.h/2,pt[1])
   const next=csgBoolean(geo,og,'SUBTRACT')
   if(next){
    const nv=computeBRepMetadata(next,{id:e.id}).volumeNet
    boolHist.push({op:'SUBTRACT',toolId:o.id,reason:'opening',volumeDelta:+(nv-curV).toFixed(6)})
    geo=next;curV=nv
   }
  }
 }
 // Subtract shafts from floors/roofs
 if(['floor','roof','ceiling'].includes(e.k)){
  for(const sh of d.items.filter(x=>['shaft','byface','dormer'].includes(x.k)&&inPhase(d,S,x))){
   const sg=buildWorldSolidForElement(d,sh)
   if(sg){
    const next=csgBoolean(geo,sg,'SUBTRACT')
    if(next){
     const nv=computeBRepMetadata(next,{id:e.id}).volumeNet
     if(Math.abs(nv-curV)>1e-6)boolHist.push({op:'SUBTRACT',toolId:sh.id,reason:'shaft',volumeDelta:+(nv-curV).toFixed(6)})
     geo=next;curV=nv
    }
   }
  }
 }
 // Apply all real 3D CSG cutters (cutGeo, join order, wall reveals!)
 let anyCut=false
 for(const {el,reason} of cutters){
  const cg=buildWorldSolidForElement(d,el)
  if(!cg)continue
  const next=csgBoolean(geo,cg,'SUBTRACT')
  if(next){
   const nv=computeBRepMetadata(next,{id:e.id}).volumeNet
   const delta=nv-curV
   if(Math.abs(delta)>1e-6){
    anyCut=true
    boolHist.push({op:'SUBTRACT',toolId:el.id,reason,volumeDelta:+delta.toFixed(6)})
   }
   geo=next;curV=nv
  }
 }
 if(!anyCut&&!boolHist.length)return null

 const grp=new T.Group()
 const colHex=d.colors[e.mat]||c
 const m=new T.Mesh(geo,makeMatFn(colHex,e.mat,1))
 m.userData.baseColor=colHex;m.castShadow=true;m.receiveShadow=true
 m.visible=S.style!=='Estructura alámbrica'
 grp.add(m)
 if(S.style!=='Sombreado'){
  const ls=new T.LineSegments(new T.EdgesGeometry(geo,24),new T.LineBasicMaterial({color:S.darkCanvas?0xdddddd:0x22262a,transparent:true,opacity:.68}))
  ls.userData.baseColor=S.darkCanvas?0xdddddd:0x22262a
  grp.add(ls)
 }
 const meta=computeBRepMetadata(geo,{id:e.id,volumeGross:grossV,booleanHistory:boolHist})
 brepRegistry.set(e.id,meta)
 return grp
}

// ============================================================================
// 10. EXTRACT PICKABLE 3D EDGES FROM ANY ELEMENT (FOR PICK-3D-EDGE SWEEP!)
// ============================================================================
export function extractPickableEdges3D(d,e){
 if(!e||!e.a)return []
 const cached=brepRegistry.get(e.id)?.pickableEdges
 if(cached?.length)return cached
 const y0=height(d,e),h=e.h||.3
 if(e.k==='wall'&&e.curve&&e.b){
  const {samples}=sampleWallCurve(e,28),hw=e.w/2
  return [
   {edgeId:'topOuter',label:'Coronación exterior curva',pts:samples.map(s=>[s.pt[0]+s.normal[0]*hw,y0+h,s.pt[1]+s.normal[1]*hw])},
   {edgeId:'bottomOuter',label:'Zócalo exterior curvo',pts:samples.map(s=>[s.pt[0]+s.normal[0]*hw,y0,s.pt[1]+s.normal[1]*hw])},
   {edgeId:'midOuter',label:'Imposta media exterior curva',pts:samples.map(s=>[s.pt[0]+s.normal[0]*hw,y0+h*.5,s.pt[1]+s.normal[1]*hw])}
  ]
 }
 if(e.b&&['wall','beam','glass','basewall'].includes(e.k)){
  const L=len(e),ux=(e.b[0]-e.a[0])/L,uz=(e.b[1]-e.a[1])/L,nx=-uz,nz=ux,hw=(e.w||.2)/2
  return [
   {edgeId:'topOuter',label:'Coronación exterior (superior)',pts:[[e.a[0]+nx*hw,y0+h,e.a[1]+nz*hw],[e.b[0]+nx*hw,y0+h,e.b[1]+nz*hw]]},
   {edgeId:'topInner',label:'Coronación interior (superior)',pts:[[e.a[0]-nx*hw,y0+h,e.a[1]-nz*hw],[e.b[0]-nx*hw,y0+h,e.b[1]-nz*hw]]},
   {edgeId:'midOuter',label:'Imposta media exterior',pts:[[e.a[0]+nx*hw,y0+h*.5,e.a[1]+nz*hw],[e.b[0]+nx*hw,y0+h*.5,e.b[1]+nz*hw]]},
   {edgeId:'bottomOuter',label:'Zócalo base exterior',pts:[[e.a[0]+nx*hw,y0,e.a[1]+nz*hw],[e.b[0]+nx*hw,y0,e.b[1]+nz*hw]]}
  ]
 }
 if(e.poly?.length>=3){
  const loop=e.poly.map(([x,z])=>[x,y0+h,z]);loop.push(loop[0].slice())
  return [{edgeId:'perimTop',label:'Perímetro superior completo (cerrado)',pts:loop,closed:true}]
 }
 if(e.b&&['floor','roof','ceiling','slab'].includes(e.k)){
  const x0=Math.min(e.a[0],e.b[0]),x1=Math.max(e.a[0],e.b[0]),z0=Math.min(e.a[1],e.b[1]),z1=Math.max(e.a[1],e.b[1])
  return [
   {edgeId:'perimTop',label:'Perímetro superior completo (cerrado)',pts:[[x0,y0+h,z0],[x1,y0+h,z0],[x1,y0+h,z1],[x0,y0+h,z1],[x0,y0+h,z0]],closed:true},
   {edgeId:'edgeNorth',label:'Borde Norte superior',pts:[[x0,y0+h,z0],[x1,y0+h,z0]]},
   {edgeId:'edgeSouth',label:'Borde Sur superior',pts:[[x0,y0+h,z1],[x1,y0+h,z1]]}
  ]
 }
 return []
}

// On-demand exact B-Rep metadata getter (uses live registry OR computes synchronously!)
export function getElementBRepMeta(d,e){
 if(!e)return null
 if(e.occt){
  const g=buildWorldSolidForElement(d,e)
  const m=computeBRepMetadata(g,{id:e.id,volumeGross:e.occt.gross})
  Object.assign(m,{volumeNet:e.occt.volume,volumeGross:e.occt.gross,voidVolume:Math.max(0,e.occt.gross-e.occt.volume),kernel:'Open CASCADE'})
  g.dispose();brepRegistry.set(e.id,m);return m
 }
 if(brepRegistry.has(e.id))return brepRegistry.get(e.id)
 if(!e.a||['grid','dim','text','room','detail','ref','region','revision','insulation','callout'].includes(e.k))return null
 const geo=buildWorldSolidForElement(d,e)
 if(!geo)return null
 const meta=computeBRepMetadata(geo,{id:e.id,pickableEdges:extractPickableEdges3D(d,e)})
 brepRegistry.set(e.id,meta)
 return meta
}
