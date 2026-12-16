import {circuitFor,panelName} from './circuits.js'
import {reinforcement} from './reinforcement.js'
import * as T from 'three'
import {globalId,categoryOf} from './element-info.js'
import {brepRegistry} from './brep-kernel.js'
import {effectivePriority,isCoreLayer} from './layer-joins.js'

export function decode(s){
 const data=atob(s),arr=new Uint8Array(data.length)
 for(let i=0;i<data.length;i++)arr[i]=data.charCodeAt(i)
 return arr
}
export function ifcPart(e,s,y){
 const group=new T.Group()
 group.position.set(e.a[0],y,e.a[1]);group.userData.id=e.id
 for(const shape of e.mesh){
 const geo=new T.BufferGeometry(),pts=new Float32Array(decode(shape.xyz).buffer)
 geo.setAttribute('position',new T.BufferAttribute(pts,3))
 geo.setIndex(new T.BufferAttribute(new Uint32Array(decode(shape.index).buffer),1))
 geo.computeVertexNormals()
 const colors=new Float32Array(pts.length)
 for(let j=0;j<colors.length;j+=3)colors.set(shape.color,j)
 geo.setAttribute('color',new T.BufferAttribute(colors,3))
 const ghost=s.style==='Rayos X'
 const opacity=ghost?.12:shape.alpha||1
 const fig=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,transparent:opacity<1,opacity,depthWrite:opacity===1,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1}))
 fig.visible=s.style!=='Estructura alámbrica';group.add(fig)
 if(s.style!=='Sombreado'){
 const lines=new T.EdgesGeometry(geo,26)
 lines.setAttribute('color',new T.BufferAttribute(new Float32Array(lines.attributes.position.count*3).fill(.04),3))
 group.add(new T.LineSegments(lines,new T.LineBasicMaterial({vertexColors:true,transparent:ghost,opacity:ghost?.33:1})))
 }
 }
 return group
}

const classes={panel:'ELECTRICDISTRIBUTIONBOARD',device:'OUTLET',wall:'WALL',floor:'SLAB',roof:'ROOF',column:'COLUMN',beam:'BEAM',door:'DOOR',window:'WINDOW',glass:'CURTAINWALL',rail:'RAILING',stairs:'STAIR',ramp:'RAMP',footing:'FOOTING',pipe:'PIPESEGMENT',duct:'DUCTSEGMENT',cable:'CABLESEGMENT',tray:'CABLECARRIERSEGMENT',light:'LIGHTFIXTURE',table:'FURNITURE',sofa:'FURNITURE',compound:'FURNITURE'}
const guid=()=>{
 const codes='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$'
 return Array.from(crypto.getRandomValues(new Uint8Array(22)),(n,i)=>codes[n%(i?64:4)]).join('')
}
const string=v=>"'"+String(v).replaceAll("'","''").replaceAll('\\','\\\\').replace(/[^\x20-\x7e]/g,c=>'\\X2\\'+c.charCodeAt(0).toString(16).toUpperCase().padStart(4,'0')+'\\X0\\')+"'"
const value=n=>Number(n).toFixed(6)
export function writeIFC(d,world,schema='IFC4'){
 const rows=[],put=s=>{const key='#'+(rows.length+1);rows.push(key+'='+s+';');return key}
 const root=()=>string(guid())+',$,'
 const point=put('IFCCARTESIANPOINT((0.,0.,0.))'),axis=put('IFCAXIS2PLACEMENT3D('+point+',$,$)'),origin=put('IFCLOCALPLACEMENT($,'+axis+')')
 const context=put("IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-5,"+axis+",$)")
 const metres=put('IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)'),units=put('IFCUNITASSIGNMENT(('+metres+'))')
 if(d.coords?.epsg){
  const c=d.coords,angle=(c.trueNorth||0)*Math.PI/180
  const crs=put('IFCPROJECTEDCRS('+string(c.epsg)+',$,$,$,$,$,'+metres+')')
  put('IFCMAPCONVERSION('+[context,crs,value(c.e||0),value(c.n||0),value(c.elev||0),Math.cos(angle).toFixed(12),Math.sin(angle).toFixed(12),'1.'].join(',')+')')
 }
 const project=put('IFCPROJECT('+root()+string(d.name)+',$,$,$,$,('+context+'),'+units+')')
 const site=put("IFCSITE("+root()+"'Site',$,$,"+origin+",$,$,.ELEMENT.,$,$,$,$,$)")
 const building=put('IFCBUILDING('+root()+string(d.name)+',$,$,'+origin+',$,$,.ELEMENT.,$,$,$)')
 const levels=d.levels.map(l=>put('IFCBUILDINGSTOREY('+root()+string(l.name)+',$,$,'+origin+',$,$,.ELEMENT.,'+value(l.y)+')'))
 for(const [a,b] of [[project,site],[site,building],[building,levels.join(',')]])put('IFCRELAGGREGATES('+root()+'$,$,'+a+',('+b+'))')
 const styles=new Map()
 function styleOf(obj){
 const rgb=obj.geometry.attributes.color
  ?new T.Color().fromBufferAttribute(obj.geometry.attributes.color,0).convertLinearToSRGB()
  :(obj.material?.color?obj.material.color.clone().convertLinearToSRGB():new T.Color('#cccccc'))
 const transparency=obj.material.opacity<1?0.34:0
 const key=rgb.toArray().map(value).join(',')+transparency
 if(!styles.has(key)){
 const colour=put('IFCCOLOURRGB($,'+rgb.toArray().map(v=>value(Math.min(1,Math.max(0,v)))).join(',')+')')
 const shading=put('IFCSURFACESTYLESHADING('+colour+','+value(transparency)+')')
 styles.set(key,put('IFCSURFACESTYLE($,.BOTH.,('+shading+'))'))
 }
 return styles.get(key)
 }
 const typeGroups=new Map(),classRefs=new Map()
 function pset(name,fields){
  const fieldsIds=fields.map(({key,value:v,type})=>{
   const kind=['IFCTEXT','IFCLABEL','IFCIDENTIFIER'].includes(type)?type:'IFCTEXT'
   const prop=typeof v==='number'?'IFCREAL('+value(v)+')':typeof v==='boolean'?'IFCBOOLEAN('+(v?'.T.':'.F.')+')':kind+'('+string(v)+')'
   return put('IFCPROPERTYSINGLEVALUE('+string(key)+',$,'+prop+',$)')
  })
  return put('IFCPROPERTYSET('+root()+string(name)+',$,('+fieldsIds.join(',')+'))')
 }
 const byLevel=levels.map(()=>[]),p=new T.Vector3(),items=new Map(d.items.map(e=>[e.id,e]))
 world.updateMatrixWorld(true)
 for(const group of world.children){
 const e=items.get(group.userData.id)
 if(!e||['ifcRef','room','pipePlace','placeholder'].includes(e.k))continue
 const parts=[]
 const meshes=[];group.traverse(o=>{if(o.isMesh&&!o.userData.bars)meshes.push(o)})
 for(const obj of meshes){
  const positions=obj.geometry.attributes.position,index=obj.geometry.index
  const points=[],triangles=[],lookup=new Map()
  const instCount=obj.isInstancedMesh?obj.count:1
  const m4=new T.Matrix4(),worldM=new T.Matrix4()
  for(let inst=0;inst<instCount;inst++){
   if(obj.isInstancedMesh){obj.getMatrixAt(inst,m4);worldM.multiplyMatrices(obj.matrixWorld,m4)}
   else worldM.copy(obj.matrixWorld)
   for(let i=0;i<(index?.count||positions.count);i+=3){
    const f=[]
    for(let j=i;j<i+3;j++){
     p.fromBufferAttribute(positions,index?index.getX(j):j).applyMatrix4(worldM)
     const key='('+[p.x,-p.z,p.y].map(value).join(',')+')'
     if(!lookup.has(key)){points.push(key);lookup.set(key,points.length)}
     f.push(lookup.get(key))
    }
    if(new Set(f).size===3)triangles.push('('+f.join(',')+')')
   }
  }
  if(!triangles.length)continue
  const list=put('IFCCARTESIANPOINTLIST3D(('+points.join(',')+')'+(schema==='IFC4'?'':',$')+')')
  parts.push(put('IFCTRIANGULATEDFACESET('+list+',$,$,('+triangles.join(',')+'),$)'))
  put('IFCSTYLEDITEM('+parts.at(-1)+',('+styleOf(obj)+'),$)')
 }
 if(!parts.length)continue
 const shape=put("IFCSHAPEREPRESENTATION("+context+",'Body','Tessellation',("+parts.join(',')+"))")
 const definition=put('IFCPRODUCTDEFINITIONSHAPE($,$,('+shape+'))')
 const suffix=['door','window'].includes(e.k)?[value(e.h),value(e.w),'.NOTDEFINED.','.NOTDEFINED.','$'].join(','):'.NOTDEFINED.'
 const uid=globalId(d,e)
 const id=put('IFC'+(classes[e.k]||'BUILDINGELEMENTPROXY')+'('+string(uid)+',$,'+string(e.type)+',$,$,'+origin+','+definition+','+string(e.mark||e.id)+','+suffix+')')
 const map=new Map(),append=(set,key,v,type)=>{if(!map.has(set))map.set(set,[]);map.get(set).push({key,value:v,type})}
 for(const [system,code] of Object.entries(e.classification||{})){
  if(!code)continue
  if(!classRefs.has(system))classRefs.set(system,put('IFCCLASSIFICATION($,$,$,'+string(system)+',$,$,$)'))
  const ref=put('IFCCLASSIFICATIONREFERENCE($,'+string(code)+','+string(code)+','+classRefs.get(system)+',$,$)')
  put('IFCRELASSOCIATESCLASSIFICATION('+root()+'$,$,('+id+'),'+ref+')')
 }
 for(const p of e.ifcOverrides||[])append(p.set,p.key,p.value,p.type)
 for(const [key,v] of Object.entries(e.params||{}))append('GABI_Formulas',key,typeof v==='object'?JSON.stringify(v):v)
 const family=[]
 for(const p of d.parameters||[]){
  if(!p.categories.includes(e.k))continue
  const v=e.values?.[p.id],guid=p.guid||d.sharedParams?.find(a=>a.name===p.name)?.guid
  if(guid)append('GABI_GUID',p.name,guid)
  append('GABI_Ambito',p.name,p.shared?'Tipo':'Ejemplar')
  if(p.shared&&v!=null)family.push({key:p.name,value:v})
 }
 if(family.length){
  const cls=classes[e.k]||'BUILDINGELEMENTPROXY',key=JSON.stringify([cls,e.type,family])
  if(!typeGroups.has(key))typeGroups.set(key,{cls,name:e.type,family,products:[]})
  typeGroups.get(key).products.push(id)
 }
 for(const [name,props] of map){
  const ref=pset(name,props)
  put('IFCRELDEFINESBYPROPERTIES('+root()+'$,$,('+id+'),'+ref+')')
 }
 const layers=Object.fromEntries((e.layers||[]).map((l,i)=>['Capa'+(i+1),`${l.fn} · P${effectivePriority(l)} · ${isCoreLayer(l)?'Núcleo':'Envolvente'} · ${l.mat} · ${Math.round(l.t*1000)} mm`]))
 const circuit=circuitFor(d,e)
 const electric=circuit?{Circuito:circuit.name,Cuadro:panelName(items.get(circuit.panel)),Numero:circuit.slot,Polos:circuit.poles,Tension_V:circuit.voltage,Potencia_W:e.load}:e.k==='panel'?{Cuadro:panelName(e)}:{}
 const bm=brepRegistry.get(e.id)
 const brepProps=bm?{
  BRep_Manifold:bm.manifold?'TRUE':'FALSE',
  BRep_Euler:String(bm.eulerCharacteristic),
  BRep_Triangles:String(bm.triangleCount),
  BRep_VoidVolume_m3:String(bm.voidVolume),
  BRep_BooleanOps:bm.booleanHistory?.length?bm.booleanHistory.map(b=>`${b.op}:${b.reason}#${b.toolId}`).join(';'):undefined,
  BRep_CurveType:bm.curveMeta?.type
 }:{}
 const archExtra=e.k==='stairs'
  ?{Escalera_Trazado:e.stairShape||'Recta',Escalera_Giro:e.stairTurn||'Derecha',Escalera_Estructura:e.stairStringer||'Zancas laterales',Escalera_Balaustres:e.stairBalusters===false?'FALSE':'TRUE',Escalera_AnguloCaracol:e.stairShape==='Caracol'?String(e.spiralAngle||360):undefined}
  :e.k==='glass'
   ?{MuroCortina_Inclinacion_deg:e.slantedDeg?String(e.slantedDeg):undefined,MuroCortina_AnguloU_deg:e.gridAngleU?String(e.gridAngleU):undefined,MuroCortina_AnguloV_deg:e.gridAngleV?String(e.gridAngleV):undefined,MuroCortina_Patron:e.panelPattern,MuroCortina_PanelesH:e.panels?String(e.panels):undefined,MuroCortina_PanelesV:e.rows?String(e.rows):undefined}
   :{}
 const attributes=Object.entries({...electric,...brepProps,...archExtra,Id:e.id,Categoria:categoryOf(e).key,FaseCreacion:d.phases[e.created],FaseDerribo:d.phases[e.demolished],...layers,Material:e.mat,Sistema:e.system,Comentarios:e.notes,Marca:e.mark}).filter(([,v])=>v!==undefined&&v!=='').map(([key,v])=>put('IFCPROPERTYSINGLEVALUE('+string(key)+',$,IFCTEXT('+string(v)+'),$)'))
 for(const param of d.parameters||[]){
 const val=e.values?.[param.id]
 if(!param.categories.includes(e.k)||val===undefined||val==='')continue
 const prop=typeof val==='boolean'?'IFCBOOLEAN('+(val?'.T.':'.F.')+')':typeof val==='number'?'IFCREAL('+value(val)+')':'IFCTEXT('+string(val)+')'
 attributes.push(put('IFCPROPERTYSINGLEVALUE('+string(param.name)+',$,'+prop+',$)'))
 }
 const set=put("IFCPROPERTYSET("+root()+"'GABI',$,("+attributes.join(',')+"))")
 put('IFCRELDEFINESBYPROPERTIES('+root()+'$,$,('+id+'),'+set+')')
 // Phase VIII: Custom D.ifcMapping PropertySets!
 if(d.ifcMapping?.length){
  const byPset=new Map()
  for(const m of d.ifcMapping){
   const val=m.gabi==='Marca'?e.mark:m.gabi==='Comentarios'?e.notes:m.gabi==='Carbono'?d.materialMeta?.[e.mat]?.carbon:e.values?.[m.gabi]
   if(val===undefined||val==='')continue
   if(!byPset.has(m.pset))byPset.set(m.pset,[])
   byPset.get(m.pset).push(put('IFCPROPERTYSINGLEVALUE('+string(m.ifcProp||m.gabi)+',$,IFCTEXT('+string(val)+'),$)'))
  }
  for(const [psName,props] of byPset){
   const psId=put("IFCPROPERTYSET("+root()+string(psName)+',$,('+props.join(',')+'))')
   put('IFCRELDEFINESBYPROPERTIES('+root()+'$,$,('+id+'),'+psId+')')
  }
 }
 // Phase VIII: Official IFC4/4.3 IFCMATERIALLAYERSET for Compound Structures!
 if(e.layers?.length){
  const lIds=e.layers.map(l=>{
   const matId=put('IFCMATERIAL('+string(l.mat)+',$,$)')
   return put('IFCMATERIALLAYER('+matId+','+value(Math.max(0,l.t))+',$,'+string(l.fn)+',$,$,'+effectivePriority(l)+')')
  })
  const lsId=put('IFCMATERIALLAYERSET(('+lIds.join(',')+'),'+string(e.type)+',$)')
  put('IFCRELASSOCIATESMATERIAL('+root()+'$,$,('+id+'),'+lsId+')')
 }
 // Phase VIII: Official IFC4/4.3 IFCCLASSIFICATIONREFERENCE (Uniformat / Keynote)!
 if(e.assemblyCode||e.keynoteCode){
  const code=e.assemblyCode||e.keynoteCode
  const cref=put('IFCCLASSIFICATIONREFERENCE($,'+string(code)+','+string(code)+',$,$,$)')
  put('IFCRELASSOCIATESCLASSIFICATION('+root()+'$,$,('+id+'),'+cref+')')
 }
 if(bm&&bm.volumeNet>=0){
  const qtos=[
   put("IFCQUANTITYVOLUME('NetVolume',$,$,"+value(Math.max(0,bm.volumeNet))+",$)"),
   put("IFCQUANTITYVOLUME('GrossVolume',$,$,"+value(Math.max(0,bm.volumeGross))+",$)"),
   put("IFCQUANTITYAREA('NetArea',$,$,"+value(Math.max(0,bm.surfaceArea))+",$)")
  ]
  const qset=put("IFCELEMENTQUANTITY("+root()+"'Qto_BaseQuantities',$,'GABI B-Rep',("+qtos.join(',')+"))")
  put('IFCRELDEFINESBYPROPERTIES('+root()+'$,$,('+id+'),'+qset+')')
 }
 byLevel[e.l].push(id)
 if(e.bars){
 const {rad,bars}=reinforcement(d,e)
 const pointOf=coord=>{
 p.set(...coord).applyMatrix4(group.matrixWorld)
 return put('IFCCARTESIANPOINT(('+[p.x,-p.z,p.y].map(value).join(',')+'))')
 }
 const ids=[]
 for(const [index,bar] of bars.entries()){
 const line=put('IFCPOLYLINE(('+pointOf(bar.a)+','+pointOf(bar.b)+'))')
 const body=put('IFCSWEPTDISKSOLID('+line+','+value(rad)+',$,$,$)')
 const rep=put("IFCSHAPEREPRESENTATION("+context+",'Body','AdvancedSweptSolid',("+body+"))")
 const def=put('IFCPRODUCTDEFINITIONSHAPE($,$,('+rep+'))')
 const key='1'+d.ifcKey.slice(0,7)+e.id.toString(32).padStart(11,'0')+index.toString(32).padStart(3,'0')
 const idBar=put('IFCREINFORCINGBAR('+string(key)+',$,'+string('Barra '+e.bars.diameter+' mm')+',$,$,'+origin+','+def+','+string(e.id+'-'+(index+1))+',$,'+[value(2*rad),Number(Math.PI*rad**2).toFixed(10),value(bar.length),'.MAIN.','$'].join(',')+')')
 ids.push(idBar);byLevel[e.l].push(idBar)
 }
 const fields=Object.entries({Anfitrion:uid,IdAnfitrion:e.id,Categoria:'OST_Rebar',Regla:e.bars.layout,Recubrimiento_mm:e.bars.cover,Masa_kg_m:e.bars.mass}).map(([name,v])=>put('IFCPROPERTYSINGLEVALUE('+string(name)+',$,IFCTEXT('+string(v)+'),$)'))
 const params=put("IFCPROPERTYSET("+root()+"'GABI_Armadura',$,("+fields.join(',')+"))")
 put('IFCRELDEFINESBYPROPERTIES('+root()+'$,$,('+ids.join(',')+'),'+params+')')
 }
 }
 for(const {cls,name,family,products} of typeGroups.values()){
  const prop=pset('GABI_Tipo',family)
  const extra=cls==='DOOR'||cls==='WINDOW'?',.NOTDEFINED.,.F.,$':cls==='FURNITURE'?',.NOTDEFINED.':''
  const type=put('IFC'+cls+'TYPE('+root()+string(name)+',$,$,('+prop+'),$,$,$,.NOTDEFINED.'+extra+')')
  put('IFCRELDEFINESBYTYPE('+root()+'$,$,('+products.join(',')+'),'+type+')')
 }
 if(!byLevel.some(a=>a.length))throw Error('No hay elementos locales visibles para exportar.')
 byLevel.forEach((list,i)=>{if(list.length)put('IFCRELCONTAINEDINSPATIALSTRUCTURE('+root()+'$,$,('+list.join(',')+'),'+levels[i]+')')})
 return ["ISO-10303-21;","HEADER;","FILE_DESCRIPTION(('ViewDefinition [ReferenceView_V1.2]'),'2;1');","FILE_NAME("+string(d.name+'.ifc')+","+string(new Date().toISOString().slice(0,19))+",('GABI'),('GABI'),'GABI','GABI','');","FILE_SCHEMA(('"+schema+"'));","ENDSEC;","DATA;",...rows,"ENDSEC;","END-ISO-10303-21;"].join('\n')
}
