import {makePolygon,makeSolid,makeLine,assembleWire,basicFaceExtrusion,makeCylinder,makeBox,loft,genericSweep,Vector,measureVolume,drawProjection,exportSTEP} from 'replicad'
import {roofEnvelope} from './architectural-solids.js'
import {terrainTIN,earthworks,tinVolume} from './tin.js'
// Recipes use plan X, Z and vertical elevation. OCCT is right handed, Z up.
const local=([x,z,y])=>[x,-z,y]
const face=pts=>makePolygon(pts.map(local))
const extrusion=(pts,vec)=>basicFaceExtrusion(face(pts),new Vector(local(vec)))
const prism=(poly,lo,hi)=>extrusion(poly.map(([x,z])=>[x,z,lo]),[0,0,hi-lo])
function assertVolume(expected,actual){
 if(!Number.isFinite(actual)||Math.abs(expected-actual)>Math.max(.000001,Math.abs(expected)*1e-6))throw Error('El volumen de OCCT no concuerda con la integración de triángulos. Se canceló el cambio.')
}
function terrain(recipe){
 const {points,grades=[],base}=recipe,tin=terrainTIN(points),gross=tinVolume(tin,base)
 const earthwork=earthworks(tin,grades)
 const lower=([x,z])=>[x,z,base],border=tin.boundary
 const faces=tin.faces.map(tri=>face([...tri].reverse()))
 faces.push(face(border.map(lower)))
 for(let i=0;i<border.length;i++){
  const p=border[i],q=border[(i+1)%border.length]
  faces.push(face([p,q,lower(q),lower(p)]))
 }
 let solid=makeSolid(faces)
 assertVolume(gross,measureVolume(solid))
 for(const {ring,elevation,mode,cut,fill} of earthwork.regions){
  if(elevation<=base+1e-5)throw Error('La plataforma está por debajo de la base del sólido.')
  if(cut>1e-9)solid=solid.cut(prism(ring,elevation,tin.max+1))
  if(mode==='grade'&&fill>1e-9)solid=solid.fuse(prism(ring,base,elevation))
 }
 assertVolume(gross+earthwork.net,measureVolume(solid))
 return {solid,gross,earthwork,area:tin.area,trianglesTIN:tin.faces.length}
}
function build(f,depth=0){
 if(!f||depth>32)throw Error('Historial de operaciones inválido.')
 const child=x=>build(x,depth+1).solid
 let solid,gross
 switch(f.op){
 case 'terrain':return terrain(f)
 case 'pitch':{
  const roof=roofEnvelope(f.ring,f.percent,f.holes,f.thickness)
  for(const facet of roof.facets){
   const part=extrusion(facet.top,[0,0,-f.thickness])
   solid=solid?solid.fuse(part):part
  }
  assertVolume(roof.gross,measureVolume(solid))
  for(const hole of f.holes)solid=solid.cut(prism(hole,-1,roof.rise+f.thickness+1))
  assertVolume(roof.volume,measureVolume(solid))
  return {solid,gross:roof.gross,facets:roof.facets,surface:roof.surface,area:roof.projected}
 }
 case 'abut':{
  const [,depth,z]=f.bands.at(-1)
  let prev=0
  for(const [h,w,n] of f.bands.slice(0,-1)){
   const box=makeBox(local([-f.length/2,n-w/2,prev]),local([f.length/2,n+w/2,prev+h]))
   solid=solid?solid.fuse(box):box
   prev+=h
  }
  const cap=1+Math.max(...f.parts.flat().map(p=>p[2]))
  const fence=makeBox(local([-f.length/2,z-depth/2,f.bottom]),local([f.length/2,z+depth/2,cap]))
  for(const points of f.parts){
   const part=extrusion(points,[0,0,-cap]).intersect(fence)
   solid=solid?solid.fuse(part):part
  }
  gross=measureVolume(solid)
  assertVolume(f.gross,gross)
  const w=Math.max(...f.bands.map(([,w,n])=>Math.abs(n)+w/2))+.1
  for(const [x,width,lo,H] of f.openings)solid=solid.cut(makeBox(local([x-width/2,-w,lo]),local([x+width/2,w,lo+H])))
  return {solid,gross,surface:f.surface}
 }
 case 'stack':{
  let h=0,expected=0
  const w=Math.max(...f.bands.map(([,w,n])=>Math.abs(n)+w/2))+.1
  for(const [rise,depth,z] of f.bands){
   const box=makeBox(local([-f.length/2,z-depth/2,h]),local([f.length/2,z+depth/2,h+rise]))
   solid=solid?solid.fuse(box):box
   h+=rise;expected+=rise*depth*f.length
  }
  gross=measureVolume(solid);assertVolume(expected,gross)
  for(const [x,width,lo,H] of f.openings){
   const cut=makeBox(local([x-width/2,-w,lo]),local([x+width/2,w,lo+H]))
   solid=solid.cut(cut)
  }
  return {solid,gross,surface:f.length*h-f.openings.reduce((n,[,width,,H])=>n+width*H,0)}
 }
 case 'box':solid=makeBox(local(f.a),local(f.b));break
 case 'cylinder':solid=makeCylinder(f.radius,f.height,local(f.origin));break
 case 'extrusion':solid=extrusion(f.section,f.vector);break
 case 'loft':case 'blend':solid=loft(f.sections.map(pts=>face(pts).outerWire()),{ruled:f.op==='loft'});break
 case 'sweep':{
  const path=f.path.map(local)
  const spine=assembleWire(path.slice(1).map((q,i)=>makeLine(path[i],q)))
  solid=genericSweep(face(f.section).outerWire(),spine,{transitionMode:'right'})
  break
 }
 case 'fillet':case 'chamfer':{
  const a=child(f.base)
  gross=measureVolume(a)
  if(!(f.radius>0))throw Error('Radio o distancia no válidos.')
  solid=a[f.op](f.radius,f.axis?finder=>finder.inDirection(f.axis):undefined)
  break
 }
 case 'transform':{
  solid=child(f.base)
  if(f.angle)solid=solid.rotate(-f.angle,[0,0,0],[0,0,1])
  solid=solid.translate(local(f.offset))
  break
 }
 case 'cut':case 'join':case 'intersect':case 'switch':{
  const a=child(f.base),b=child(f.tool)
  gross=measureVolume(f.op==='switch'?b:a)
  solid=f.op==='cut'?a.cut(b):f.op==='switch'?b.cut(a):f.op==='join'?a.fuse(b):a.intersect(b)
  if(f.op==='join')gross=measureVolume(solid)
  if(['switch','cut'].includes(f.op)&&Math.abs(measureVolume(solid)-gross)<1e-9&&!f.optional)throw Error('La herramienta no corta el sólido.')
  break
 }
 default:throw Error('Operación OCCT desconocida.')
 }
 const vol=measureVolume(solid)
 if(!Number.isFinite(vol)||vol<1e-9)throw Error('La operación no deja un volumen positivo.')
 return {solid,gross:gross??vol}
}
export function generateFeature({recipe,name='GABI',files=false}){
 const {solid,...props}=build(recipe)
 const {vertices,triangles}=solid.mesh({tolerance:.0001,angularTolerance:.09})
 const positions=[]
 for(let i=0;i<vertices.length;i+=3)positions.push(vertices[i],vertices[i+2],-vertices[i+1])
 const data={...props,volume:measureVolume(solid),positions,indices:Array.from(triangles)}
 if(files){
  data.step=exportSTEP([{shape:solid,name}],{modelUnit:'m',unit:'mm'})
  const p=drawProjection(solid,'front')
  data.svg=p.visible.toSVG(.22)
  data.hidden=p.hidden.toSVG(.12)
 }
 return data
}
