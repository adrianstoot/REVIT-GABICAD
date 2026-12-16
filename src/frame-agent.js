import {frameKinds,createFrameAction,attachFrame,solveProjectFrame} from './frame-project.js'

const vector={type:'array',items:{type:'number'},minItems:3,maxItems:3}
export const frameActionTool={
 name:'assign_frame_action',
 description:'Asocia a una barra un apoyo, una fuerza puntual (kN) o una carga distribuida de A a B (kN/m). Ejes XYZ globales, Z vertical. Solo con acción y magnitud explícitas.',
 parameters:{type:'object',properties:{
  elementId:{type:'integer'},kind:{type:'string',enum:['point','line','support']},
  end:{type:'string',enum:['A','B']},support:{type:'string',enum:['Fijo','Articulado','Rodillo Z','Horquilla']},
  case:{type:'string',enum:['G','Q','WL','SL','EQ','H']},vector,endVector:vector
 },required:['kind']}
}
export function frameRequest(text){
 const s=text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
 const elementId=Number(s.match(/#(\d+)/)?.[1])||undefined
 const end=s.match(/(?:extremo|nudo)\s*([ab])\b/)?.[1]?.toUpperCase()
 const assign=args=>({name:'assign_frame_action',text,args:{...args,...elementId&&{elementId},...end&&{end}}})
 if(/\b(empotra|fija el apoyo|apoyo fijo|apoyo articulado|rodillo z|horquilla)\b/.test(s)&&end)return assign({kind:'support',support:/articulado/.test(s)?'Articulado':/rodillo/.test(s)?'Rodillo Z':/horquilla/.test(s)?'Horquilla':'Fijo'})
 if(/(?:asigna|aplica|anade|pon|coloca).*(?:carga|fuerza|presion)/.test(s)&&/kn\b/.test(s)){
  const vectors=[...s.matchAll(/\[\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\]/g)].map(m=>m.slice(1).map(Number))
  const linear=/lineal|uniforme|distribuida|kn\s*\/\s*m\b|hidrostat/.test(s)
  const cs=/hidrostat/.test(s)?'H':/viento/.test(s)?'WL':/nieve/.test(s)?'SL':/sismo|sismica/.test(s)?'EQ':/permanente/.test(s)?'G':/sobrecarga|variable/.test(s)?'Q':s.match(/\bcaso\s+(eq|wl|sl|q|g|h)\b/)?.[1].toUpperCase()
  if(!cs)return {error:'Indica el caso G, Q, WL, SL, EQ o H.'}
  if(!linear&&!end)return {error:'Indica el extremo A o B para la fuerza puntual.'}
  if(!vectors.length){
   const z=s.match(/(-?\d+(?:[.,]\d+)?)\s*kn/)
   if(z&&/vertical|abajo|arriba|eje z/.test(s)){
    const n=Number(z[1].replace(',','.'))
    vectors.push([0,0,/abajo/.test(s)?-Math.abs(n):/arriba/.test(s)?Math.abs(n):n])
   }
  }
  if(!vectors.length||vectors.length>(linear?2:1)||cs==='H'&&vectors.length!==2)return {error:'Indica el vector [X,Y,Z] y, si varía la carga, un vector en cada extremo.'}
  return assign({kind:linear?'line':'point',case:cs,vector:vectors[0],...vectors.length===2&&{endVector:vectors[1]}})
 }
 if(/(?:calcula|resuelve|ejecuta|analiza|muestra).*(?:portico|matricial|fem 3d|diagrama (?:de )?(?:momentos|cortantes|axil|torsion))/.test(s)){
  const combo=/\bels\b/.test(s)?'ELS':/\belu\b/.test(s)?'ELU':s.match(/\bcaso\s+(eq|wl|sl|q|g|h)\b/)?.[1].toUpperCase()||'Sin mayorar'
  const diagram=/desplaz|deforma/.test(s)?'u':/torsion/.test(s)?'T':/axil/.test(s)?'N':/cortante/.test(s)?(/\bvy\b/.test(s)?'Vy':'Vz'):/\bmz\b/.test(s)?'Mz':'My'
  return {name:'run_fem_analysis',args:{combo,diagram,selectedOnly:/seleccion/.test(s),selfWeight:/inclu.*peso propio/.test(s)},text}
 }
}
 export async function executeFrame(name,args,ctx){
  const d=ctx.getDoc?.()||ctx.D,S=ctx.S
  let ids=d.items.filter(e=>frameKinds.includes(e.k)&&S.ids?.includes(e.id)).map(e=>e.id)
  if(name==='assign_frame_action'){
   if(args.elementId==null){
    const wantBeam=/\bviga\b/i.test(ctx.userPrompt||'')
    const wantCol=/\bpilar\b/i.test(ctx.userPrompt||'')
    const preferred=wantBeam?d.items.filter(e=>e.k==='beam'):wantCol?d.items.filter(e=>e.k==='column'):[]
    if(preferred.length===1)args={...args,elementId:preferred[0].id}
    else if(ids.length!==1){
     const allFrames=d.items.filter(e=>frameKinds.includes(e.k))
     if(allFrames.length===1)args={...args,elementId:allFrames[0].id}
     else throw Error('Selecciona una barra o indica su ID.')
    }
   }
  if(args.kind!=='line'&&!['A','B'].includes(args.end))throw Error('Falta el extremo A o B.')
  if(args.kind!=='support'&&!args.case)throw Error('Falta el caso de carga.')
  if(args.kind==='support'&&!args.support)throw Error('Falta el tipo de apoyo.')
  const id=Number(args.elementId??ids[0])
  let e
  if(!ctx.transact(()=>{e=createFrameAction(d,id,args)},'Acción estructural · #'+id)||!e)throw Error('No se pudo asociar la acción estructural.')
  return {ok:true,id:e.id,target:e.frameTarget,summary:e.type+' #'+e.id+' · barra #'+e.frameTarget+' · '+(e.frameMode==='line'?'A → B':e.frameEnd)}
 }
 if(args.selectedOnly&&!ids.length)throw Error('Selecciona los elementos del pórtico.')
 const result=await solveProjectFrame(d,{...args,memberIds:args.selectedOnly?ids:undefined})
 if(ctx.getDoc&&ctx.getDoc()!==d)throw Error('Se ha cambiado de proyecto durante el análisis.')
 const {frame,solved,rows}=result
 const diagram=['My','Mz','Vy','Vz','T','N','u'].includes(args.diagram)?args.diagram:'My'
 attachFrame(S,result,diagram)
 ctx.switchView?.('three');ctx.refresh?.()
 const critical=rows.slice().sort((a,b)=>b.stress-a.stress).slice(0,5).map(r=>({id:r.id,type:r.type,section:r.section,utilPct:r.utilPct,momentKNm:+r.moment.toFixed(5),deflMm:+r.deflMm.toFixed(5),axialKN:r.axial,stressMPa:r.stress}))
 return {ok:true,solver:'frame3d',combo:frame.combo,memberCount:rows.length,dofs:solved.dofs,residual:solved.residual,balance:solved.balance,critical,
  reactions:solved.nodes.filter(n=>n.reaction.some(v=>Math.abs(v)>1e-8)).slice(0,30).map(n=>({id:n.id,reaction:n.reaction})),warnings:frame.warnings,
  summary:`Pórtico 3D · ${frame.combo} · ${solved.dofs} GDL · ${rows.length} elementos. Mayor tensión normal en #${critical[0].id} · momento ${critical[0].momentKNm} kN·m · desplazamiento ${critical[0].deflMm} mm.\n${frame.warnings.join(' ')} Análisis elástico sin verificación normativa.`}
}
