// Milestone B: Polygonal Sketch Mode (#FF00FF), Sloped/Pitched Roofs + Attach Top/Base,
// Slanted/Profiled Walls, Architectural SVG Hatch Patterns & Multi-Run Parametric Stairs.
import * as T from 'three'
import {height,len,angle,along,get} from './model.js'
import {esc,num} from './plan.js'
import {getPBRTexture,addTriplanarUVs} from './pbr-steel-cube.js'
import {evalTopoHeight} from './site-insert.js'

// 1. Polygon Area & Point-in-Polygon Helpers
export function polyArea(poly){
 if(!Array.isArray(poly)||poly.length<3)return 0
 let s=0
 for(let i=0;i<poly.length;i++){
  const [x1,z1]=poly[i],[x2,z2]=poly[(i+1)%poly.length]
  s+=x1*z2-x2*z1
 }
 return Math.abs(s)/2
}

export function polyBounds(poly){
 const xs=poly.map(p=>p[0]),zs=poly.map(p=>p[1])
 return {a:[Math.min(...xs),Math.min(...zs)],b:[Math.max(...xs),Math.max(...zs)]}
}

export function rectToPoly(e){
 if(e.poly?.length>=3)return e.poly.map(p=>p.slice())
 return [[e.a[0],e.a[1]],[e.b[0],e.a[1]],[e.b[0],e.b[1]],[e.a[0],e.b[1]]]
}

// 2. Architectural SVG <defs> Hatch Patterns (Drafting & Cut Fills)
export function svgHatchDefs(){
 return `<defs>
  <pattern id="hatch-concrete" width="12" height="12" patternUnits="userSpaceOnUse">
   <rect width="12" height="12" fill="#d8d7d2"/>
   <path d="M2 3l2 1-1 2zM8 9l2-1-1 2z" fill="#8b8a84" opacity=".6"/>
   <circle cx="9" cy="3" r=".9" fill="#6f6e68"/><circle cx="3" cy="10" r=".8" fill="#6f6e68"/>
  </pattern>
  <pattern id="hatch-brick" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
   <rect width="10" height="10" fill="#d9b7ab"/>
   <line x1="0" y1="0" x2="0" y2="10" stroke="#8f4c3a" stroke-width="1"/>
   <line x1="5" y1="0" x2="5" y2="10" stroke="#8f4c3a" stroke-width=".7"/>
  </pattern>
  <pattern id="hatch-stone" width="12" height="12" patternUnits="userSpaceOnUse">
   <rect width="12" height="12" fill="#ddd5c9"/>
   <path d="M0 6h12M6 0v6M0 12h12M2 6v6M10 6v6" stroke="#8e8373" stroke-width=".8" fill="none"/>
  </pattern>
  <pattern id="hatch-wood" width="14" height="6" patternUnits="userSpaceOnUse">
   <rect width="14" height="6" fill="#d6b28d"/>
   <path d="M0 3Q7 1 14 3" stroke="#8a5a30" stroke-width=".7" fill="none"/>
  </pattern>
  <pattern id="hatch-insul" width="8" height="10" patternUnits="userSpaceOnUse">
   <rect width="8" height="10" fill="#f7e7a8"/>
   <path d="M0 5C2 0 6 0 8 5C6 10 2 10 0 5" stroke="#b5922b" stroke-width=".8" fill="none"/>
  </pattern>
  <pattern id="hatch-earth" width="14" height="14" patternUnits="userSpaceOnUse">
   <rect width="14" height="14" fill="#d6d8c5"/>
   <path d="M0 4l4-4M0 10l10-10M4 14l10-10M0 0l6 6M8 8l6 6" stroke="#7d8366" stroke-width=".7" opacity=".55"/>
  </pattern>
  <pattern id="hatch-steel" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
   <rect width="8" height="8" fill="#bfc7ce"/>
   <line x1="0" y1="0" x2="0" y2="8" stroke="#4f5a63" stroke-width="1.2"/>
   <line x1="3" y1="0" x2="3" y2="8" stroke="#4f5a63" stroke-width=".6"/>
  </pattern>
 </defs>`
}

export function hatchUrlForMat(mat){
 if(mat==='Hormigón')return 'url(#hatch-concrete)'
 if(mat==='Ladrillo')return 'url(#hatch-brick)'
 if(mat==='Piedra')return 'url(#hatch-stone)'
 if(mat==='Roble'||mat==='Cedro')return 'url(#hatch-wood)'
 if(mat==='Aislamiento')return 'url(#hatch-insul)'
 if(mat==='Acero'||mat==='Grafito')return 'url(#hatch-steel)'
 if(mat==='Césped')return 'url(#hatch-earth)'
 return null
}

// 3. Sketch Mode Overlay Rendering (#FF00FF Revit Boundary Lines)
export function renderSketchOverlay(sketch,map,hover,level){
 if(!sketch?.pts?.length)return ''
 const screen=map.screen
 const spts=sketch.pts.map(p=>screen(p,level))
 let out=''
 // Filled preview polygon
 if(spts.length>=3){
  out+=`<polygon points="${spts.map(p=>p.join(',')).join(' ')}" fill="#ff00ff14" stroke="none"/>`
 }
 // Magenta boundary segments + edge midpoint '+' add-vertex handles + length labels
 const count=sketch.closed?spts.length:spts.length-1
 for(let i=0;i<count;i++){
  const a=spts[i],b=spts[(i+1)%spts.length]
  const pa=sketch.pts[i],pb=sketch.pts[(i+1)%sketch.pts.length]
  const segLen=Math.hypot(pb[0]-pa[0],pb[1]-pa[1])
  out+=`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#ff00ff" stroke-width="2.2"/>`
  const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2
  out+=`<g data-sketchadd="${i}" pointer-events="all" cursor="copy" transform="translate(${mx} ${my})">
   <title>Añadir vértice en esta arista</title>
   <circle r="5" fill="#fff" stroke="#ff00ff" stroke-width="1.4"/>
   <path d="M-2.5 0H2.5M0 -2.5V2.5" stroke="#ff00ff" stroke-width="1.2"/>
  </g>`
  if(segLen>.15){
   out+=`<text x="${mx}" y="${my-9}" font-size="10" font-weight="600" text-anchor="middle" stroke="var(--paper)" stroke-width="3" paint-order="stroke" fill="#c2008b">${num(segLen,2)} m</text>`
  }
 }
 // Rubber-band line when still adding polygon vertices
 if(!sketch.closed&&hover?.p){
  const last=spts.at(-1),hp=screen(hover.p,level)
  out+=`<line x1="${last[0]}" y1="${last[1]}" x2="${hp[0]}" y2="${hp[1]}" stroke="#ff00ff" stroke-width="1.8" stroke-dasharray="6 3"/>`
 }
 // Draggable magenta vertices
 spts.forEach(([vx,vy],i)=>{
  out+=`<circle data-sketchv="${i}" pointer-events="all" cursor="grab" cx="${vx}" cy="${vy}" r="6" fill="#ffffff" stroke="#ff00ff" stroke-width="2.2"/>`
 })
 return out
}

// 4. Polygonal 3D Slab/Floor/Roof Extrusion with Real Shaft Holes
export function buildPolygonSlab3D(d,e,colorHex,S){
 const group=new T.Group()
 const poly=rectToPoly(e)
 const cx=(e.a[0]+e.b[0])/2,cz=(e.a[1]+e.b[1])/2,Y=height(d,e)
 const shape=new T.Shape()
 poly.forEach(([px,pz],i)=>{
  const lx=px-cx,ly=-(pz-cz)
  if(i===0)shape.moveTo(lx,ly);else shape.lineTo(lx,ly)
 })
 shape.closePath()
 // Real polygonal holes for intersecting vertical shafts
 if(['floor','roof','ceiling'].includes(e.k)){
  for(const j of d.items){
   if(!['shaft','byface','dormer'].includes(j.k)||height(d,j)+j.h<=Y+.0001||height(d,j)>=Y+e.h-.0001)continue
   const jp=rectToPoly(j)
   const hole=new T.Path()
   jp.forEach(([px,pz],i)=>{
    const lx=px-cx,ly=-(pz-cz)
    if(i===0)hole.moveTo(lx,ly);else hole.lineTo(lx,ly)
   })
   hole.closePath()
   shape.holes.push(hole)
  }
 }
 const extrude=new T.ExtrudeGeometry(shape,{depth:e.h,bevelEnabled:false})
 extrude.rotateX(-Math.PI/2)
 extrude.computeVertexNormals()
 const realistic=['Realista','Trazado de rayos'].includes(S.style)
 const ghost=S.style==='Rayos X'
 const isWater=e.k==='pool'||e.mat==='Agua'
 const tex=realistic&&!ghost&&!isWater?getPBRTexture(e.mat,colorHex):null
 if(tex)addTriplanarUVs(extrude)
 const mat=S.style==='Línea oculta'
  ?new T.MeshBasicMaterial({color:S.darkCanvas?0x222933:0xffffff,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1})
  :realistic
   ?new T.MeshStandardMaterial({color:tex?0xffffff:colorHex,map:tex||null,bumpMap:tex||null,bumpScale:tex?.025:0,roughness:isWater?.12:.72,metalness:isWater?.18:.05,transparent:ghost||isWater,opacity:ghost?.12:isWater?.82:1})
   :new T.MeshLambertMaterial({color:colorHex,transparent:ghost||isWater,opacity:ghost?.12:isWater?.82:1})
 const mesh=new T.Mesh(extrude,mat)
 mesh.userData.baseColor=tex?0xffffff:colorHex
 mesh.visible=S.style!=='Estructura alámbrica'
 mesh.castShadow=!ghost;mesh.receiveShadow=true
 group.add(mesh)
 if(S.style!=='Sombreado'){
  const edges=new T.EdgesGeometry(extrude,15)
  group.add(new T.LineSegments(edges,new T.LineBasicMaterial({color:S.darkCanvas?0xdddddd:0x22262a,transparent:true,opacity:S.thin?.45:.75})))
 }
 return group
}

// 5. Sloped / Pitched Roof Analytic Elevation + 3D Geometry + 2D Representation
import {soffitOffset} from './architectural-solids.js'
export function roofElevationAt(d,roof,wx,wz){
 if(roof.occt?.recipe?.op==='pitch')return height(d,roof)+soffitOffset(roof,wx,wz)
 const baseY=height(d,roof)
 const style=roof.roofStyle||'Plana'
 const slopeDeg=Math.max(0,Math.min(60,Number(roof.roofSlope)||0))
 if(style==='Plana'||slopeDeg<=.1)return baseY
 const tanA=Math.tan(slopeDeg*Math.PI/180)
 const ov=Math.max(0,Number(roof.roofOverhang)||0)
 const minX=Math.min(roof.a[0],roof.b[0])-ov,maxX=Math.max(roof.a[0],roof.b[0])+ov
 const minZ=Math.min(roof.a[1],roof.b[1])-ov,maxZ=Math.max(roof.a[1],roof.b[1])+ov
 const cx=(minX+maxX)/2,cz=(minZ+maxZ)/2,hx=(maxX-minX)/2,hz=(maxZ-minZ)/2
 const axis=roof.ridgeAxis||(hx>=hz?'X':'Z')
 if(style==='Un agua'){
  const distFromLow=axis==='X'?(wz-minZ):(wx-minX)
  return baseY+Math.max(0,distFromLow)*tanA
 }
 if(style==='Dos aguas'){
  const dEdge=axis==='X'?Math.max(0,hz-Math.abs(wz-cz)):Math.max(0,hx-Math.abs(wx-cx))
  return baseY+dEdge*tanA
 }
 // Cuatro aguas (Hip roof): distance to nearest outer eave edge
 const dxEdge=Math.max(0,hx-Math.abs(wx-cx)),dzEdge=Math.max(0,hz-Math.abs(wz-cz))
 return baseY+Math.min(dxEdge,dzEdge)*tanA
}

export function buildPitchedRoof3D(d,e,colorHex,S){
 const style=e.roofStyle||'Plana',slopeDeg=Math.max(0,Math.min(60,Number(e.roofSlope)||0))
 if(style==='Plana'||slopeDeg<=.1)return null
 const ov=Math.max(0,Number(e.roofOverhang)||0),thick=Math.max(.12,e.h||.25)
 const L=Math.abs(e.b[0]-e.a[0])+ov*2,W=Math.abs(e.b[1]-e.a[1])+ov*2
 const hx=L/2,hz=W/2,tanA=Math.tan(slopeDeg*Math.PI/180)
 const axis=e.ridgeAxis||(hx>=hz?'X':'Z')
 const tris=[]
 const pushTri=(p1,p2,p3)=>{tris.push(...p1,...p2,...p3)}
 const pushQuad=(p1,p2,p3,p4)=>{pushTri(p1,p2,p3);pushTri(p1,p3,p4)}
 const addPrismFace=(pts)=>{
  const top=pts.map(([x,y,z])=>[x,y+thick,z])
  // Top face
  for(let i=1;i<top.length-1;i++)pushTri(top[0],top[i],top[i+1])
  // Bottom face (reversed)
  for(let i=1;i<pts.length-1;i++)pushTri(pts[0],pts[i+1],pts[i])
  // Side fascia walls
  for(let i=0;i<pts.length;i++){
   const j=(i+1)%pts.length
   pushQuad(pts[i],pts[j],top[j],top[i])
  }
 }
 if(style==='Dos aguas'){
  if(axis==='X'){
   const ry=hz*tanA
   addPrismFace([[-hx,0,-hz],[hx,0,-hz],[hx,ry,0],[-hx,ry,0]])
   addPrismFace([[-hx,ry,0],[hx,ry,0],[hx,0,hz],[-hx,0,hz]])
  }else{
   const ry=hx*tanA
   addPrismFace([[-hx,0,-hz],[0,ry,-hz],[0,ry,hz],[-hx,0,hz]])
   addPrismFace([[0,ry,-hz],[hx,0,-hz],[hx,0,hz],[0,ry,hz]])
  }
 }else if(style==='Un agua'){
  if(axis==='X'){
   const ry=W*tanA
   addPrismFace([[-hx,0,-hz],[hx,0,-hz],[hx,ry,hz],[-hx,ry,hz]])
  }else{
   const ry=L*tanA
   addPrismFace([[-hx,0,-hz],[hx,ry,-hz],[hx,ry,hz],[-hx,0,hz]])
  }
 }else{
  // Cuatro aguas (Hip roof)
  const rLen=Math.abs(hx-hz),ry=Math.min(hx,hz)*tanA
  if(hx>=hz){
   const rx=rLen
   const R1=[-rx,ry,0],R2=[rx,ry,0]
   addPrismFace([[-hx,0,-hz],[hx,0,-hz],R2,R1])
   addPrismFace([R1,R2,[hx,0,hz],[-hx,0,hz]])
   addPrismFace([[-hx,0,-hz],R1,[-hx,0,hz]])
   addPrismFace([[hx,0,-hz],[hx,0,hz],R2])
  }else{
   const rz=rLen
   const R1=[0,ry,-rz],R2=[0,ry,rz]
   addPrismFace([[-hx,0,-hz],R1,R2,[-hx,0,hz]])
   addPrismFace([R1,[hx,0,-hz],[hx,0,hz],R2])
   addPrismFace([[-hx,0,-hz],[hx,0,-hz],R1])
   addPrismFace([R2,[hx,0,hz],[-hx,0,hz]])
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(tris,3))
 geo.computeVertexNormals()
 const grp=new T.Group()
 const ghost=S.style==='Rayos X'
 const realistic=['Realista','Trazado de rayos'].includes(S.style)
 const roofCol=e.mat==='Enlucido blanco'?'#b5543e':colorHex
 const tex=realistic&&!ghost?getPBRTexture(e.mat==='Enlucido blanco'?'Ladrillo':e.mat,roofCol):null
 if(tex)addTriplanarUVs(geo)
 const mat=S.style==='Línea oculta'
  ?new T.MeshBasicMaterial({color:S.darkCanvas?0x222933:0xffffff,side:T.DoubleSide})
  :realistic
   ?new T.MeshStandardMaterial({color:tex?0xffffff:roofCol,map:tex||null,bumpMap:tex||null,bumpScale:tex?.03:0,roughness:.68,metalness:.06,side:T.DoubleSide,transparent:ghost,opacity:ghost?.14:1})
   :new T.MeshLambertMaterial({color:roofCol,side:T.DoubleSide,transparent:ghost,opacity:ghost?.14:1})
 const mesh=new T.Mesh(geo,mat)
 mesh.userData.baseColor=tex?0xffffff:roofCol
 mesh.visible=S.style!=='Estructura alámbrica'
 mesh.castShadow=!ghost;mesh.receiveShadow=true
 grp.add(mesh)
 if(S.style!=='Sombreado'){
  grp.add(new T.LineSegments(new T.EdgesGeometry(geo,18),new T.LineBasicMaterial({color:S.darkCanvas?0xdddddd:0x2b3036,transparent:true,opacity:.8})))
 }
 return grp
}

export function renderRoofPlan2D(e,t,h,L,w,s,color,selected,ink){
 const style=e.roofStyle||'Plana',slopeDeg=Number(e.roofSlope)||0
 if(style==='Plana'||slopeDeg<=.1)return null
 const ov=(Number(e.roofOverhang)||0)*s
 const ax=e.ridgeAxis||(L>=w?'X':'Z')
 const pct=Math.round(Math.tan(slopeDeg*Math.PI/180)*100)
 let out=`<rect x="${-t-ov}" y="${-h-ov}" width="${L+ov*2}" height="${w+ov*2}" fill="${selected?ink:'#f6efe8'}" stroke="${color}" stroke-width="1.2"/>`
 out+=`<rect x="${-t}" y="${-h}" width="${L}" height="${w}" fill="none" stroke="${color}" stroke-dasharray="5 3" opacity=".6"/>`
 if(style==='Dos aguas'){
  if(ax==='X')out+=`<line x1="${-t-ov}" y1="0" x2="${t+ov}" y2="0" stroke="${color}" stroke-width="1.6"/><path d="M0 ${-h/2-6}v12m-4-4l4 4 4-4M0 ${h/2+6}v-12m-4 4l4-4 4 4" stroke="#1971c2" stroke-width="1.1"/>`
  else out+=`<line x1="0" y1="${-h-ov}" x2="0" y2="${h+ov}" stroke="${color}" stroke-width="1.6"/><path d="M${-t/2-6} 0h12m-4-4l4 4-4 4M${t/2+6} 0h-12m4-4l-4 4 4 4" stroke="#1971c2" stroke-width="1.1"/>`
 }else if(style==='Cuatro aguas'){
  const dx=L/2+ov,dz=w/2+ov,r=Math.abs(dx-dz)
  if(dx>=dz)out+=`<path d="M${-r} 0H${r}M${-dx} ${-dz}L${-r} 0L${-dx} ${dz}M${dx} ${-dz}L${r} 0L${dx} ${dz}" stroke="${color}" stroke-width="1.4"/>`
  else out+=`<path d="M0 ${-r}V${r}M${-dx} ${-dz}L0 ${-r}L${dx} ${-dz}M${-dx} ${dz}L0 ${r}L${dx} ${dz}" stroke="${color}" stroke-width="1.4"/>`
 }else{
  out+=`<path d="M0 ${-h/2}V${h/2}m-5-6l5 6 5-6" stroke="#1971c2" stroke-width="1.3"/>`
 }
 out+=`<text x="0" y="-6" font-size="10" font-weight="600" text-anchor="middle" stroke="var(--paper)" stroke-width="3" paint-order="stroke" fill="#1971c2">${esc(style)} · ${num(slopeDeg,0)}° (${pct}%)</text>`
 return out
}

// 6. Wall Top Height at local position u along wall (supports Attach Top/Base to Pitched Roof & Edit Profile!)
export function wallTopHeightAt(d,e,u){
 const L=len(e),frac=Math.max(0,Math.min(1,u/Math.max(L,.001)))
 let topH=e.h
 if(e.attachRoofId){
  const roof=get(d,e.attachRoofId)
  if(roof){
   const wp=along(e,u)
   const ry=roofElevationAt(d,roof,wp[0],wp[1])
   const baseY=height(d,e)
   topH=Math.max(.3,ry-baseY)
  }
 }
 if(e.wallProfile&&e.wallProfile!=='Rectangular'){
  const peak=Number(e.profilePeak)||1.4
  if(e.wallProfile==='Hastial / Dos aguas')topH+=peak*(1-Math.abs(frac*2-1))
  else if(e.wallProfile==='Inclinado izquierda')topH+=peak*(1-frac)
  else if(e.wallProfile==='Inclinado derecha')topH+=peak*frac
  else if(e.wallProfile==='Arco superior')topH+=peak*Math.sin(frac*Math.PI)
 }
 return topH
}

// Build Slanted / Attached-to-Roof / Custom-Profile 3D Wall Mesh
export function buildAdvancedWall3D(d,e,colorHex,S){
 const slanted=Math.abs(Number(e.slant)||0)>.1
 const attached=!!e.attachRoofId&&!!get(d,e.attachRoofId)
 const profiled=e.wallProfile&&e.wallProfile!=='Rectangular'
 if(!slanted&&!attached&&!profiled)return null
 const L=len(e),w=e.w,x=L/2,hw=w/2
 const slantRad=(Number(e.slant)||0)*Math.PI/180
 const segs=attached||profiled?Math.max(12,Math.min(48,Math.ceil(L/.35))):1
 const tris=[]
 const pushTri=(a,b,c)=>{tris.push(...a,...b,...c)}
 const pushQuad=(a,b,c,dd)=>{pushTri(a,b,c);pushTri(a,c,dd)}
 for(let i=0;i<segs;i++){
  const u0=L*i/segs,u1=L*(i+1)/segs,x0=-x+u0,x1=-x+u1
  const h0=wallTopHeightAt(d,e,u0),h1=wallTopHeightAt(d,e,u1)
  const dz0=Math.tan(slantRad)*h0,dz1=Math.tan(slantRad)*h1
  const b0f=[x0,0,hw],b1f=[x1,0,hw],b0b=[x0,0,-hw],b1b=[x1,0,-hw]
  const t0f=[x0,h0,hw+dz0],t1f=[x1,h1,hw+dz1],t0b=[x0,h0,-hw+dz0],t1b=[x1,h1,-hw+dz1]
  pushQuad(b0f,b1f,t1f,t0f) // front
  pushQuad(b1b,b0b,t0b,t1b) // back
  pushQuad(t0f,t1f,t1b,t0b) // top
  pushQuad(b0b,b1b,b1f,b0f) // bottom
  if(i===0)pushQuad(b0b,b0f,t0f,t0b)
  if(i===segs-1)pushQuad(b1f,b1b,t1b,t1f)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(tris,3))
 geo.computeVertexNormals()
 const grp=new T.Group(),ghost=S.style==='Rayos X',realistic=['Realista','Trazado de rayos'].includes(S.style)
 const tex=realistic&&!ghost?getPBRTexture(e.mat,colorHex):null
 if(tex)addTriplanarUVs(geo)
 const mat=S.style==='Línea oculta'
  ?new T.MeshBasicMaterial({color:S.darkCanvas?0x222933:0xffffff,side:T.DoubleSide})
  :realistic
   ?new T.MeshStandardMaterial({color:tex?0xffffff:colorHex,map:tex||null,bumpMap:tex||null,bumpScale:tex?.025:0,roughness:.74,metalness:.05,side:T.DoubleSide,transparent:ghost,opacity:ghost?.12:1})
   :new T.MeshLambertMaterial({color:colorHex,side:T.DoubleSide,transparent:ghost,opacity:ghost?.12:1})
 const mesh=new T.Mesh(geo,mat)
 mesh.userData.baseColor=tex?0xffffff:colorHex
 mesh.visible=S.style!=='Estructura alámbrica';mesh.castShadow=!ghost;mesh.receiveShadow=true
 grp.add(mesh)
 if(S.style!=='Sombreado'){
  grp.add(new T.LineSegments(new T.EdgesGeometry(geo,18),new T.LineBasicMaterial({color:S.darkCanvas?0xdddddd:0x22262a,transparent:true,opacity:.75})))
 }
 return grp
}

// 7. Multi-Run Parametric Stairs (Blondel 2R+H, L-shape, U-shape, Spiral)
export function stairStats(e){
 const n=Math.max(4,Math.min(120,Math.ceil(e.h/.175)))
 const R=e.h/n
 const shape=e.stairShape||'Recta'
 const L=len(e)
 const H=shape==='Caracol'?Math.max(.22,Math.PI*e.w*.5/Math.max(12,n)):Math.max(.22,L/Math.max(2,shape==='En U'?Math.ceil(n/2):n))
 const blondel=2*R+H
 const ok=blondel>=.58&&blondel<=.66
 return {n,R,H,blondel,ok,shape}
}

export function buildMultiRunStair3D(e,{box,rod,c,h,w,L,x,z,frame}){
 const shape=e.stairShape||'Recta'
 const n=Math.max(4,Math.min(120,Math.ceil(h/.175))),dh=h/n
 if(shape==='Recta')return false
 if(shape==='Caracol'){
  const rad=Math.max(.75,w),poleR=.11,turns=1.15
  rod([0,0,0],[0,h+1.05,0],poleR,frame)
  let prevPost=null
  for(let i=0;i<n;i++){
   const a=i/n*Math.PI*2*turns,y=(i+.5)*dh
   const tx=Math.cos(a)*rad*.52,tz=Math.sin(a)*rad*.52
   const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-a)
   box(tx,y,tz,rad*.92,dh*.65,.28,c,true,q)
   const px=Math.cos(a)*rad*.94,pz=Math.sin(a)*rad*.94
   rod([px,y,pz],[px,y+.96,pz],.022,frame)
   if(prevPost)rod(prevPost,[px,y+.96,pz],.028,frame)
   prevPost=[px,y+.96,pz]
  }
  return true
 }
 const half=Math.floor(n/2),run1=half,run2=n-half
 const stepL=Math.max(.24,(L-w)/Math.max(1,run1))
 if(shape==='En L'){
  // Run 1 along +X
  for(let i=1;i<=run1;i++)box(-x+(i-.5)*stepL,dh*(i-.5)-.06,0,stepL,dh+.12,w,c)
  // Landing at +X end
  const lx=-x+run1*stepL+w/2,ly=run1*dh
  box(lx,ly-.08,0,w,.16,w,c)
  // Run 2 turning +Z
  for(let i=1;i<=run2;i++)box(lx,ly+dh*(i-.5)-.06,w/2+(i-.5)*stepL,w,dh+.12,stepL,c)
  // Handrails
  rod([-x,.94,z],[lx-w/2,ly+.94,z],.028,frame)
  rod([-x,.94,-z],[lx+w/2,ly+.94,-z],.028,frame)
  rod([lx+w/2,ly+.94,-z],[lx+w/2,ly+.94,w/2],.028,frame)
  rod([lx+w/2,ly+.94,w/2],[lx+w/2,h+.94,w/2+run2*stepL],.028,frame)
  rod([lx-w/2,ly+.94,w/2],[lx-w/2,h+.94,w/2+run2*stepL],.028,frame)
  return true
 }
 // En U (Dog-leg with 180° landing)
 const gap=.18
 for(let i=1;i<=run1;i++)box(-x+(i-.5)*stepL,dh*(i-.5)-.06,0,stepL,dh+.12,w,c)
 const lx=-x+run1*stepL+w/2,ly=run1*dh
 box(lx,ly-.08,(w+gap)/2,w,.16,w*2+gap,c)
 for(let i=1;i<=run2;i++)box(lx-w/2-(i-.5)*stepL,ly+dh*(i-.5)-.06,w+gap,stepL,dh+.12,w,c)
 rod([-x,.94,-z],[lx+w/2,ly+.94,-z],.028,frame)
 rod([lx+w/2,ly+.94,-z],[lx+w/2,ly+.94,w+gap+z],.028,frame)
 rod([lx+w/2,ly+.94,w+gap+z],[lx-w/2-run2*stepL,h+.94,w+gap+z],.028,frame)
 return true
}

export function renderStairPlan2D(e,t,h,L,w,s,color,ink){
 const shape=e.stairShape||'Recta'
 const n=Math.max(4,Math.min(120,Math.ceil(e.h/.175)))
 if(shape==='Caracol'){
  const r=Math.max(.75,e.w)*s
  let out=`<circle r="${r}" fill="${ink}" stroke="${color}"/><circle r="${Math.max(4,.11*s)}" fill="${color}"/>`
  for(let i=0;i<n;i++){
   const a=i/n*Math.PI*2
   out+=`<line x1="0" y1="0" x2="${Math.cos(a)*r}" y2="${Math.sin(a)*r}" stroke="${color}" stroke-width=".75"/>`
  }
  out+=`<path d="M${r*.55} 0A${r*.55} ${r*.55} 0 1 1 0 ${-r*.55}" stroke="#1971c2" fill="none" stroke-width="1.2"/>`
  return out
 }
 if(shape==='En L'){
  const half=Math.floor(n/2),step=(L-w)/Math.max(1,half),r2=(n-half)*step
  let out=`<rect x="${-t}" y="${-h}" width="${L}" height="${w}" fill="${ink}"/><rect x="${t-w}" y="${h}" width="${w}" height="${r2}" fill="${ink}"/>`
  for(let i=1;i<=half;i++)out+=`<line x1="${-t+i*step}" y1="${-h}" x2="${-t+i*step}" y2="${h}"/>`
  for(let i=1;i<=n-half;i++)out+=`<line x1="${t-w}" y1="${h+i*step}" x2="${t}" y2="${h+i*step}"/>`
  out+=`<path d="M${-t} 0H${t-w/2}V${h+r2-6}l-5-7m5 7l5-7" stroke="#1971c2" stroke-width="1.1"/>`
  // Architectural diagonal cut break-line
  out+=`<path d="M${-t+L*.38} ${-h-4}L${-t+L*.48} ${h+4}M${-t+L*.42} ${-h-4}L${-t+L*.52} ${h+4}" stroke="${color}" stroke-width="1.2"/>`
  return out
 }
 if(shape==='En U'){
  const half=Math.floor(n/2),step=(L-w)/Math.max(1,half),gap=.18*s
  let out=`<rect x="${-t}" y="${-h}" width="${L}" height="${w}" fill="${ink}"/><rect x="${-t}" y="${h+gap}" width="${L}" height="${w}" fill="${ink}"/><rect x="${t-w}" y="${-h}" width="${w}" height="${w*2+gap}" fill="${ink}"/>`
  for(let i=1;i<=half;i++)out+=`<line x1="${-t+i*step}" y1="${-h}" x2="${-t+i*step}" y2="${h}"/>`
  for(let i=1;i<=n-half;i++)out+=`<line x1="${t-w-i*step}" y1="${h+gap}" x2="${t-w-i*step}" y2="${h+gap+w}"/>`
  out+=`<path d="M${-t} 0H${t-w/2}V${w+gap}H${-t+8}l7-5m-7 5l7 5" stroke="#1971c2" stroke-width="1.1"/>`
  out+=`<path d="M${-t+L*.36} ${-h-4}L${-t+L*.46} ${h+4}" stroke="${color}" stroke-width="1.3"/>`
  return out
 }
 // Standard straight stair with architectural diagonal cut break-line + SUBE arrow
 let out=`<rect x="${-t}" y="${-h}" width="${L}" height="${w}" fill="${ink}"/>`
 for(let i=1;i<n;i++){
  const sx=-t+i*L/n,dashed=i>Math.ceil(n*.58)?' stroke-dasharray="3 2" opacity=".55"':''
  out+=`<line x1="${sx}" y1="${-h}" x2="${sx}" y2="${h}"${dashed}/>`
 }
 out+=`<path d="M${-t+L*.54} ${-h-4}L${-t+L*.62} ${h+4}M${-t+L*.58} ${-h-4}L${-t+L*.66} ${h+4}" stroke="${color}" stroke-width="1.2"/>`
 out+=`<path d="M${-t} 0H${t-6}l-9-5m9 5-9 5" stroke="#1971c2" stroke-width="1.15"/>`
 return out
}

// 8. Real 3D Triangulated Toposolid / Sloped Sub-Element Floor Mesh with Soil Skirt & PBR Textures
export function buildTopoTerrain3D(d,e,colorHex,S){
 const pts=e.topoPoints
 if(!pts||pts.length<3)return null
 const x0=Math.min(e.a[0],e.b[0]),x1=Math.max(e.a[0],e.b[0])
 const z0=Math.min(e.a[1],e.b[1]),z1=Math.max(e.a[1],e.b[1])
 const cx=(x0+x1)/2,cz=(z0+z1)/2,baseY=height(d,e)
 const nx=18,nz=18,grid=[]
 let minY=Infinity
 for(let j=0;j<=nz;j++){
  const row=[]
  for(let i=0;i<=nx;i++){
   const wx=x0+(x1-x0)*i/nx,wz=z0+(z1-z0)*j/nz
   const wy=e.k==='site'?(evalTopoHeight(pts,wx,wz)-baseY):(e.h+evalTopoHeight(pts,wx,wz))
   minY=Math.min(minY,wy)
   row.push([wx-cx,wy,wz-cz])
  }
  grid.push(row)
 }
 const botY=Math.min(0,minY-Math.max(.35,e.h*.6))
 const topTris=[],sideTris=[]
 const tri=(arr,a,b,c)=>arr.push(...a,...b,...c)
 const quad=(arr,a,b,c,dd)=>{tri(arr,a,b,c);tri(arr,a,c,dd)}
 for(let j=0;j<nz;j++){
  for(let i=0;i<nx;i++){
   const a=grid[j][i],b=grid[j][i+1],c=grid[j+1][i+1],dd=grid[j+1][i]
   quad(topTris,a,dd,c,b)
  }
 }
 // Side skirts around all 4 edges for solid cut-earth Toposolid appearance
 for(let i=0;i<nx;i++){
  const a=grid[0][i],b=grid[0][i+1]
  quad(sideTris,a,b,[b[0],botY,b[2]],[a[0],botY,a[2]])
  const c=grid[nz][i+1],dd=grid[nz][i]
  quad(sideTris,c,dd,[dd[0],botY,dd[2]],[c[0],botY,c[2]])
 }
 for(let j=0;j<nz;j++){
  const a=grid[j+1][0],b=grid[j][0]
  quad(sideTris,a,b,[b[0],botY,b[2]],[a[0],botY,a[2]])
  const c=grid[j][nx],dd=grid[j+1][nx]
  quad(sideTris,c,dd,[dd[0],botY,dd[2]],[c[0],botY,c[2]])
 }
 const grp=new T.Group()
 const ghost=S.style==='Rayos X',realistic=['Realista','Trazado de rayos'].includes(S.style)
 const makeMesh=(arr,colHex,matKey)=>{
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(arr,3))
  geo.computeVertexNormals()
  const tex=realistic&&!ghost?getPBRTexture(matKey,colHex):null
  if(tex)addTriplanarUVs(geo)
  const mat=S.style==='Línea oculta'
   ?new T.MeshBasicMaterial({color:S.darkCanvas?0x222933:0xffffff,side:T.DoubleSide})
   :realistic
    ?new T.MeshStandardMaterial({color:tex?0xffffff:colHex,map:tex||null,bumpMap:tex||null,bumpScale:tex?.03:0,roughness:.82,metalness:.02,side:T.DoubleSide,transparent:ghost,opacity:ghost?.12:1})
    :new T.MeshLambertMaterial({color:colHex,side:T.DoubleSide,transparent:ghost,opacity:ghost?.12:1})
  const m=new T.Mesh(geo,mat)
  m.userData.baseColor=tex?0xffffff:colHex
  m.visible=S.style!=='Estructura alámbrica'
  m.castShadow=!ghost;m.receiveShadow=true
  grp.add(m)
  return geo
 }
 const topGeo=makeMesh(topTris,colorHex,e.mat)
 makeMesh(sideTris,e.k==='site'?'#9d8e77':colorHex,e.k==='site'?'Arena':e.mat)
 if(S.style!=='Sombreado'){
  grp.add(new T.LineSegments(new T.EdgesGeometry(topGeo,14),new T.LineBasicMaterial({color:S.darkCanvas?0xdddddd:0x4b5c47,transparent:true,opacity:.55})))
 }
 return grp
}
