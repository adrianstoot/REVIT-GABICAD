import {unzipSync,strFromU8} from 'fflate'
import {idIFC} from './delivery.js'
function xml(bytes){
 if(!bytes)throw Error('Falta un componente del archivo BCF.')
 const raw=strFromU8(bytes)
 if(/<!DOCTYPE|<!ENTITY/i.test(raw))throw Error('XML no admitido.')
 const dom=new DOMParser().parseFromString(raw,'application/xml')
 if(dom.querySelector('parsererror'))throw Error('XML no válido en el archivo BCF.')
 return dom
}
export async function readTopics(file,d){
 if(!file||file.size>64*1024*1024)throw Error('Selecciona un BCF 3.0 de hasta 64 MiB.')
 let count=0,size=0
 const zip=unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:entry=>{
  if(!/^(?:bcf\.version|[\w-]+\/(?:markup\.bcf|[\w-]+\.bcfv))$/i.test(entry.name))return false
  size+=entry.originalSize
  if(++count>8000||size>48*1024*1024)throw Error('Demasiadas incidencias o vistas en el BCF.')
  return true
 }})
 if(xml(zip['bcf.version']).documentElement.getAttribute('VersionId')!=='3.0')throw Error('Elige un archivo de versión BCF 3.0.')
 const seen=new Set((d.issues||[]).map(t=>t.bcfGuid))
 const byGuid=new Map(d.items.map(e=>[idIFC(d,e),e]))
 const out=[]
 for(const [path,data] of Object.entries(zip)){
  if(!path.endsWith('/markup.bcf'))continue
  const markup=xml(data),topic=markup.querySelector('Topic'),bcfGuid=topic?.getAttribute('Guid')
  if(!bcfGuid||seen.has(bcfGuid))continue
  seen.add(bcfGuid)
  const field=s=>topic.querySelector(s)?.textContent?.trim()||''
  const guids=new Set()
  for(const node of markup.querySelectorAll('ViewPoint > Viewpoint,ViewPoint > ViewPoint,ViewPoint > ViewPointFile,ViewPoint > ViewpointFile')){
   const key=path.split('/')[0]+'/'+node.textContent.trim()
   if(!zip[key])continue
   for(const comp of xml(zip[key]).querySelectorAll('Selection Component[IfcGuid]'))guids.add(comp.getAttribute('IfcGuid'))
  }
  const ids=[...guids].map(g=>byGuid.get(g)?.id).filter(Boolean)
  const el=byGuid.get([...guids].find(g=>byGuid.has(g)))
  out.push({title:field('Title')||bcfGuid,bcfGuid,type:topic.getAttribute('TopicType')||'Coordinación',description:field('Description'),status:topic.getAttribute('TopicStatus')||'Abierta',assignee:field('AssignedTo'),priority:field('Priority'),date:field('CreationDate').slice(0,10),elementId:el?.id||null,ids,bcfGuids:[...guids],p:el?.a.slice()||[0,0],l:el?.l??0})
 }
 return out
}
