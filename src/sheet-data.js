// Distances on the sheet are in millimetres. Project coordinates remain in metres.
export const papers={A0:[1189,841],A1:[841,594],A2:[594,420],A3:[420,297],A4:[297,210]}
export const dimensions=p=>p.vertical?[...papers[p.paper]].reverse():papers[p.paper]
export const sheetKeys=d=>Object.keys(d.views).filter(k=>d.views[k].base==='sheet')
export const placeable=d=>[...new Set([
 ...['p','c','s'].flatMap(prefix=>d.levels.map((_,i)=>prefix+i)),
 'three','mep','north','south','east','west','section','schedule','quant',
 ...Object.keys(d.views).filter(k=>d.views[k].base&&d.views[k].base!=='sheet')
])]
export const isTable=(d,v)=>['schedule','quant'].includes(d.views[v]?.base||v)||!!d.views[v]?.legend
export function sheetOf(d,v){return sheetKeys(d).find(k=>d.views[k].layout.ports.some(p=>p.view===v))}
export function newLayout(number='A101',title='Planta general'){
 return {number,title,paper:'A3',vertical:false,block:true,author:'',date:'',grid:0,ports:[],revisions:[]}
}
export const port=(view,x,y,num)=>({view,x,y,num:String(num),angle:0,title:'',caption:true})
export const titleOf=l=>l.number+' - '+l.title
export function normalizeSheets(d){
 const main=d.views.sheet??={}
 main.base='sheet'
 if(!main.layout){
  const first=main.layout=newLayout()
  if(main.name)first.title=String(main.name).replace(/^A101\s*-\s*/,'').slice(0,100)||first.title
  if(d.items.length)first.ports.push(port('p0',214,128,1))
 }
 const views=new Set(placeable(d)),numbers=new Set(),assigned=new Set()
 const validText=v=>typeof v==='string'&&v.length<=200
 for(const key of sheetKeys(d)){
  const rec=d.views[key],l=rec.layout??=newLayout('A'+(101+numbers.size),rec.name||'Planta')
  if(![l.number,l.title,l.date,l.author].every(validText)||!l.number.trim()||!l.title.trim()||!Object.hasOwn(papers,l.paper)||!Array.isArray(l.ports)||!Array.isArray(l.revisions)||![0,1,2,5,10,20,25,50].includes(l.grid))throw Error('Datos de plano no válidos.')
  const id=l.number.trim().toUpperCase()
  if(numbers.has(id))throw Error('El número de plano ya existe.')
  numbers.add(id);rec.name=titleOf(l)
  const details=new Set()
  for(const p of l.ports){
   if(!p||!views.has(p.view)||![p.num,p.title].every(validText)||!p.num.trim()||![0,90,-90].includes(p.angle)||![p.x,p.y].every(n=>Number.isFinite(n)&&Math.abs(n)<10000))throw Error('Ventana gráfica no válida.')
   if(details.has(p.num.trim()))throw Error('El número de detalle ya existe en este plano.')
   details.add(p.num.trim())
   if(isTable(d,p.view))continue
   if(assigned.has(p.view))throw Error('Esta vista ya está en un plano. Duplícala antes de volver a colocarla.')
   assigned.add(p.view)
  }
  if(l.revisions.some(r=>!r||![r.num,r.date,r.text].every(validText))||l.revisions.length>100)throw Error('Revisiones de plano no válidas.')
 }
}
