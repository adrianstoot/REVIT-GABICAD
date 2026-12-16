import {make,add,get,angle,height,len,kinds} from './model.js'
import {featureKey} from './solid-data.js'
import {roofLinkKey} from './solid-data.js'
import {architecturalRecipe,attachedProfile} from './architectural-solids.js'
import {terrainTIN} from './tin.js'
const origin=e=>[(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2]
export function evaluateFeature(recipe,files=false){
 if(typeof Worker==='undefined'||location.protocol==='file:')throw Error('Abre GABI en el servidor local para usar Open CASCADE.')
 return new Promise((resolve,reject)=>{
  const w=new Worker('./occt.js',{type:'module'})
  const done=(error,data)=>{clearTimeout(timer);w.terminate();if(error)reject(Error(error));else resolve(data)}
  const timer=setTimeout(()=>done('El cálculo OCCT superó el tiempo disponible.'),60000)
  w.onmessage=({data})=>done(data.error,data)
  w.onerror=()=>done('No se pudo cargar Open CASCADE.')
  w.postMessage({recipe,files})
 })
}
const mode=e=>kinds[e.k][2]
const orientation=e=>mode(e)==='rect'?0:angle(e)

export function localBase(d,e){
 if(!e?.b||!['wall','beam','mass','site','floor','roof','ceiling'].includes(e.k)||e.curve||e.faceShell||e.bars||e.cutBy?.length||e.slantedDeg||e.steelProfile||e.massForm||e.poly?.length)throw Error('Selecciona un volumen prismático compatible, sin armaduras, recortes ni perfil de acero.')
 if(e.occt?.recipe)return structuredClone(e.occt.recipe)
 if(e.occt||e.topoPoints?.length||e.k==='roof'&&e.roofStyle&&e.roofStyle!=='Plana')throw Error('No se puede sustituir el contorno previo por un prisma.')
 const rect=mode(e)==='rect',x=(rect?Math.abs(e.b[0]-e.a[0]):len(e))/2,z=(rect?Math.abs(e.b[1]-e.a[1]):e.w)/2
 let res={op:'box',a:[-x,-z,0],b:[x,z,e.h]}
 for(const o of d.items.filter(t=>t.host===e.id)){
  if(!['opening','door','window'].includes(o.k))throw Error('Alojamiento no compatible.')
  res={op:'cut',base:res,tool:{op:'box',a:[o.t-x-o.w/2,-z-.01,o.off],b:[o.t-x+o.w/2,z+.01,o.off+o.h]}}
 }
 return res
}
export function featureOperation(d,e,args){
 if(e.pin)throw Error('El anfitrión está fijado.')
 const base=localBase(d,e),op=args.op
 if(op==='fillet'||op==='chamfer'){
  if(!Number.isFinite(args.radius)||args.radius<=0||args.axis&& !['X','Y','Z'].includes(args.axis))throw Error('Comprueba el radio y el eje de las aristas.')
  return {op,base,radius:args.radius,axis:args.axis}
 }
 if(op==='sweep'||op==='blend'||op==='loft'){
  const tool=op==='sweep'?{op,section:args.section,path:args.path}:{op,sections:args.sections}
  return {op:args.void?'cut':'join',base,tool}
 }
 if(!['cut','switch','join','intersect'].includes(op))throw Error('Operación no válida.')
 const other=get(d,Number(args.toolId))
 if(!other||other===e)throw Error('Selecciona otro sólido para la operación.')
 const operand=localBase(d,other),[x,z]=origin(e),[u,v]=origin(other),a=orientation(e),cos=Math.cos(a),sin=Math.sin(a)
 const tool={op:'transform',angle:(orientation(other)-a)*180/Math.PI,offset:[(u-x)*cos+(v-z)*sin,(v-z)*cos-(u-x)*sin,height(d,other)-height(d,e)],base:operand}
 return {op,base,tool}
}
function surface(target,args){
 const pts=args.points??target.topoPoints??[[target.a[0],target.a[1]],[target.b[0],target.a[1]],target.b,[target.a[0],target.b[1]]].map(([x,z])=>[x,z,target.off+target.h])
 if(pts.length>3000)throw Error('El cálculo B-Rep interactivo admite hasta 3.000 vértices. Divide el levantamiento en zonas.')
 const tin=terrainTIN(pts)
 const grades=[...(args.reset?[]:target.grades||[])]
 if(args.grade)grades.push(args.grade)
 const base=args.base??Math.min(target.off,tin.min-.01,...grades.map(g=>g.elevation-.1))
 if(target.k!=='site'&&base!==target.off)throw Error('Las cotas deben quedar por encima de la cara inferior del elemento.')
 const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1])
 const a=[Math.min(...xs),Math.min(...zs)],b=[Math.max(...xs),Math.max(...zs)]
 const [x,z]=origin({a,b})
 if(target.k!=='site'&&(![a,b].every((p,i)=>p.every((v,j)=>Math.abs(v-(i?Math.max:Math.min)(target.a[j],target.b[j]))<1e-6))||Math.abs(tin.area-(b[0]-a[0])*(b[1]-a[1]))>1e-5))throw Error('Conserva las cuatro esquinas de la cubierta o forjado.')
 const patch={a,b,off:base,h:Math.max(tin.max,...grades.filter(g=>g.mode!=='excavate').map(g=>g.elevation))-base,topoPoints:pts,grades}
 const recipe={op:'terrain',base:0,points:pts.map(([u,v,h])=>[u-x,v-z,h-base]),grades:grades.map(g=>({...g,elevation:g.elevation-base,footprint:g.footprint?.map(([u,v])=>[u-x,v-z])}))}
 return {recipe,patch}
}
export async function planFeature(d,target,args){
 if(target.pin||target.k==='ifcRef')throw Error('Elemento bloqueado o vinculado.')
 const stamp=JSON.stringify([d.items,d.levels])
 const isSurface=args.op==='surface'
 if(isSurface&&(!['floor','site','roof'].includes(target.k)||target.poly?.length||target.faceShell||target.cutBy?.length||target.occt&&target.occt.recipe?.op!=='terrain'))throw Error('Se requiere una cubierta, suelo o terreno sin otros recortes.')
 const {recipe,patch}=['stack','pitch'].includes(args.op)?architecturalRecipe(d,target,args):isSurface?surface(target,args):{recipe:featureOperation(d,target,args),patch:{}}
 const {positions,indices,volume,gross,earthwork,trianglesTIN,area,surface:surfaceArea,facets,step,svg,hidden}=await evaluateFeature(recipe,args.files)
 const updated={...target,...patch}
 if(isSurface&&target.k==='site'){
  const [x,z]=origin(updated)
  patch.earthwork={...earthwork,regions:earthwork.regions.map(r=>({...r,ring:r.ring.map(([u,v])=>[u+x,v+z]),elevation:r.elevation+updated.off}))}
 }
 patch.occt={positions,indices,volume,gross,recipe,trianglesTIN,area,surface:surfaceArea,facets,key:featureKey(d,updated)}
 const linked=target.id&&target.k==='roof'?d.items.filter(w=>w.attachRoofId===target.id):[]
 const links=linked.length?await planAbutments(d,linked,{...updated,occt:patch.occt}):null
 return {patch,step,svg,hidden,apply(doc){
  if(doc!==d||JSON.stringify([d.items,d.levels])!==stamp)throw Error('El proyecto cambió durante el cálculo. Recalcula antes de aplicar.')
  links?.apply(doc)
  Object.assign(target,patch)
  if(!target.id)add(doc,target)
  return target
 }}
}
export function newSite(points,l=0,base){
 const tin=terrainTIN(points)
 return make('site',l,{a:[0,0],b:[1,1],topoPoints:points,off:base??tin.min-.65,type:'Toposólido · Delaunay'})
}


async function computeAbutment(d,wall,roof){
 const recipe=attachedProfile(d,wall,roof)
 const {positions,indices,volume,gross,surface}=await evaluateFeature(recipe)
 const before=wall.occt?.recipe?.op==='abut'?wall.occt.before:wall.occt
 return {attachRoofId:roof.id,occt:{positions,indices,volume,gross,surface,recipe,before,key:featureKey(d,wall),roofKey:roofLinkKey(d,wall,roof)}}
}
export function unlinkRoof(wall){
 if(wall.occt?.recipe?.op==='abut'){
  if(wall.occt.before)wall.occt=wall.occt.before
  else delete wall.occt
 }
 delete wall.attachRoofId
}
export async function planAbutments(d,walls,roof){
 const stamp=JSON.stringify([d.items,d.levels])
 if(!walls.length||roof?.k!=='roof')throw Error('Selecciona muros y una cubierta.')
 const updates=[]
 for(const wall of walls)updates.push(await computeAbutment(d,wall,roof))
 return {updates,apply(doc){
  if(doc!==d||JSON.stringify([d.items,d.levels])!==stamp)throw Error('El proyecto cambió durante el enlace.')
  walls.forEach((wall,i)=>Object.assign(wall,updates[i]))
 }}
}

