import {make,add,validate,get,height} from './model.js'
import {flightBounds,stairPolygon,stepCount} from './stair-layout.js'
import {wallClearance} from './ai-spatial.js'
const covers=(f,p)=>p.every((v,i)=>v>=Math.min(f.a[i],f.b[i])-.001&&v<=Math.max(f.a[i],f.b[i])+.001)
const overlap=(el,b)=>[0,1].every(i=>Math.max(el.a[i],el.b[i])>b.a[i]+.001&&Math.min(el.a[i],el.b[i])<b.b[i]-.001)
export function stageFlights(d,id,to){
 const copy=structuredClone(d)
 const root=get(copy,id)
 if(root?.k!=='stairs'||root.pin||root.stairRoot||root.groupId)throw Error('Selecciona una escalera independiente y editable.')
 if(!Number.isInteger(to)||!copy.levels[to]||to<=root.l||to-root.l>60)throw Error('Selecciona un nivel de llegada superior.')
 const bounds=flightBounds(root),poly=stairPolygon(root)
 const flights=[],shafts=[]
 const planes=[]
 for(let i=root.l;i<=to;i++){
  const y=copy.levels[i].y
  const slabs=copy.items.filter(f=>f.k==='floor'&&Math.abs(height(copy,f)+f.h-y)<.005&&overlap(f,bounds))
  if(slabs.length!==1||slabs[0].occt||slabs[0].poly?.length||slabs[0].pin||!covers(slabs[0],bounds.a)||!covers(slabs[0],bounds.b))throw Error('Se necesita un forjado rectangular editable bajo el núcleo en '+copy.levels[i].name+'.')
  planes[i]=slabs[0]
 }
 for(let l=root.l;l<to;l++){
  const bottom=copy.levels[l].y,top=copy.levels[l+1].y
  if(top-bottom-planes[l+1].h<1)throw Error('Altura insuficiente entre forjados.')
  for(const z of copy.items){
   if(z.id===root.id||height(copy,z)>=top-.001||height(copy,z)+z.h<=bottom+.001)continue
   if(['wall','glass','beam'].includes(z.k)&&wallClearance(poly,z)<.035)throw Error('El núcleo invade #'+z.id+' en '+copy.levels[l].name+'.')
   if(z.k==='column'){
    const r=Math.max(z.w,z.depth||z.w)*.71+.035
    if(z.a.every((v,i)=>v>bounds.a[i]-r&&v<bounds.b[i]+r))throw Error('Interferencia con pilar #'+z.id)
   }
   if((z.k==='stairs'&&overlap(flightBounds(z),bounds))||(['shaft','byface'].includes(z.k)&&overlap(z,bounds)))throw Error('Otro tramo o hueco ocupa el núcleo.')
  }
 }
 for(let l=root.l;l<to;l++){
  const e=l===root.l?root:add(copy,make('stairs',l,{a:[...root.a],b:[...root.b]}))
  Object.assign(e,{topLevel:l+1,topOffset:0,stairRoot:id,off:0})
  flights.push(e.id)
  const slab=planes[l+1]
  const hole=add(copy,make('shaft',l+1,{...structuredClone(bounds),stairFlight:e.id,stairRoot:id,stairSlab:slab.id,type:'Hueco · escalera multipiso',off:-slab.h-.001,h:slab.h+.002}))
  shafts.push(hole.id)
 }
 validate(copy)
 const flightDetails=flights.map(id=>{
  const e=get(copy,id),count=stepCount(e)
  return {id,height:e.h,risers:count,rise:e.h/count}
 })
 return {flights,shafts,details:flightDetails,apply(){
  Object.assign(get(d,id),root)
  for(const e of copy.items.slice(d.items.length))add(d,e)
 }}
}
export const STAIR_TOOL={name:'connect_stair_levels',description:'Repite una escalera recta o en U y recorta los forjados de llegada. Indica el índice superior desde cero.',parameters:{type:'object',properties:{id:{type:'integer'},to:{type:'integer',minimum:1}},required:['to']}}
export function stairRequest(text){
 const q=text.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 if(!/^(?:repite|extiende|conecta|prolonga|continua|convierte)\b.*escalera/.test(q))return
 const target=q.match(/(?:hasta|al|en)\s+(?:el\s+)?nivel\s+(\d+)/)?.[1],id=q.match(/#(\d+)/)?.[1]
 if(!target)return {error:'Indica hasta qué nivel quieres prolongar la escalera.'}
 return {name:STAIR_TOOL.name,args:{to:+target-1,...(id?{id:+id}:{})},text}
}
export function connectFlights(ctx,args){
 if(ctx.questionOnly)throw Error('Solo consulta.')
 const d=ctx.getDoc?.()||ctx.D,id=args.id??(ctx.S.ids.length===1?ctx.S.ids[0]:null)
 const {flights,shafts,details,apply}=stageFlights(d,id,args.to)
 if(!ctx.transact(apply,'Escalera multipiso'))throw Error('No se pudieron vincular los tramos.')
 ctx.choose(flights,false)
 return {ok:true,flights,shafts,details}
}

