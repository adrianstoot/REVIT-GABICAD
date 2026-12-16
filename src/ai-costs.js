import {inventory} from './delivery.js'
import {bankMatches,priceSource,readBank} from './bc3-bank.js'

export const COST_TOOLS=[
 {name:'import_bc3_bank',description:'Lee el banco BC3 elegido por el usuario en este chat. Previsualiza o asigna solo coincidencias únicas de nombre y unidad con autorización expresa.',parameters:{type:'object',properties:{apply:{type:'boolean'},overwrite:{type:'boolean'}}}},
 {name:'auto_repair_metadata',description:'Examina los requisitos IDS corregibles y conflictos. Solo aplica correcciones no ambiguas bajo petición expresa después de una auditoría vigente.',parameters:{type:'object',properties:{apply:{type:'boolean'}}}}
]
const fold=text=>String(text).normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase()
export function costRequest(text){
 const q=fold(text)
 if(/^(?:previsualiza|muestra|revisa|simula)\b.*(?:repara|correc|cambios).*\bids\b/.test(q))return {name:'auto_repair_metadata',args:{apply:false},text}
 if(/^(?:repara|corrige|aplica)\s+tod[oa]s?\b.*\bids\b/.test(q))return {name:'auto_repair_metadata',args:{apply:true},text}
 if(/\bbc3\b/.test(q)&&/^(?:lee|previsualiza|importa|asigna|aplica|revisa|carga)\b/.test(q)){
  const apply=/^(?:aplica|asigna)\b/.test(q)&&!/\b(?:sin aplicar|sin guardar|no apliques|no asignes)\b/.test(q)
  return {name:'import_bc3_bank',args:{apply,overwrite:apply&&/\bsobrescribe (?:los )?precios\b/.test(q)&&!/\b(?:no|sin)\b/.test(q)},text}
 }
}
export async function importBank(args,ctx){
 if(ctx.remoteAgent||ctx.config?.endpoint||ctx.questionOnly)throw Error('Esta operación requiere el agente local y una orden directa.')
 const f=ctx.bankFile,d=ctx.getDoc?.()||ctx.D,auth=costRequest(ctx.userPrompt)
 if(!f||!f.name?.toLowerCase().endsWith('.bc3'))throw Error('Adjunta un banco de precios .bc3 en el chat.')
 if(f.size>48*1024*1024)throw Error('Selecciona un banco de hasta 48 MiB.')
 if(auth?.name!=='import_bc3_bank'||args.apply&&!auth.args.apply||args.overwrite&&!auth.args.overwrite)throw Error('Indica si quieres aplicar el banco BC3 y si permites sobrescribir precios.')
 const bank=readBank(await f.arrayBuffer(),f.name)
 if(d!==(ctx.getDoc?.()||ctx.D))throw Error('El proyecto ha cambiado.')
 const rows=inventory(d),matches=bankMatches(rows,bank),links=[]
 let retained=0
 for(const [i,match] of matches.entries()){
  if(!match)continue
  const row=rows[i]
  if(!args.overwrite&&(row.price||row.source)){retained++;continue}
  links.push({key:row.key,source:priceSource(match),price:+match.price.toFixed(2)})
 }
 if(args.apply&&links.length&&!ctx.transact(()=>{
  d.prices??={};d.priceSources??={}
  for(const {key,price,source} of links){d.prices[key]=price;d.priceSources[key]=source}
 },'[IA] Vincular precios BC3'))throw Error('No se pudieron guardar los precios.')
 return {ok:true,concepts:bank.length,matches:matches.filter(Boolean).length,eligible:links.length,retained,applied:args.apply?links.length:0,preview:!args.apply}
}
export function costSummary(name,r){
 if(name==='import_bc3_bank')return r.concepts+' conceptos · '+r.matches+' coincidencias únicas · '+r.retained+' precios conservados.\n'+(r.preview?r.eligible+(r.eligible===1?' partida disponible':' partidas disponibles')+'. Para vincularlas escribe «Aplica el banco BC3».':r.applied+(r.applied===1?' partida vinculada':' partidas vinculadas')+'. Revisa los descompuestos en Presupuesto.')
 return (r.preview?'Vista previa · '+r.fixable+' valores corregibles':r.fixed+' valores corregidos')+' · '+r.issues+' incidencias IDS'+(r.examples?.length?'\n'+r.examples.map(e=>'#'+e.id+' · '+e.key+' → '+(e.expected??'Revisar')).join('\n'):'')+(r.preview&&r.fixable?'\nPara aplicar el cambio escribe «Corrige todos los fallos IDS».':'')
}

