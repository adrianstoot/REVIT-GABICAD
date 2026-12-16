export const powerLoad=e=>e&&['light','device'].includes(e.k)&&e.system!=='Datos'
export const panelName=e=>e?e.mark||'CD-'+e.id:'Sin cuadro'
export const circuitFor=(d,e)=>d.circuits?.find(c=>c.ids.includes(e.id))
export const panelCircuits=(d,panel)=>(d.circuits||[]).filter(c=>c.panel===panel).sort((a,b)=>a.slot-b.slot)
export function circuitTotals(d,c){
 const ids=new Set(c.ids)
 const loads=d.items.filter(e=>ids.has(e.id))
 return {count:loads.length,watts:loads.reduce((s,e)=>s+(e.load||0),0)}
}
export function normalizeCircuits(d){
 if(d.circuits==null)return
 if(!Array.isArray(d.circuits)||d.circuits.length>5000)throw Error('Conjunto de circuitos no válido.')
 const byId=new Map(d.items.map(e=>[e.id,e])),used=new Set(),places=new Set(),keys=new Set()
 const result=[]
 for(const c of d.circuits){
  if(!c||!Array.isArray(c.ids)||!Number.isSafeInteger(c.id)||c.id<=0||c.id>d.seq||byId.has(c.id)||keys.has(c.id)||typeof c.name!=='string'||!c.name.trim()||![1,2,3].includes(c.poles)||!Number.isInteger(c.slot)||c.slot<1||c.slot+c.poles-1>120||!Number.isFinite(c.voltage)||c.voltage<=0||c.voltage>10000)throw Error('Revise el nombre, las posiciones, los polos y la tensión del circuito.')
  keys.add(c.id)
  c.ids=c.ids.filter(id=>byId.has(id))
  if(!c.ids.length)continue
  if(!byId.has(c.panel))c.panel=null
  if(c.panel!=null){
   if(byId.get(c.panel)?.k!=='panel')throw Error('Seleccione un cuadro de distribución.')
   for(let j=0;j<c.poles;j++){
    const key=c.panel+'-'+(c.slot+j)
    if(places.has(key))throw Error('La posición '+(c.slot+j)+' ya está ocupada en el cuadro.')
    places.add(key)
   }
  }
  for(const id of c.ids){
   const e=byId.get(id)
   if(!powerLoad(e)||e.system!==c.system||!Number.isFinite(e.load)||e.load<0)throw Error('Las cargas deben tener el mismo tipo de sistema. Retire los componentes del circuito antes de cambiar de sistema.')
   if(used.has(id))throw Error('Un componente ya está asignado a otro circuito.')
   used.add(id)
  }
  result.push(c)
 }
 d.circuits=result
}
