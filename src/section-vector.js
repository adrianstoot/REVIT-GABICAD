// Phase IV: True Pure Vector B-Rep Section Cut Engine (3D Mesh-to-Plane Triangle Slicer,
// Closed Cut Polygon Chaining, Architectural Material Poché / Hatching, Compound Layer Priority 1–5
// Vertical Wall–Floor Cleanup, Depth-Sorted Projection Lines, Level Datums & Vector SVG / DXF Export).
import {hlrScene} from './vector-hlr.js'
import * as T from 'three'
import {bounds,get,height,len,annotation} from './model.js'
import {esc,num} from './plan.js'
import {svgHatchDefs,hatchUrlForMat} from './sketch-roof-stair.js'
import {resolvedLayers,resolveVerticalCompoundCleanups} from './layer-joins.js'
import {sectionCameraAndPlanes} from './sections.js'

// Compute exact section plane basis: origin O, horizontal axis U (right in section), vertical axis Y=(0,1,0), look normal N (into model)
export function sectionPlaneBasis(d,S,world){
 const side=d.views?.[S.view]?.base||S.view
 if(['three','mep'].includes(side)){
  const box=new T.Box3().setFromObject(world),center=box.getCenter(new T.Vector3())
  const dist=box.getSize(new T.Vector3()).length()+2
  const az=S.cam?.yaw??Math.PI/4,el=S.cam?.tilt??Math.asin(1/Math.sqrt(3))
  const N=new T.Vector3(-Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el))
  const U=new T.Vector3(Math.cos(az),0,-Math.sin(az)),V=U.clone().cross(N)
  return {N:N.toArray(),U:U.toArray(),V:V.toArray(),origin:center.addScaledVector(N,-dist).toArray(),farClip:dist*2,elevation:true,iso:true}
 }
 if(['north','south','east','west'].includes(side)){
  const N={north:[0,0,1],south:[0,0,-1],east:[-1,0,0],west:[1,0,0]}[side]
  const box=world?new T.Box3().setFromObject(world):null
  const {a,b}=!box||box.isEmpty()?bounds(d):{a:box.min.toArray(),b:box.max.toArray()}
  const i=N[0]?0:2,origin=[0,0,0]
  origin[i]=N[i]>0?a[i]-1:b[i]+1
  return {N,U:[-N[2],0,N[0]],origin,farClip:b[i]-a[i]+2,elevation:true,
   plane:new T.Plane(new T.Vector3(...N),-N[i]*origin[i])}
 }
 const v=d.views?.[S.view]
 if(v?.cutA&&v?.cutB){
  const [x1,z1]=v.cutA,[x2,z2]=v.cutB
  const dx=x2-x1,dz=z2-z1,L=Math.hypot(dx,dz)||1
  const sign=v.flip?-1:1
  const nx=-dz/L*sign,nz=dx/L*sign // look direction into model
  // Right axis U in section view: cross(Y, -N) = (nz, 0, -nx)
  const ux=nz,uz=-nx
  return {
   origin:[x1,0,z1],
   U:[ux,0,uz],
   N:[nx,0,nz],
   farClip:Math.max(1,Number(v.farClip)||14),
   plane:new T.Plane(new T.Vector3(nx,0,nz),-(nx*x1+nz*z1))
  }
 }
 // Default Sección 1 cutting along Z = S.cut looking toward -Z
 const cz=Number(S.cut)||0
 return {
  origin:[0,0,cz],
  U:[1,0,0],
  N:[0,0,-1],
  farClip:40,
  plane:new T.Plane(new T.Vector3(0,0,-1),cz)
 }
}

// Project 3D world point P into section coordinates [u, y, depthIntoView]
function projectToSection(P,basis){
 const dx=P.x-basis.origin[0],dz=P.z-basis.origin[2]
 const dy=P.y-basis.origin[1]
 return [
  dx*basis.U[0]+dz*basis.U[2],
  basis.V?dx*basis.V[0]+dy*basis.V[1]+dz*basis.V[2]:P.y,
  dx*basis.N[0]+dy*basis.N[1]+dz*basis.N[2]
 ]
}

// Intersect a single Three.js Mesh with the section plane -> array of 2D cut segments [[u0,y0],[u1,y1]]
function sliceMeshTriangles(mesh,basis){
 const geo=mesh.geometry
 if(!geo?.attributes?.position)return []
 const pos=geo.attributes.position,idx=geo.index
 const triCount=Math.floor((idx?idx.count:pos.count)/3)
 if(!triCount)return []
 const M=mesh.matrixWorld
 const v0=new T.Vector3(),v1=new T.Vector3(),v2=new T.Vector3()
 const pl=basis.plane
 const segs=[]
 const EPS=1e-6

 for(let t=0;t<triCount;t++){
  const i0=idx?idx.getX(t*3):t*3,i1=idx?idx.getX(t*3+1):t*3+1,i2=idx?idx.getX(t*3+2):t*3+2
  v0.fromBufferAttribute(pos,i0).applyMatrix4(M)
  v1.fromBufferAttribute(pos,i1).applyMatrix4(M)
  v2.fromBufferAttribute(pos,i2).applyMatrix4(M)
  const d0=pl.distanceToPoint(v0),d1=pl.distanceToPoint(v1),d2=pl.distanceToPoint(v2)
  // Check if triangle crosses plane (straddles 0)
  const pts=[]
  const checkEdge=(va,vb,da,db)=>{
   if((da>EPS&&db<-EPS)||(da<-EPS&&db>EPS)){
    const f=da/(da-db)
    const p=new T.Vector3().lerpVectors(va,vb,f)
    const [u,y]=projectToSection(p,basis)
    pts.push([u,y])
   }else if(Math.abs(da)<=EPS){
    const [u,y]=projectToSection(va,basis)
    pts.push([u,y])
   }
  }
  checkEdge(v0,v1,d0,d1)
  checkEdge(v1,v2,d1,d2)
  checkEdge(v2,v0,d2,d0)
  // Deduplicate nearly-coincident intersection hits
  const uniq=[]
  for(const p of pts){
   if(!uniq.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<1e-4))uniq.push(p)
  }
  if(uniq.length===2&&Math.hypot(uniq[0][0]-uniq[1][0],uniq[0][1]-uniq[1][1])>1e-4){
   segs.push([uniq[0],uniq[1]])
  }
 }
 return segs
}

// Chain unordered 2D intersection segments into clean closed cut polygons!
export function chainSegmentsToPolygons(segs){
 if(!segs.length)return []
 const used=new Uint8Array(segs.length)
 const polys=[]
 const tol=3e-3
 const same=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<=tol

 for(let i=0;i<segs.length;i++){
  if(used[i])continue
  used[i]=1
  const chain=[segs[i][0],segs[i][1]]
  let grew=true
  while(grew){
   grew=false
   const tail=chain[chain.length-1],head=chain[0]
   if(chain.length>=3&&same(head,tail))break
   for(let j=0;j<segs.length;j++){
    if(used[j])continue
    const [a,b]=segs[j]
    if(same(tail,a)){chain.push(b);used[j]=1;grew=true;break}
    if(same(tail,b)){chain.push(a);used[j]=1;grew=true;break}
    if(same(head,b)){chain.unshift(a);used[j]=1;grew=true;break}
    if(same(head,a)){chain.unshift(b);used[j]=1;grew=true;break}
   }
  }
  if(chain.length>=3&&same(chain[0],chain[chain.length-1])){
   // Remove duplicate closing point if present
   if(same(chain[0],chain[chain.length-1]))chain.pop()
   if(chain.length>=3)polys.push(chain)
  }
 }
 return polys
}

function polyArea2D(pts){
 let a=0
 for(let i=0;i<pts.length;i++){
  const p=pts[i],q=pts[(i+1)%pts.length]
  a+=p[0]*q[1]-q[0]*p[1]
 }
 return Math.abs(a)*.5
}

function polyPerim2D(pts){
 let s=0
 for(let i=0;i<pts.length;i++){
  const p=pts[i],q=pts[(i+1)%pts.length]
  s+=Math.hypot(q[0]-p[0],q[1]-p[1])
 }
 return s
}

// Build complete structured Vector Section Slice from the live 3D B-Rep scene!
function capRings(hlr,polys){
 const inside=(p,ring)=>{
  let state=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
   const [x,y]=ring[i],[x2,y2]=ring[j]
   if((y>p[1])!==(y2>p[1])&&p[0]<(x2-x)*(p[1]-y)/(y2-y)+x)state=!state
  }
  return state
 }
 const rings=polys.map(p=>({p,area:polyArea2D(p),holes:[],vertices:p.map(([x,y])=>new T.Vector2(x,y))})).sort((a,b)=>a.area-b.area)
 let area=0
 for(let i=rings.length-1;i>=0;i--){
  const r=rings[i],parent=rings.find(s=>s.area>r.area+1e-8&&inside(r.p[0],s.p))
  r.hole=parent&&!parent.hole
  if(r.hole)parent.holes.push(r.vertices)
  area+=r.hole?-r.area:r.area
 }
 for(const r of rings)if(!r.hole){
  const idx=T.ShapeUtils.triangulateShape(r.vertices,r.holes)
  const list=r.vertices.concat(...r.holes).map(v=>[v.x,v.y,0])
  for(const tri of idx)hlr.cap(tri.map(i=>list[i]))
 }
 return area
}
export function computeVectorSectionSlice(d,S,world){
 world.updateMatrixWorld(true)
 const basis=sectionPlaneBasis(d,S,world)
 const hlr=hlrScene(basis.farClip)
 const itemsById=new Map(d.items.map(e=>[e.id,e]))

 const cutSolids=[] // {id, k, mat, type, polys, area, perim, bbox}
 const bgProjections=[] // {id, k, mat, u0, u1, y0, y1, depth}
 const wallCompoundRects=[],slabCompoundRects=[]

 for(const group of world.children){
  const eid=group.userData?.id
  const e=itemsById.get(eid)
  if(!e||annotation(e.k)||e.k==='shaft')continue

  const allSegs=[]
  const v=new T.Vector3()
  group.traverse(obj=>{
   if(!obj.isMesh||obj.userData?.bars||!obj.visible)return
   const segs=basis.elevation?[]:sliceMeshTriangles(obj,basis)
   for(const sg of segs)allSegs.push(sg)
   const pos=obj.geometry?.attributes?.position
   if(!pos)return
   const pts=new Array(pos.count)
   for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i).applyMatrix4(obj.matrixWorld)
    pts[i]=projectToSection(v,basis)
   }
   hlr.mesh({id:e.id,k:e.k,mat:e.mat},pts,obj.geometry.index?.array,e.k!=='glass'&&obj.material?.opacity!==0)
  })

  if(allSegs.length){
   const polys=chainSegmentsToPolygons(allSegs)
   if(polys.length){
    const area=capRings(hlr,polys)
    const perim=polys.reduce((s,p)=>s+polyPerim2D(p),0)
    // Bounding box of cut polygon
    let cu0=Infinity,cu1=-Infinity,cy0=Infinity,cy1=-Infinity
    for(const pl of polys)for(const [u,y] of pl){
     if(u<cu0)cu0=u;if(u>cu1)cu1=u;if(y<cy0)cy0=y;if(y>cy1)cy1=y
    }
    const isCompoundWall=e.k==='wall'&&e.layers?.length>1&&!e.curve&&(cu1-cu0)<e.w*2.2
    const isCompoundSlab=['floor','roof','ceiling'].includes(e.k)&&e.layers?.length>1
    if(isCompoundWall){
     const layers=resolvedLayers(e)
     let uPos=cu0,uSpan=cu1-cu0,totalW=e.w||1
     for(const l of layers){
      if(!(l.t>0))continue
      const du=uSpan*(l.t/totalW)
      wallCompoundRects.push({elId:e.id,layer:l,u0:uPos,u1:uPos+du,y0:cy0,y1:cy1,mat:l.mat})
      uPos+=du
     }
    }else if(isCompoundSlab){
     const layers=resolvedLayers(e)
     let yPos=cy1,ySpan=cy1-cy0,totalH=e.h||1
     for(const l of layers){
      if(!(l.t>0))continue
      const dy=ySpan*(l.t/totalH)
      slabCompoundRects.push({elId:e.id,layer:l,u0:cu0,u1:cu1,y0:yPos-dy,y1:yPos,mat:l.mat})
      yPos-=dy
     }
    }
    cutSolids.push({id:e.id,k:e.k,mat:e.mat,type:e.type,polys,area,perim,isCompound:isCompoundWall||isCompoundSlab,bbox:{u0:cu0,u1:cu1,y0:cy0,y1:cy1}})
   }
  }
 }
 const visibleEdges=hlr.visible(),groups=new Map()
 for(const edge of visibleEdges){
  const {id,k,mat,a,b}=edge
  let g=groups.get(id)
  if(!g){
   g={id,k,mat,u0:Infinity,u1:-Infinity,y0:Infinity,y1:-Infinity,depth:Infinity,segments:[]}
   groups.set(id,g);bgProjections.push(g)
  }
  g.u0=Math.min(g.u0,a[0],b[0]);g.u1=Math.max(g.u1,a[0],b[0])
  g.y0=Math.min(g.y0,a[1],b[1]);g.y1=Math.max(g.y1,a[1],b[1])
  g.depth=Math.min(g.depth,a[2],b[2]);g.segments.push(edge)
 }

 // Apply Official Revit Layer Priority 1–5 + Core Boundary Vertical Cleanup on sliced Wall–Floor/Roof intersections!
 const cleanedCompound=(wallCompoundRects.length||slabCompoundRects.length)
  ?resolveVerticalCompoundCleanups(wallCompoundRects,slabCompoundRects)
  :{wallRects:[],slabRects:[]}

 // Compute view framing extents
 let uMin=Infinity,uMax=-Infinity,yMin=Infinity,yMax=-Infinity
 for(const c of cutSolids){
  uMin=Math.min(uMin,c.bbox.u0);uMax=Math.max(uMax,c.bbox.u1)
  yMin=Math.min(yMin,c.bbox.y0);yMax=Math.max(yMax,c.bbox.y1)
 }
 for(const bg of bgProjections){
  uMin=Math.min(uMin,bg.u0);uMax=Math.max(uMax,bg.u1)
  yMin=Math.min(yMin,bg.y0);yMax=Math.max(yMax,bg.y1)
 }
 if(!basis.iso)for(const l of d.levels){yMin=Math.min(yMin,l.y);yMax=Math.max(yMax,l.y)}
 if(!isFinite(uMin)){uMin=-10;uMax=10;yMin=-1;yMax=8}

 // Aggregate per-material cut area metadata
 const matAreas={}
 for(const c of cutSolids)matAreas[c.mat]=+((matAreas[c.mat]||0)+c.area).toFixed(4)
 const totalCutArea=+cutSolids.reduce((s,c)=>s+c.area,0).toFixed(4)
 const totalCutPerim=+cutSolids.reduce((s,c)=>s+c.perim,0).toFixed(3)

 return {
  basis,cutSolids,bgProjections,visibleEdges,cleanedCompound,
  extents:{uMin,uMax,yMin,yMax},
  meta:{
   slicedCount:cutSolids.length,
   projectedCount:bgProjections.length,visibleEdges:visibleEdges.length,
   totalCutArea,
   totalCutPerim,
   materialCutAreas:matAreas,
   compoundCleanups:cleanedCompound.wallRects.length+cleanedCompound.slabRects.length
  }
 }
}

// Render 100% Pure Vector SVG Architectural Section with Heavy Cut Lines, Material Poché,
// Compound Layer Priority 1–5 Cleanups, Thin Background Projections & Revit Level Datums!
export function renderVectorSectionSVG(d,S,world,W,H){
 const slice=computeVectorSectionSlice(d,S,world)
 const {cutSolids,bgProjections,cleanedCompound,extents,meta}=slice
 const spanU=Math.max(4,extents.uMax-extents.uMin),spanY=Math.max(3,extents.yMax-extents.yMin)
 const padX=95,padY=56
 const baseScale=Math.min((W-padX*2)/spanU,(H-padY*2)/spanY)
 const sc=baseScale*(S.cam?.zoom||1)
 const midU=(extents.uMin+extents.uMax)/2,midY=(extents.yMin+extents.yMax)/2
 const panX=S.cam?.pan?.[0]||0,panY=S.cam?.pan?.[1]||0
 const toX=u=>W/2+panX+(u-midU)*sc
 const toY=y=>H/2+panY-(y-midY)*sc
 const ink=S.darkCanvas?'#eef3f8':'#12151a'
 const bgInk=S.darkCanvas?'#8b96a3':'#6c757d'
 const paper=S.darkCanvas?'#1e252e':'#ffffff'

 const bgSvg=bgProjections.map(b=>{
  const paths=b.segments.map(({a,b})=>'M'+toX(a[0]).toFixed(2)+' '+toY(a[1]).toFixed(2)+'L'+toX(b[0]).toFixed(2)+' '+toY(b[1]).toFixed(2)).join('')
  return '<path data-id="'+b.id+'" class="hlr" d="'+paths+'" fill="none" stroke="'+(S.ids?.includes(b.id)?'#164bd5':bgInk)+'" stroke-width="'+(S.thin?.55:.85)+'"/>'
 }).join('')

 // 2. Cut B-Rep solid polygons with architectural Material Poché & Heavy Revit Cut Lineweight (2.1 px)!
 const cutSvg=cutSolids.map(c=>{
  if(c.isCompound)return '' // Drawn by exact Priority 1–5 cleaned compound pass below!
  const sel=S.ids?.includes(c.id)
  const fill=sel?'#164bd538':(S.style==='Línea oculta'?paper:(hatchUrlForMat(c.mat)||d.colors[c.mat]||'#c8ccd0'))
  const path=c.polys.map(pl=>'M'+pl.map(([u,y])=>toX(u).toFixed(2)+' '+toY(y).toFixed(2)).join('L')+'Z').join('')
  return `<path data-id="${c.id}" d="${path}" fill="${fill}" fill-rule="evenodd" stroke="${sel?'#164bd5':ink}" stroke-width="${S.thin?'1.1':'2.1'}"/>`
 }).join('')

 // 3. Compound Layer Priority 1–5 Cleaned Wall & Slab Cut Rectangles!
 const drawLayerRect=r=>{
  const x0=toX(r.u0),x1=toX(r.u1),y0=toY(r.y1),y1=toY(r.y0)
  const sel=S.ids?.includes(r.elId)
  const fill=sel?'#164bd538':(hatchUrlForMat(r.mat)||d.colors[r.mat]||'#c8ccd0')
  return `<g data-id="${r.elId}"><rect x="${x0.toFixed(1)}" y="${y0.toFixed(1)}" width="${Math.max(.5,x1-x0).toFixed(1)}" height="${Math.max(.5,y1-y0).toFixed(1)}" fill="${fill}" stroke="${sel?'#164bd5':ink}" stroke-width=".75"/></g>`
 }
 const compSvg=[...cleanedCompound.wallRects.map(drawLayerRect),...cleanedCompound.slabRects.map(drawLayerRect)].join('')
 // Crisp outer cut boundary around compound sliced elements
 const compOutline=cutSolids.filter(c=>c.isCompound).map(c=>c.polys.map(pl=>{
  const pts=pl.map(([u,y])=>`${toX(u).toFixed(1)},${toY(y).toFixed(1)}`).join(' ')
  return `<polygon points="${pts}" fill="none" stroke="${S.ids?.includes(c.id)?'#164bd5':ink}" stroke-width="${S.thin?'1.1':'2.1'}" pointer-events="none"/>`
 }).join('')).join('')

 // 4. Revit Architectural Level Datum Lines & Target Heads
 const xLeft=32,xRight=W-46
 const levelSvg=d.levels.map(l=>{
  const sy=toY(l.y)
  return `<g pointer-events="none"><line x1="${xLeft}" y1="${sy.toFixed(1)}" x2="${xRight}" y2="${sy.toFixed(1)}" stroke="#2b6cb0" stroke-width=".9" stroke-dasharray="14 5 2 5"/><circle cx="${xRight}" cy="${sy.toFixed(1)}" r="6" fill="${paper}" stroke="#2b6cb0" stroke-width="1.2"/><path d="M${xRight-6} ${sy.toFixed(1)}h12M${xRight} ${(sy-6).toFixed(1)}v12" stroke="#2b6cb0" stroke-width=".8"/><text x="${xRight-10}" y="${(sy-5).toFixed(1)}" font-size="10.5" font-weight="600" text-anchor="end" fill="#2b6cb0">${esc(l.name)} · ${num(l.y)} m</text></g>`
 }).join('')

 // 5. Clean HUD Badge with B-Rep Section Metadata Summary
 const badge=`<g pointer-events="none"><rect x="12" y="10" width="380" height="24" rx="4" fill="${S.darkCanvas?'#141920dd':'#f1f5f9ee'}" stroke="#1971c2" stroke-width=".9"/><text x="20" y="26" font-size="11" font-weight="600" fill="${S.darkCanvas?'#e9f2ff':'#1971c2'}">Sección Vectorial B-Rep · ${meta.slicedCount} sólidos cortados · Área corte ${num(meta.totalCutArea)} m² · Poché activo</text></g>`

 return {
  svg:svgHatchDefs()+`<rect width="${W}" height="${H}" fill="${paper}"/>`+bgSvg+cutSvg+compSvg+compOutline+levelSvg+badge,
  slice
 }
}

// Export Pure Vector Architectural Section directly to AutoCAD DXF R2010!
export function sectionSliceToDXF(slice,d){
 const out=['0','SECTION','2','HEADER','9','$ACADVER','1','AC1024','0','ENDSEC','0','SECTION','2','ENTITIES']
 const addLine=(x1,y1,x2,y2,layer,col=7)=>{
  out.push('0','LINE','8',layer,'62',String(col),'10',x1.toFixed(4),'20',y1.toFixed(4),'30','0','11',x2.toFixed(4),'21',y2.toFixed(4),'31','0')
 }
 // Cut solid heavy polylines on layer SECCION_CORTE
 for(const c of slice.cutSolids){
  for(const pl of c.polys){
   for(let i=0;i<pl.length;i++){
    const a=pl[i],b=pl[(i+1)%pl.length]
    addLine(a[0],a[1],b[0],b[1],'SECCION_CORTE',7)
   }
  }
 }
 // Background elevation projections on layer SECCION_PROYECCION
 for(const {a,b} of slice.visibleEdges)addLine(a[0],a[1],b[0],b[1],'SECCION_PROYECCION',8)
 // Level datum lines on layer SECCION_NIVELES
 for(const l of d.levels){
  addLine(slice.extents.uMin-2,l.y,slice.extents.uMax+2,l.y,'SECCION_NIVELES',5)
 }
 out.push('0','ENDSEC','0','EOF')
 return out.join('\n')
}
