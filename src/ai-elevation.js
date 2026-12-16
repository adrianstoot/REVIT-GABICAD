// Missing elevation is a state, never a measured zero. A 2D reference keeps the
// editable topology and GUID but is excluded from solids and quantities.
import {validate} from './model.js'
import {connections} from './services.js'
import {wallClearance,stairPolygon} from './ai-spatial.js'

export function deferNetwork(d){
 for(const e of d.items){
  if(!e.surveyColour||e.proposedKind)continue
  e.proposedKind=e.k
  e.diagramOffset=e.off
  e.k=e.b?'detail':'symbol'
  e.off=0
  e.type='Pendiente · '+e.type
 }
 d.survey.network.placement='Pendiente de cota de eje y sección'
}
export function diagramElement(e){
 if(!['pipe','fitting','plumbing'].includes(e.proposedKind))return e
 return {...e,k:e.proposedKind,off:e.diagramOffset}
}
const names={roja:'red',rojo:'red',amarilla:'yellow',amarillo:'yellow',azul:'blue',verde:'green'}
export function elevationIntent(q){
 const color=q.match(/\b(roja|rojo|amarilla|amarillo|azul|verde)\b/)?.[1]
 if(!color||!/(?:coloca|situa|eleva|ubica|fija|asigna|instala)/.test(q)||!/(?:red|tuberia|tubos)/.test(q))return null
 const z=q.match(/(?:cota(?: de eje)?|eje|altura| a)\s*(?:de|a)?\s*([+-]?\d+(?:[.,]\d+)?)\s*m\b/),dn=q.match(/\bdn\s*(\d{1,4})\b/)
 if(!z||!dn)return {error:'Faltan la cota del eje en metros respecto al nivel y el diámetro DN. Se mantiene la referencia en planta.'}
 const axis=Number(z[1].replace(',','.')),diameter=Number(dn[1])/1000
 if(!Number.isFinite(axis)||Math.abs(axis)>100||diameter<.008||diameter>2)return {error:'La cota de eje o el diámetro no son válidos.'}
 return {name:'place_measured_network',args:{color:names[color],axis,diameter},text:q}
}
function nearPipe(a,b){
 const closest=(p,w)=>{
  const dx=w.b[0]-w.a[0],dy=w.b[1]-w.a[1],t=Math.min(1,Math.max(0,((p[0]-w.a[0])*dx+(p[1]-w.a[1])*dy)/(dx*dx+dy*dy)))
  return Math.hypot(p[0]-w.a[0]-dx*t,p[1]-w.a[1]-dy*t)
 }
 const side=(w,p)=>(w.b[0]-w.a[0])*(p[1]-w.a[1])-(w.b[1]-w.a[1])*(p[0]-w.a[0])
 if(side(a,b.a)*side(a,b.b)<0&&side(b,a.a)*side(b,a.b)<0)return 0
 return Math.min(closest(a.a,b),closest(a.b,b),closest(b.a,a),closest(b.b,a))
}
export function measuredDraft(current,{axis,diameter,color}){
 const d=structuredClone(current),choices=d.items.filter(e=>e.surveyColour===color&&e.proposedKind)
 if(!choices.length)throw Error('No hay trazados pendientes de ese color.')
 const obstacles=d.items.filter(e=>['floor','ceiling','wall','stairs','pipe','beam'].includes(e.k))
 const conflicts=new Set()
 for(const e of choices){
  e.k=e.proposedKind;delete e.proposedKind;delete e.diagramOffset
  e.w=diameter;e.h=diameter;e.off=axis-diameter/2
  e.surveyPending=['sistema','pendiente']
  e.type=e.type.replace(/^Pendiente · /,'').replace(/ · diámetro pendiente$/,'')+' · DN '+Math.round(diameter*1000)
  for(const port of e.routePorts||[]){port.arm=Math.min(port.arm,diameter*.95);port.d=diameter}
  if(!e.b)continue
  const bottom=d.levels[e.l].y+e.off,top=bottom+e.h
  for(const w of obstacles){
   const z=d.levels[w.l].y+w.off
   if(z+w.h<=bottom||z>=top)continue
   if(w.k==='stairs'&&wallClearance(stairPolygon(w),e)<=0)conflicts.add(w.id)
   else if(w.k==='floor'||w.k==='ceiling'){
    const [x,y]=w.a,[u,v]=w.b
    if(wallClearance(w.poly||[[x,y],[u,y],[u,v],[x,v]],e)<=0)conflicts.add(w.id)
   }else if(w.b&&w.k!=='stairs'&&nearPipe(e,w)<(e.w+w.w)/2)conflicts.add(w.id)
  }
 }
 if(conflicts.size)throw Error('No se aplicó la elevación. Interfiere con '+[...conflicts].slice(0,12).map(id=>'#'+id).join(', ')+'. Revisa el trazado o define los pasos.')
 validate(d)
 const con=connections(d)
 if(choices.some(e=>e.routePorts?.some(p=>!con.edges.get(e.id)?.has(p.id))))throw Error('Se ha perdido una conexión. Revisa los extremos editados.')
 d.survey.network.placement=d.items.some(e=>e.proposedKind)?'Parcial':'Cotas de eje asignadas'
 return {d,count:choices.length,open:con.unconnected.filter(p=>choices.some(e=>e.id===p.id)).length}
}
