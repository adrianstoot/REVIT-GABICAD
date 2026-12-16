import * as T from 'three'
import {decode} from './ifc-geometry.js'
export {ifcPart,writeIFC} from './ifc-geometry.js'
import wasm from 'web-ifc/web-ifc.wasm'
import {IfcAPI,IFCRELDEFINESBYPROPERTIES,IFCRELDEFINESBYTYPE,IFCRELASSOCIATESCLASSIFICATION,IFCMAPCONVERSION} from 'web-ifc'


let engine
async function start(){
 const api=new IfcAPI()
 const url=URL.createObjectURL(new Blob([decode(wasm.split(',')[1])],{type:'application/wasm'}))
 try{await api.Init(()=>url,true)}finally{URL.revokeObjectURL(url)}
 return api
}
function encode(typed){
 const bytes=new Uint8Array(typed.buffer,typed.byteOffset,typed.byteLength)
 let data=''
 for(let i=0;i<bytes.length;i+=32768)data+=String.fromCharCode(...bytes.subarray(i,i+32768))
 return btoa(data)
}
function hull(points){
 points.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
 const side=pts=>{
 const out=[]
 for(const p of pts){
 while(out.length>1){
 const a=out.at(-2),b=out.at(-1)
 if((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])>1e-8)break
 out.pop()
 }
 out.push(p)
 }
 out.pop();return out
 }
 return side(points).concat(side(points.reverse()))
}
export async function readIFC(raw,levels){
 const api=await(engine??=start())
 const model=api.OpenModel(new TextEncoder().encode(raw),{COORDINATE_TO_ORIGIN:false,CIRCLE_SEGMENTS:18})
 if(model<0)throw Error('No se pudo leer el modelo IFC.')
 const result=[],matrix=new T.Matrix4(),p=new T.Vector3(),extent=new T.Box3()
 let total=0
 try{
 const values=new Map()
 const props=idx=>api.GetLine(model,idx,false)
 const classMap=new Map(),types=new Map()
 const each=(type,fn)=>{const a=api.GetLineIDsWithType(model,type);for(let n=0;n<a.size();n++){const r=props(a.get(n));if(r)fn(r)}}
 result.schema=api.GetModelSchema(model)
 each(IFCMAPCONVERSION,m=>{
  const crs=props(m.TargetCRS.value)
  result.coords={epsg:crs.Name?.value,e:m.Eastings?.value,n:m.Northings?.value,elev:m.OrthogonalHeight?.value,scale:m.Scale?.value??1,trueNorth:Math.atan2(m.XAxisOrdinate?.value||0,m.XAxisAbscissa?.value??1)*180/Math.PI}
 })
 each(IFCRELASSOCIATESCLASSIFICATION,r=>{
  const ref=props(r.RelatingClassification.value),sys=ref?.ReferencedSource?.value?props(ref.ReferencedSource.value):ref
  for(const a of r.RelatedObjects||[])classMap.set(a.value,{...classMap.get(a.value),[sys?.Name?.value||'IFC']:String(ref?.Identification?.value||ref?.ItemReference?.value||ref?.Name?.value||'')})
 })
 each(IFCRELDEFINESBYTYPE,r=>{
  const t=props(r.RelatingType.value)
  if(!t)return
  for(const a of r.RelatedObjects||[]){
   types.set(a.value,{name:t.Name?.value,guid:t.GlobalId?.value,classification:classMap.get(t.expressID)})
   const lines=[]
   for(const set of t.HasPropertySets||[]){
    const ps=props(set.value)
    for(const ref of ps?.HasProperties||[]){
     const v=props(ref.value)
     if(v?.NominalValue?.value!=null)lines.push({scope:'Tipo',set:ps.Name?.value,key:v.Name?.value,value:v.NominalValue.value})
    }
   }
   if(lines.length)values.set(a.value,lines)
  }
 })
 const relations=api.GetLineIDsWithType(model,IFCRELDEFINESBYPROPERTIES)
 for(let n=0;n<relations.size();n++){
 const relationship=api.GetLine(model,relations.get(n),false)
 const id=relationship.RelatingPropertyDefinition?.value
 if(!Number.isInteger(id)||id<1)continue
 const definition=api.GetLine(model,id,false)
 if(!definition)continue
 const records=[]
 for(const ref of definition.HasProperties||definition.Quantities||[]){
 const prop=api.GetLine(model,ref.value,false)
 if(!prop)continue
 const value=prop.NominalValue?.value??prop.LengthValue?.value??prop.VolumeValue?.value??prop.AreaValue?.value??prop.CountValue?.value??prop.WeightValue?.value
 if(value==null)continue
 records.push({scope:'Ejemplar',set:String(definition.Name?.value||''),key:String(prop.Name?.value||''),value:typeof value==='number'?value:String(value)})
 }
 if(!records.length)continue
 for(const target of relationship.RelatedObjects||[]){
 if(!values.has(target.value))values.set(target.value,[])
 values.get(target.value).push(...records)
 }
 }
 api.StreamAllMeshes(model,flat=>{
 const box=new T.Box3(),mesh=[],pts=[]
 for(let i=0;i<flat.geometries.size();i++){
 const item=flat.geometries.get(i),geo=api.GetGeometry(model,item.geometryExpressID)
 try{
 const attr=api.GetVertexArray(geo.GetVertexData(),geo.GetVertexDataSize()),index=api.GetIndexArray(geo.GetIndexData(),geo.GetIndexDataSize())
 total+=index.length/3
 if(total>1500000||result.length>15000)throw Error('El vínculo excede la capacidad local de 1,5 millones de triángulos o 15 000 elementos.')
 if(!index.length)continue
 matrix.fromArray(item.flatTransformation)
 const coords=new Float64Array(attr.length/2)
 for(let j=0;j<attr.length;j+=6){
 p.fromArray(attr,j).applyMatrix4(matrix)
 box.expandByPoint(p);p.toArray(coords,j/2)
 }
 const {x,y,z}=item.color
 mesh.push({coords,index:encode(index),color:new T.Color(x,y,z).convertSRGBToLinear().toArray(),alpha:item.color.w})
 }finally{geo.delete()}
 }
 if(!mesh.length||box.isEmpty())return
 extent.union(box)
 const center=box.getCenter(new T.Vector3()),min=box.min,max=box.max
 for(const part of mesh){
 const {coords}=part
 for(let j=0;j<coords.length;j+=3){
 coords[j]-=center.x;coords[j+1]-=min.y;coords[j+2]-=center.z
 pts.push([coords[j],coords[j+2]])
 }
 part.xyz=encode(new Float32Array(coords));delete part.coords
 }
 const row=api.GetLine(model,flat.expressID,false),cls=api.GetNameFromTypeCode(row.type)
 result.push({k:'ifcRef',ifcType:types.get(flat.expressID),classification:classMap.get(flat.expressID),ifcData:values.get(flat.expressID)||[],ifcClass:cls,globalId:String(row.GlobalId?.value||''),type:String(row.Name?.value||cls),
 mark:String(flat.expressID),a:[center.x,center.z],w:Math.max(max.x-min.x,.001),depth:Math.max(max.z-min.z,.001),h:Math.max(max.y-min.y,.001),off:min.y,mat:'Hormigón',mesh,outline:hull(pts)})
 })
 }finally{api.CloseModel(model)}
 if(!result.length)throw Error('El archivo no contiene geometría IFC visible.')
 const mid=extent.getCenter(new T.Vector3())
 result.offset=Math.hypot(mid.x,mid.z)>5000?[mid.x,mid.z]:[0,0]
 for(const e of result){
 if(Math.hypot(mid.x,mid.z)>5000){e.a[0]-=mid.x;e.a[1]-=mid.z}
 e.l=levels.reduce((best,l,i)=>Math.abs(l.y-e.off)<Math.abs(levels[best].y-e.off)?i:best,0)
 e.off-=levels[e.l].y
 }
 return result
}
