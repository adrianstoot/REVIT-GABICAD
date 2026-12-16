// Distances in metres. X and Z on plan, Y vertical. Hosted openings use local distances along the wall.
import {normalizeCircuits} from './circuits.js'
import {reinforcement,validateBar} from './reinforcement.js'
import {normalizePhases} from './phases.js'
import {sizeOf} from './layers.js'
import {compileFamily} from './formulas.js'
import {equipment,domain,serviceMat,installations,systemNames} from './services.js'
import {wallCurveLength,evalWallCurveByDist,projectOntoWallCurve} from './nurbs-math.js'
export const kinds={...equipment,
ifcRef:['Referencia IFC','Referencia IFC','point',1,1],
shaft:['Huecos verticales','Hueco rectangular','rect',0,6.6,-.3],
byface:['Huecos','Hueco por cara','rect',0,.6,2.9],
dormer:['Huecos','Buhardilla','rect',0,1.4,3],
compound:['Modelos genéricos','Familia paramétrica','point',1,.75],
wall:['Muros','Muro básico','line',.2,3],
glass:['Muros cortina','Cristalera exterior','line',.11,3],
sweep:['Muros','Barrido de muro','line',.12,.22,.05],
revealWall:['Muros','Telar de muro','line',.04,.06,1.2],
part:['Piezas','Pieza de capa','line',.1,3,0],
door:['Puertas','Puerta abatible','host',.9,2.1],
window:['Ventanas','Ventana fija','host',1.5,1.3,.9],
opening:['Huecos','Hueco rectangular','host',1,2.1],
column:['Pilares','Pilar rectangular','point',.3,3],
beam:['Vigas','Viga rectangular','line',.25,.4,2.6],
brace:['Armazón estructural','Tornapunta diagonal','line',.16,.16,0],
basewall:['Cimentación estructural','Zapata corrida de muro','line',.65,.35,-.35],
footing:['Cimentación','Zapata aislada','point',1,.4,-.65],
floor:['Suelos','Forjado de hormigón','rect',0,.25,-.25],
slabEdge:['Suelos','Borde de losa engrosado','line',.35,.45,-.45],
ceiling:['Techos','Techo continuo','rect',0,.1,2.8],
roof:['Cubiertas','Cubierta plana','rect',0,.28,3],
roofExtrude:['Cubiertas','Cubierta por extrusión','line',4,.35,3],
soffit:['Cubiertas','Cielo raso de cubierta','rect',0,.06,2.92],
fascia:['Cubiertas','Imposta de cubierta','line',.04,.24,2.96],
gutter:['Cubiertas','Canalón de cubierta','line',.14,.12,2.92],
rail:['Barandillas','Pasamanos continuo','line',.05,1.05],
stairs:['Escaleras','Tramo recto','line',1.35,3.3],
ramp:['Rampas','Rampa recta','line',1.5,1],
mass:['Masas','Volumen rectangular','rect',0,3],
site:['Sólidos topográficos','Terreno vegetal','rect',0,.45,-.75],
subdivide:['Sólidos topográficos','Subdivisión de terreno','rect',0,.08,-.3],
parking:['Aparcamiento','Plaza 2,50 × 5,00 m','point',2.5,.04,0],
propertyLine:['Emplazamiento','Línea de propiedad','line',.03,.03,0],
pool:['Piscinas','Vaso rectangular','rect',0,.2,-.18],
tree:['Vegetación','Árbol de hoja caduca','point',3.3,5,-.3],
plant:['Jardineras','Jardinera lineal','line',.65,.64],
sofa:['Mobiliario','Sofá modular','point',2.4,.78],
table:['Mesas','Mesa de comedor','point',1.85,.78],
duct:['Conductos','Conducto rectangular','line',.4,.3,2.45],
pipe:['Tuberías','Tubo de cobre','line',.09,.09,2.5],
cable:['Cables','Cable de alimentación','line',.04,.04,2.6],
tray:['Bandejas de cables','Bandeja metálica','line',.25,.08,2.4],
light:['Luminarias','Panel LED','point',.6,.06,2.74],
sanitary:['Aparatos sanitarios','Inodoro suspendido','point',.42,.78,0],
riser:['Conductos','Montante vertical MEP','point',.25,3.3,0],
truss:['Celosías','Cercha Warren','line',.12,1.3,3],
joint:['Conexiones estructurales','Conexión de acero','point',.42,.38,0],
bolts:['Conexiones estructurales','Tornillos M20 8.8','point',.24,.08,0],
anchor:['Conexiones estructurales','Anclajes M24','point',.32,.35,-.25],
holes:['Conexiones estructurales','Agujeros Ø22','point',.2,.04,0],
shear:['Conexiones estructurales','Conectores Nelson','line',.04,.12,2.95],
weld:['Conexiones estructurales','Soldadura en ángulo','line',.02,.02,2.6],
steelCut:['Conexiones estructurales','Corte paramétrico','point',.2,.2,0],
rebarPath:['Armadura estructural','Armadura por camino','line',.016,.016,.05],
rebarMorph:['Armadura estructural','Armadura adaptada 3D','line',.016,.016,.05],
mesh:['Refuerzo de mallazo estructural','Área de mallazo #150×150','rect',0,.02,.04],
meshSheet:['Refuerzo de mallazo estructural','Lámina de mallazo 2400×6000','rect',0,.02,.04],
preMount:['Piezas de montaje','Anclaje de izado prefabricado','point',.14,.22,2.8],
member:['Miembros analíticos','Miembro analítico','line',.05,.05,3],
anaPanel:['Paneles analíticos','Panel analítico','rect',0,.04,0],
anaLink:['Vínculos analíticos','Vínculo analítico rígido','line',.04,.04,3],
boundary:['Condiciones de contorno','Apoyo fijo','point',.35,.25,0],
loads:['Cargas estructurales','Carga estructural','line',.12,.8,3],
pathTravel:['Líneas de camino de recorrido','Camino de recorrido','line',.04,.04,0],
decal:['Modelos genéricos','Estampado 3D','point',1.6,1.1,1.2],
cloud:['Nubes de puntos','Nube de puntos LiDAR','point',1,1,0],
scope:['Cajas de referencia','Caja de referencia','rect',0,7,-.5],
line:['Líneas de modelo','Línea','line',.016,.016],
grid:['Rejillas','Eje','line',.01,.01],
ref:['Planos de referencia','Referencia','line',.01,.01],
dim:['Cotas','Alineada','line',.01,.01],
angular:['Cotas','Cota angular','line',.01,.01],
radial:['Cotas','Cota radial','line',.01,.01],
diameter:['Cotas','Cota de diámetro','line',.01,.01],
arc:['Cotas','Longitud de arco','line',.01,.01],
spot:['Cotas de elevación','Cota de elevación','point',.01,.01],
coordinate:['Cotas de coordenadas','Coordenadas de punto','point',.01,.01],
slope:['Cotas de pendiente','Cota de pendiente','line',.01,.01],
text:['Notas de texto','Texto 2,5 mm','point',.01,.01],
room:['Habitaciones','Habitación','rect',0,3],
detail:['Líneas de detalle','Línea fina','line',.01,.01],
region:['Elementos de detalle','Región rellenada','rect',0,.01],
revision:['Nubes de revisión','Nube de revisión','rect',0,.01],
insulation:['Elementos de detalle','Aislamiento térmico','line',.12,.01],
refTag:['Referencia de vista','Referencia de vista','point',.01,.01],
tread:['Números de huella','Número de huella','point',.01,.01],
keynote:['Etiquetas de nota clave','Nota clave','point',.01,.01],
legend:['Leyendas de relleno de color','Leyenda de color','point',.01,.01],
symbol:['Anotaciones genéricas','Símbolo de anotación','point',.8,.01],
span:['Símbolo de dirección de luz','Dirección de luz','point',1.2,.01],
beamAnno:['Etiquetas de armazón estructural','Anotación de viga','point',.01,.01],
stairPath:['Caminos de escalera','Camino de escalera','point',.01,.01],
siteLabel:['Etiquetas de curva de nivel','Etiqueta de curvas de nivel','line',.01,.01],
matchline:['Línea coincidente','Línea coincidente','line',.05,.01],
callout:['Vistas','Llamada','rect',0,.01],
rasterRef:['Imágenes ráster','Imagen / PDF','rect',0,.01],
dwfMarkup:['Marcas de revisión','Marca DWF','rect',0,.01]
}
export const materials={'Aislamiento':'#efd57d','Mortero':'#aca99f','Enlucido blanco':'#faf9f5','Hormigón':'#c3c2bb','Hormigón blanco':'#e4e7eb','Grafito':'#424852','Vidrio':'#77b3ce','Vidrio blanco':'#dceaf4','Vidrio azulado':'#5da9d6','Roble':'#b48150','Cedro':'#b77344','Aluminio':'#78858c','Piedra':'#cabdaf','Agua':'#66c7da','Césped':'#aabc87','Vegetación':'#789558','Acero':'#8d98a1','Acero blanco':'#f1f4f8','Cobre':'#c25d3d','Azul':'#398ad2','Azul cobalto':'#1c386e','Trencadís azul':'#1e3e7a','Rojo':'#dc4538','Blanco':'#ffffff','Arena':'#e0d3bd','Ladrillo':'#ac624d'}
const defaults={wall:'Enlucido blanco',glass:'Vidrio',door:'Roble',window:'Vidrio',floor:'Hormigón',roof:'Enlucido blanco',column:'Enlucido blanco',pool:'Agua',rail:'Grafito',tree:'Vegetación',site:'Césped',beam:'Grafito',brace:'Acero',basewall:'Hormigón',pipe:'Cobre',duct:'Azul',cable:'Rojo',table:'Roble',sofa:'Arena',light:'Blanco',plant:'Vegetación',truss:'Acero',joint:'Acero',bolts:'Acero',anchor:'Acero',holes:'Acero',shear:'Acero',weld:'Acero',steelCut:'Acero',rebarPath:'Acero',rebarMorph:'Acero',mesh:'Acero',meshSheet:'Acero',preMount:'Acero',member:'Azul',anaPanel:'Azul',anaLink:'Rojo',boundary:'Rojo',loads:'Rojo',sanitary:'Blanco',riser:'Azul',parking:'Grafito',subdivide:'Arena',propertyLine:'Rojo',sweep:'Piedra',revealWall:'Grafito',fascia:'Grafito',gutter:'Aluminio',soffit:'Enlucido blanco',slabEdge:'Hormigón',roofExtrude:'Enlucido blanco',dormer:'Enlucido blanco',byface:'Vidrio'}
export const annotation=k=>['grid','dim','angular','radial','diameter','arc','spot','coordinate','slope','text','room','detail','ref','region','revision','insulation','refTag','tread','keynote','legend','symbol','span','beamAnno','stairPath','siteLabel','matchline','callout','rasterRef','dwfMarkup'].includes(k)
export const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
export const len=e=>e.b?(e.curve?wallCurveLength(e):dist(e.a,e.b)):e.w
export const along=(e,t,d=0)=>{
 if(e.curve&&e.b){const s=evalWallCurveByDist(e,t);return [s.pt[0]+s.normal[0]*d,s.pt[1]+s.normal[1]*d]}
 let r=angle(e);return [e.a[0]+Math.cos(r)*t-Math.sin(r)*d,e.a[1]+Math.sin(r)*t+Math.cos(r)*d]
}
export const angle=e=>e.b?Math.atan2(e.b[1]-e.a[1],e.b[0]-e.a[0]):e.rot||0
export const project=(e,p)=>e.curve&&e.b?projectOntoWallCurve(e,p).arcLen:Math.max(0,Math.min(len(e),(p[0]-e.a[0])*Math.cos(angle(e))+(p[1]-e.a[1])*Math.sin(angle(e))))
export const make=(k,l=0,opts={})=>{let [cat,type,mode,w,h,off=0]=kinds[k];return {k,l,type,w,h,off,mat:defaults[k]||serviceMat(k)||'Hormigón',...(domain(k)?{system:systemNames[domain(k)][0],load:0}:{}),...opts}}
export const get=(d,id)=>d.items.find(i=>i.id===id)
export function add(d,e){e.id=++d.seq;d.items.push(e);return e}
export function fits(d,e){
 const host=get(d,e.host)
 return host?.k==='wall'&&e.t>=e.w/2-.0001&&e.t<=len(host)-e.w/2+.0001&&e.off>=0&&e.off+e.h<=host.h+.0001&&!d.items.some(o=>o.id!==e.id&&o.host===host.id&&!(o.demolished!=null&&o.demolished<=e.created||e.demolished!=null&&e.demolished<=o.created)&&Math.abs(o.t-e.t)<(o.w+e.w)/2-.0001)
}
import {updateFlights} from './stair-layout.js'
import {checkSolid} from './solid-data.js'
export function updateHosts(d){
 for(let e of d.items){
 if(e.topLevel!=null){
 if(!d.levels[e.topLevel])throw Error('Nivel superior no válido.')
 e.h=d.levels[e.topLevel].y+Number(e.topOffset||0)-d.levels[e.l].y-e.off
 if(!Number.isFinite(e.h)||e.h<=.001)throw Error('La coronación debe estar por encima de la base.')
 }
 }
 for(let e of d.items.filter(i=>i.wallHost)){
  const host=get(d,e.wallHost)
  if(!host){delete e.wallHost;continue}
  const off=e.wallOffset??(host.w/2+e.w/2)
  Object.assign(e,{a:along(host,0,off),b:along(host,len(host),off),l:host.l})
 }
 for(let e of d.items.filter(i=>i.host)){
 if(!fits(d,e))throw Error('El hueco queda fuera del muro o invade otra abertura.')
 const host=get(d,e.host)
 if(e.created<host.created||host.demolished!=null&&(e.created>host.demolished||(e.demolished??Infinity)>host.demolished))throw Error('Las fases del hueco deben estar comprendidas en las del anfitrión.')
 const rot=host.curve?(()=>{const s=evalWallCurveByDist(host,e.t);return Math.atan2(s.tangent[1],s.tangent[0])})():angle(host)
 Object.assign(e,{a:along(host,e.t),l:host.l,rot})
 }
}
export const height=(d,e)=>d.levels[e.l].y+e.off+(e.host?get(d,e.host).off:0)
export function bounds(d){
 let a=[Infinity,Infinity,Infinity],b=a.map(()=>-Infinity)
 for(let e of d.items){
 if(annotation(e.k)&&e.k!=='grid'&&d.items.length>20)continue
 let rad=e.k==='tree'?e.w/2:Math.min(e.w/2,1)
 for(let [x,z] of [e.a,e.b||e.a]){
 let y=height(d,e),extraH=e.divided?.fins?.enabled?(e.divided.fins.length||0):0
 a=[Math.min(a[0],x-rad),Math.min(a[1],y),Math.min(a[2],z-rad)]
 b=[Math.max(b[0],x+rad),Math.max(b[1],y+e.h+extraH),Math.max(b[2],z+rad)]
 }}
 return isFinite(a[0])?{a,b}:{a:[-8,0,-6],b:[8,3,6]}
}
export function blank(name='Proyecto1'){
 return {format:'GABI/1',ifcKey:crypto.randomUUID().slice(-12),name,seq:1000,levels:[{name:'Nivel 1',y:0},{name:'Nivel 2',y:3.3},{name:'Cubierta',y:6.6}],items:[],types:{},views:{},notes:[],info:{autor:'',direccion:'',numero:'001'},colors:{...materials}}
}
import {normalizeSheets} from './sheet-data.js'
export function validate(d){
 if(d?.format!=='GABI/1'||!Array.isArray(d.items)||!Array.isArray(d.levels)||!d.levels.length||d.levels.some(l=>!Number.isFinite(l.y)||typeof l.name!=='string')||!Number.isSafeInteger(d.seq)||d.items.length>50000)throw Error('El documento no es un proyecto GABI válido.')
 d.parameters??=[]
 if(!Array.isArray(d.parameters)||d.parameters.some(p=>!/^p[0-9]+$/.test(p.id)||typeof p.name!=='string'||!Array.isArray(p.categories)||!p.categories.every(k=>Object.hasOwn(kinds,k))))throw Error('Definición de parámetros no válida.')
 normalizePhases(d)
 let ids=new Set()
 const pt=p=>Array.isArray(p)&&p.length===2&&p.every(n=>isFinite(n)&&typeof n==='number'&&Math.abs(n)<1e6)
 for(let i of d.items){
 if(!Object.hasOwn(kinds,i.k)||!pt(i.a)||!Number.isInteger(i.l)||!d.levels[i.l]||!Number.isSafeInteger(i.id)||i.id>d.seq||ids.has(i.id)||![i.h,i.w,i.off].every(Number.isFinite)||i.h<=0||i.w<0||(['rect','line'].includes(kinds[i.k][2])&&(!pt(i.b)||len(i)<.001))||(kinds[i.k][2]==='host'&&(!i.host||!Number.isFinite(i.t))))throw Error('Geometría o nivel no válido.')
 if(i.id<=0||typeof i.mat!=='string'||typeof i.type!=='string'||(i.groupId!=null&&!Number.isSafeInteger(i.groupId))||(!['rect','point'].includes(kinds[i.k][2])&&i.w<=0)||i.rot!=null&&!Number.isFinite(i.rot))throw Error('Datos de elemento no válidos.')
 if(['pipe','flexPipe'].includes(i.k)&&(!(Number(i.slopePct??0)>=0&&Number(i.slopePct??0)<=100)||!(Number(i.fillPct??75)>0&&Number(i.fillPct??75)<=100)||!(Number(i.manningN??.011)>0&&Number(i.manningN??.011)<=1)))throw Error('Datos de pendiente, llenado o rugosidad incorrectos.')
 if(i.k==='ifcRef'&&(!Array.isArray(i.mesh)||!i.mesh.length||!Array.isArray(i.outline)||!i.outline.every(pt)||i.mesh.some(m=>typeof m.xyz!=='string'||typeof m.index!=='string'||!Array.isArray(m.color)||m.color.length!==3)))throw Error('Malla IFC no válida.')
 if(i.k==='compound')Object.assign(i,compileFamily(i.params,i.parts,i.lookupTables,i))
 if(i.tags!=null)for(const tag of Object.values(i.tags))if(!Number.isFinite(tag?.dx)||!Number.isFinite(tag?.dz))throw Error('Etiqueta no válida.')
 if(i.layers&&Math.abs(sizeOf(i.layers)-(i.k==='wall'?i.w:i.h))>.00001)throw Error('Use Editar montaje para cambiar el espesor de las capas.')
 ids.add(i.id)
 }
 if(!/^[a-f0-9]{12}$/.test(d.ifcKey))d.ifcKey=crypto.randomUUID().slice(-12)
 d.colors={...materials,...d.colors};d.families??=[];d.types??={};d.views??={};d.notes??=[];d.info??={}
 if(!Array.isArray(d.families)||!Array.isArray(d.notes)||!Array.isArray(d.links||[])||d.families.some(f=>!Object.hasOwn(kinds,f.k)||typeof f.type!=='string'))throw Error('Biblioteca no válida.')
 for(const f of d.families)if(f.k==='compound')Object.assign(f,compileFamily(f.params,f.parts,f.lookupTables,f))
 const filtersOk=rules=>Array.isArray(rules)&&rules.every(r=>r&&typeof r.field==='string'&&typeof r.category==='string'&&Number.isInteger(r.op)&&r.op>=0&&r.op<6&&typeof r.color==='string'&&/^#[a-f0-9]{6}$/i.test(r.color))
 if(d.templates!=null&&(!Array.isArray(d.templates)||d.templates.some(t=>!t||!Number.isSafeInteger(t.id)||!t.settings||typeof t.name!=='string'||!filtersOk(t.rules))))throw Error('Plantilla no válida.')
 if(Object.values(d.views).some(v=>!v||v.rules!=null&&!filtersOk(v.rules))||d.startView!=null&&typeof d.startView!=='string')throw Error('Configuración de vista no válida.')
 normalizeSheets(d)
 updateHosts(d)
 updateFlights(d)
 for(const e of d.items)if(e.occt)checkSolid(d,e)
 normalizeCircuits(d)
 if(d.barDefaults)validateBar(d.barDefaults)
 for(const i of d.items){
 if(i.cover!=null&&(!Number.isFinite(i.cover)||i.cover<0||i.cover>500))throw Error('Recubrimiento no válido.')
 if(i.bars)reinforcement(d,i)
 }
 return d
}
export function demo(){
 const d=blank('Casa del Lago')
 let l=0
 function seg(k,x,z,u,v,opts={}){return add(d,make(k,l,{a:[x,z],b:[u,v],...opts}))}
 function pt(k,x,z,opts={}){return add(d,make(k,l,{a:[x,z],...opts}))}
 const wall=(...a)=>seg('wall',...a),glass=(...a)=>seg('glass',...a),slab=(...a)=>seg('floor',...a),rail=(...a)=>seg('rail',...a)
 function hole(w,t,b,h=2.55,off=.12,k='window'){add(d,make(k,l,{host:w.id,t,w:b,h,off,a:along(w,t),rot:angle(w)}))}
 const door=(w,t,b=.93)=>hole(w,t,b,2.35,0,'door')
 const wood={mat:'Cedro',type:'Revestimiento de cedro'},stone={mat:'Piedra',type:'Mampostería de piedra'},white={mat:'Enlucido blanco'},dark={mat:'Grafito'}
 // Landscape, paved terrace and steps down to the garden
 seg('site',-11.4,-7.7,11.4,8.5)
 slab(-8.85,-5.3,8.95,6.6,{h:.29,off:-.30,mat:'Arena',type:'Terraza · Losas'})
 slab(-8.85,6.6,-2.05,6.95,{h:.15,off:-.3,mat:'Piedra'})
 slab(-2.05,6.6,8.95,6.95,{h:.15,off:-.3,mat:'Piedra'})
 seg('shaft',-.55,4.35,8.35,6.49,{off:-.28,h:.38,type:'Hueco piscina'})
 seg('pool',-.55,4.35,8.35,6.49,{off:-.25,h:.24})
 for(let i=0;i<5;i++)slab(9.05,-2.3+i*1.35,10.38,-1.11+i*1.35,{h:.07,off:-.3,type:'Losa de jardín'})
 for(let [x,z,h] of [[-9.75,-1.4,4.3],[-9.8,5.25,4.3],[9.22,-5.55,5.25],[-7,-6.25,3.8]])pt('tree',x,z,{h,w:h*.53})
 seg('plant',-8.55,6.16,-5.05,6.16,{h:.55})
 seg('plant',8.55,-4.8,8.55,1.1,{h:.61})
 slab(-8,-4.5,8,3.45,{h:.30,off:-.30})
 // Ground floor
 for(let i=0;i<2;i++){
 l=i
 let w=wall(-7.9,-4.4,7.9,-4.4)
 for(let x of [2.4,6.4,10.4,13.7])hole(w,x,2.45,1.45,.92)
 w=wall(-7.9,-4.4,-7.9,3.4,stone);hole(w,3.7,4.3,1.5,.9)
 w=wall(-2.3,-4.3,-2.3,1.35,{w:.13})
 w=wall(2.15,-4.3,2.15,1.35,{w:.13});door(w,3.6)
 w=wall(-7.8,-1.55,-2.36,-1.55,{w:.13});door(w,4.53)
 w=wall(2.21,-1.55,7.8,-1.55,{w:.13});door(w,1.04)
 door(wall(-2.3,1.35,-2.3,3.4),1.04)
 wall(2.15,1.35,2.15,3.4)
 if(!i){
 wall(7.9,-4.4,7.9,-1.55,stone)
 glass(7.9,-1.55,7.9,3.35)
 glass(2.15,3.35,7.9,3.35)
 glass(-7.9,3.35,-2.3,3.35)
 wall(-2.3,3.35,-1.12,3.35,wood)
 w=wall(-1.12,2.85,2.15,2.85,dark);door(w,1.23,1.35)
 wall(-1.12,2.85,-1.12,3.35,wood)
 for(let x of [-7.88,-2.3,2.15,7.89])pt('column',x,3.96,{w:.18,...dark})
 seg('stairs',-1.6,1.28,-1.6,-3.41,{w:1.12})
 pt('sofa',-6.1,.07);pt('table',-5.8,1.6,{w:1.4,h:.5})
 pt('table',5.05,.8,{w:2.5})
 }else{
 wall(7.9,-4.4,7.9,-.85,wood)
 glass(7.9,-.85,7.9,3.35)
 glass(2.15,3.35,7.9,3.35)
 w=wall(-7.9,3.4,-2.3,3.4);hole(w,2.7,4.55,2.5,.1)
 wall(-2.3,3.4,-2.3,4.18,wood)
 wall(-2.3,4.18,.48,4.18,wood)
 wall(.48,4.18,.48,3.4,wood)
 glass(.48,3.35,2.15,3.35)
 wall(-7.9,3.4,-7.9,4.23)
 wall(7.9,3.4,7.9,4.32)
 rail(-7.8,4.1,-2.4,4.1)
 rail(.55,4.21,7.82,4.21)
 seg('plant',-7.49,3.84,-5.35,3.84,{w:.44,h:.43})
 }
 for(let [name,a,b] of [['Salón',[-7.8,-1.49],[-2.37,3.26]],['Comedor',[2.22,-1.49],[7.8,3.26]],['Estudio',[-7.8,-4.29],[-2.37,-1.62]],['Cocina',[2.22,-4.29],[7.8,-1.62]]])seg('room',...a,...b,{label:i?({'Salón':'Dormitorio 1','Comedor':'Dormitorio 2','Estudio':'Vestidor','Cocina':'Baño'})[name]:name})
 }
 // First floor slabs leave a stairwell
 slab(-8.25,-4.65,-2.2,4.49,white);slab(-1,-4.65,8.25,4.49,white)
 slab(-2.2,-4.65,-1,-3.65,white);slab(-2.2,.6,-1,4.49,white)
 for(let e of d.items.filter(e=>e.k==='floor'&&e.l===1)){e.h=.30;e.off=-.30}
 seg('roof',-8.27,-4.7,8.27,4.53,{h:.35,type:'Cubierta plana · Pretil'})
 // Raised glazed stair lantern
 l=2
 for(let [x,z,u,v] of [[-2.25,-3.9,-.87,-3.9],[-2.25,.1,-.87,.1],[-2.25,-3.9,-2.25,.1],[-.87,-3.9,-.87,.1]])glass(x,z,u,v,{off:.05,h:.49})
 seg('roof',-2.36,-4.01,-.76,.21,{off:.54,h:.12,...dark})
 seg('shaft',-2.18,-3.83,-.94,.03,{off:-.36,h:.48,type:'Hueco lucernario'})
 l=0
 for(let [x,s] of [[-7.9,'1'],[-2.3,'2'],[2.15,'3'],[7.9,'4']])seg('grid',x,-6.5,x,5.55,{label:s})
 for(let [z,s] of [[-4.4,'A'],[-1.55,'B'],[3.35,'C']])seg('grid',-9.85,z,9.7,z,{label:s})
 for(let i=0;i<2;i++){
 l=i
 for(let [x,u] of [[-7.9,-2.3],[-2.3,2.15],[2.15,7.9]])seg('dim',x,-5.28,u,-5.28)
 seg('dim',-7.9,-5.9,7.9,-5.9)
 seg('dim',-8.85,-4.4,-8.85,3.35)
 }
 for(let e of d.items.filter(e=>['wall','glass','column'].includes(e.k)&&e.l<2&&e.h===3)){e.topLevel=e.l+1;e.topOffset=-.3}
 d.selectionSets=[{name:'Muros planta baja',ids:d.items.filter(e=>e.k==='wall'&&e.l===0).slice(0,4).map(e=>e.id)}]
 installations(d,add,make);return validate(d)
}

// Subtract vertical rectangular shafts from horizontal layers, preserving watertight boxes.
export function slabPieces(d,e){
 const L=Math.abs(e.b[0]-e.a[0]),W=Math.abs(e.b[1]-e.a[1]),X=(e.b[0]+e.a[0])/2,Z=(e.b[1]+e.a[1])/2,Y=height(d,e)
 let pieces=[[-L/2,-W/2,L/2,W/2]]
 for(const j of d.items){
 if(!['shaft','byface','dormer'].includes(j.k)||height(d,j)+j.h<=Y+.0001||height(d,j)>=Y+e.h-.0001)continue
 const a=[Math.min(j.a[0],j.b[0])-X,Math.min(j.a[1],j.b[1])-Z],b=[Math.max(j.a[0],j.b[0])-X,Math.max(j.a[1],j.b[1])-Z]
 pieces=pieces.flatMap(([l,t,r,f])=>{
 const x=Math.max(l,a[0]),u=Math.min(r,b[0]),y=Math.max(t,a[1]),v=Math.min(f,b[1])
 if(x>=u||y>=v)return [[l,t,r,f]]
 return [[l,t,x,f],[u,t,r,f],[x,t,u,y],[x,v,u,f]].filter(([l,t,r,f])=>r-l>.000001&&f-t>.000001)
 })
 }
 return pieces
}
