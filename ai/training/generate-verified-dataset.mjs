// Execute two isolated alternatives against the same pristine document.
// A successful return code alone never counts as a verified example.
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {blank,add,make,get,len,validate,fits,along} from '../../src/model.js'
import {connections,portLevel} from '../../src/services.js'
import {executeBIMTool,BIM_TOOLS} from '../../src/ai-agent.js'
import {liveContext} from '../../src/ai-session.js'
const file=n=>fileURLToPath(new URL(n,import.meta.url))
const sha=s=>createHash('sha256').update(s).digest('hex')
const near=(x,y)=>Math.abs(x-y)<1e-5
const eq=(a,b)=>a?.length===b.length&&b.every((v,i)=>near(a[i],v))
const round=x=>+x.toFixed(5)
const put=(name,args={})=>({name,args})
const change=args=>put('edit_active_selection',args)
const create=elements=>put('create_elements',{elements})
const copy=structuredClone
const toolset=new Set(BIM_TOOLS.map(x=>x.name))
const variants=[],keys=new Set(),pairs=[],counts={}
export function fixture(seed,task){
 let state=Number.parseInt(sha('BIM-3/'+task+'/'+seed).slice(0,8),16)
 const rnd=(a,b)=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return a+Math.floor(state/4294967296*(b-a+1))}
 const pick=a=>a[rnd(0,a.length-1)]
 const l=seed%2,n=l+1,x=rnd(-8,7),z=rnd(-9,6),A=[x,z],L=rnd(48,118)/10,B=[round(x+L),z],h=rnd(254,320)/100
 const d=blank('Coordinación'),view=pick(['three','p'+l])
 d.seq=rnd(1001,9010)
 const S={level:l,ids:[],view,tab:'Arquitectura',scale:100}
 const mark='M-'+(seed+101),type=pick(['Fachada ventilada','Tabique interior','Muro de carga'])
 const wall=(level,depth,extra={})=>add(d,make('wall',level,{a:[x,depth],b:[B[0],depth],type,mark,h,w:.18,...extra}))
 const other=wall(l,z+12,{type:'Medianera',mark:'TESTIGO'})
 const same=wall(1-l,z,{mark})
 const e=wall(l,z),id=e.id
 S.ids=[id]
 const num=v=>String(v).replace('.',seed%3?',':'.')
 const metres=v=>pick([num(v)+' m',num(round(v*100))+' cm',Math.round(v*1000)+' mm'])
 const lead=pick(['','Por favor, ','En la vista actual, ','En este proyecto, ','Conserva el resto del modelo. '])
 const who=pick(['el elemento seleccionado','esto','el muro activo','lo que he seleccionado'])
 function test(prompt,good,bad,check,reason){
  validate(d)
  const model=JSON.stringify(other)
  return {d,S,prompt:lead+prompt,good:[good].flat(),bad:[bad].flat(),reason,
   check:(D,s,r)=>JSON.stringify(get(D,other.id))===model&&check(D,s,r,get(D,id),get(D,same.id))}
 }
 switch(task){
 case 'hueco-arco':case 'hueco-recto':{
  const curved=task==='hueco-arco'
  if(curved)e.curve={type:'arc',bulge:pick([-.23,.16,.28,-.12]),segs:48}
  const width=rnd(55,155)/100,height=rnd(61,131)/100,sill=rnd(38,95)/100,distance=rnd(148,334)/100
  const p={width,height,sill,distance,curved},cut=a=>put('cut_wall_opening',a)
  return test(pick(['Abre','Practica','Corta'])+' un hueco de '+metres(width)+' × '+metres(height)+' en el muro '+(curved?'curvo':'recto')+' seleccionado. Antepecho a '+metres(sill)+', centro a '+metres(distance)+' por desarrollo.',
   cut(p),cut({...p,distance:round(distance+width/2)}),(D,s,r,m)=>{
    const o=D.items.find(u=>u.k==='opening')
    return D.items.length===4&&o&&o.host===id&&near(o.t,distance)&&near(o.w,width)&&near(o.h,height)&&near(o.off,sill)&&eq(o.a,along(m,distance))&&fits(D,o)&&JSON.stringify(e.curve)===JSON.stringify(m.curve)
   },'Confundir el eje con la jamba')
 }
 case 'delta-altura':case 'altura-final':{
  const delta=task==='delta-altura',v=delta?rnd(5,66)/100:rnd(216,374)/100
  return test(delta?pick(['Hazlo '+metres(v)+' más alto','Incrementa su altura en '+metres(v),'Dale '+metres(v)+' más de altura']):pick(['Déjalo a '+metres(v)+' de alto','Ajusta la altura de '+who+' a '+metres(v)]),
   change(delta?{deltaHeight:v}:{height:v}),change(delta?{height:v}:{deltaHeight:v}),
   (D,s,r,m,t)=>near(m.h,delta?h+v:v)&&near(m.w,e.w)&&near(t.h,h)&&eq(m.a,A),'Confundir incremento con valor final')
 }
 case 'edicion-multiple':{
  S.ids.push(same.id)
  const w=rnd(133,469)/1000,mat=pick(['Piedra','Ladrillo','Acero','Roble','Hormigón'])
  return test('Para los dos seleccionados fija el espesor en '+metres(w)+' y el material en '+mat+'. Después aíslalos.',
   [change({width:w,material:mat}),put('isolate_active_selection')],[change({width:w,material:mat})],
   (D,s,r,m,t)=>[m,t].every(a=>near(a.w,w)&&a.mat===mat)&&eq(s.isolate,S.ids)&&s.view===view,'Omitir aislamiento al terminar')
 }
 case 'param-tipo':case 'param-ejemplar':{
  const shared=task==='param-tipo',scope=shared?'type':'instance',kind=pick(['Texto','Número'])
  const name=pick(['Lote','Zona','Referencia','Fase contractual','Expediente'])+' '+(100+seed),value=kind==='Texto'?'F-'+rnd(10,380):String(rnd(12,546)/10)
  const assign=scope=>put('manage_shared_parameters',{scope,kind,name,value})
  return test('Asigna a '+who+' el parámetro compartido de '+(shared?'tipo':'ejemplar')+' «'+name+'» ('+kind+') con valor '+value+'. Comprueba los metadatos.',
   [assign(scope),put('inspect_element_metadata')],[assign(shared?'instance':'type'),put('inspect_element_metadata')],
   (D,s,r,m,t)=>{
    const p=D.parameters.find(u=>u.name===name)
    return p&&p.shared===shared&&p.kind===kind&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(p.guid)&&String(m.values[p.id])===value&&t.values?.[p.id]===(shared?m.values[p.id]:undefined)&&r.elements?.[0].parameters.some(a=>a.guid===p.guid&&String(a.value)===value)
   },'Cambiar el ámbito de la definición')
 }
 case 'capas':{
  const t=rnd(115,298)/1000,f=rnd(10,35)/1000,a=rnd(40,132)/1000
  const layers=[{fn:'Acabado 1',mat:'Mortero',t:f,priority:4,core:false},{fn:'Capa térmica o de aire',mat:'Aislamiento',t:a,priority:3,core:false},{fn:'Estructura',mat:'Hormigón',t,priority:1,core:true}]
  const compose=layers=>put('set_compound_layers',{id,layers})
  return test('Configura el muro #'+id+' de fuera a dentro con mortero de '+metres(f)+', aislamiento de '+metres(a)+' y núcleo de hormigón de '+metres(t)+'.',
   compose(layers),compose([...layers].reverse()),(D,s,r,m)=>near(m.w,f+t+a)&&m.layers?.length===3&&m.layers.every((v,i)=>v.mat===layers[i].mat&&near(v.t,layers[i].t)&&v.core===layers[i].core),'Invertir el orden manteniendo el espesor')
 }
 case 'traslacion':{
  const dx=rnd(1,360)/100,dz=-rnd(5,250)/100
  const move=(dx,dz)=>put('modify_elements',{updates:[{id,dx,dz}]})
  return test('Traslada #'+id+' en planta, '+metres(dx)+' hacia +X y '+metres(-dz)+' hacia −Z. Conserva su longitud.',
   move(dx,dz),move(dx,-dz),(D,s,r,m)=>near(len(m),L)&&eq(m.a,[x+dx,z+dz])&&eq(m.b,[B[0]+dx,z+dz]),'Invertir la dirección del desplazamiento')
 }
 case 'consulta':{
  S.ids=[other.id]
  return test('Localiza todos los muros con marca '+mark+' solo en Nivel '+n+', aunque no estén seleccionados.',
   put('query_elements',{category:'wall',level:l,mark}),put('query_elements',{category:'wall',mark}),
   (D,s,r)=>r.totalMatched===1&&r.elements[0].id===id&&JSON.stringify(D)===JSON.stringify(d),'Mezclar niveles con la misma marca')
 }
 case 'metadatos':{
  const east=rnd(177777,650000),north=rnd(3977777,4780000)
  d.coords={e:east,n:north,elev:124,epsg:'25830',trueNorth:0}
  S.ids=[other.id]
  return test('Dame los metadatos IFC y las coordenadas del muro #'+id+' en vez de los de la selección.',
   put('inspect_element_metadata',{id}),put('inspect_element_metadata'),(D,s,r)=>r.elements?.[0].id===id&&near(r.elements[0].location.east,east+x)&&near(r.elements[0].location.north,north-z)&&r.elements[0].guid?.length===22,'Ignorar una referencia por ID')
 }
 case 'lamina':{
  const number=pick(['AR','ME','CO'])+'-'+(701+seed),paper=pick(['A1','A2','A0']),views=['p'+l,'three','south','quant']
  const sheet=views=>put('create_sheet_and_place_views',{number,paper,views})
  return test('Compón la lámina '+number+' en '+paper+' con la planta Nivel '+n+', 3D, alzado sur y mediciones.',
   sheet(views),sheet(views.slice(0,3)),(D,s,r)=>{
    const p=D.views[s.view]?.layout
    return p?.number===number&&p.paper===paper&&p.ports.length===4&&p.ports.every((v,i)=>v.view===views[i]||D.views[v.view]?.base===views[i])&&new Set(p.ports.map(v=>[v.x,v.y].join())).size===4
   },'Perder la última ventana gráfica')
 }

 case 'saneamiento':case 'impulsion':case 'alimentacion':{
  const [k,start,end,system]=({saneamiento:['pipe','fitting','fitting','Saneamiento'],impulsion:['duct','machine','air','Aire de impulsión'],alimentacion:['cable','panel','device','Fuerza']})[task]
  const slope=k==='pipe'?rnd(10,38)/10:0,dim=k==='pipe'?pick([.09,.11,.14,.16]):k==='duct'?rnd(20,40)/100:.05
  const y=k==='pipe'?-rnd(5,32)/100:k==='duct'?rnd(231,274)/100:rnd(85,148)/100
  const u=[x,z+4],v=[B[0],z+4],drop=round(L*slope/100)
  const endpoint=(k,a,y)=>({k,l,system,a,off:round(y-make(k).h/2)})
  const seg={k,l,system,a:u,b:v,w:dim,h:dim,off:round(y-dim/2),...(slope?{slopePct:slope}:{})}
  const els=[endpoint(start,u,y),seg,endpoint(end,v,y-drop)]
  const bad=copy(els);bad[2].off=round(bad[2].off+.14)
  const what=k==='pipe'?'colector de saneamiento con manguitos en ambos extremos, pendiente '+num(slope)+' %, diámetro '+metres(dim):k==='duct'?'conducto cuadrado de impulsión de lado '+metres(dim)+' desde climatizadora hasta difusor':'cable de fuerza de sección gráfica 50 × 50 mm desde el cuadro hasta la toma'
  return test('Monta un '+what+' en Nivel '+n+' de '+JSON.stringify(u)+' a '+JSON.stringify(v)+' m. Eje inicial a '+num(y)+' m respecto a planta. Comprueba los puertos.',
   [create(els),put('find_open_ports')],[create(bad),put('find_open_ports')],
   D=>{
    const net=connections(D),m=D.items.find(a=>a.k===k)
    return net.unconnected.length===0&&net.nets.length===1&&net.nets[0].ids.length===3&&net.nets[0].name===system&&near(m.w,dim)&&near(m.h,dim)&&eq(m.a,u)&&eq(m.b,v)&&near(portLevel(D,m,1),D.levels[l].y+y-drop)&&near(portLevel(D,m),D.levels[l].y+y)
   },'Desconectar el extremo de llegada en altura')
 }
 case 'portico':{
  const span=rnd(30,75)/10,H=rnd(255,320)/100,a=[x,z-3],b=[round(x+span),z-3]
  const post=a=>({k:'column',a,l,h:H,w:.3,mat:'Hormigón'})
  const beam={k:'beam',a,b,l,h:.35,w:.3,off:H,mat:'Hormigón'}
  return test('Crea un pórtico de hormigón en Nivel '+n+'. Pilares de 30 cm y '+metres(H)+' de altura en '+JSON.stringify(a)+' y '+JSON.stringify(b)+'. Sobre ellos apoya la viga de 30 × 35 cm.',
   create([post(a),post(b),beam]),create([post(a),post(b),{...beam,off:round(H-.35)}]),D=>{
    const [p,q,t]=D.items.slice(3)
    return t?.k==='beam'&&[p,q].every(c=>c.k==='column'&&near(c.h,H)&&near(c.h+c.off,t.off)&&c.l===l)&&eq(p.a,t.a)&&eq(q.a,t.b)&&near(len(t),span)&&near(t.h,.35)
   },'Empotrar la viga dentro de los pilares')
 }
 case 'recinto':{
  const depth=rnd(230,670)/100,c=[B[0],z+depth],f=[x,c[1]],height=e.h
  const edges=[[B,c],[c,f],[f,A]].map(([a,b])=>({k:'wall',l,a,b,h:height,w:e.w}))
  const floor={k:'floor',l,a:A,b:c,off:-.2,h:.2}
  const bad=copy(edges);bad[2].b=[x,z+.1]
  return test('Completa por el lado +Z el rectángulo del muro #'+id+' con otros tres muros iguales de altura y grosor. Fondo entre ejes '+metres(depth)+'. Añade una losa de 20 cm hasta los ejes con cara superior a nivel.',
   create([...edges,floor]),create([...bad,floor]),D=>{
    const list=[get(D,id),...D.items.slice(3,6)],slab=D.items.at(-1)
    return list.every((u,i)=>u.k==='wall'&&u.l===l&&near(u.w,.18)&&near(u.h,height)&&eq(u.b,list[(i+1)%4].a))&&near(len(list[1]),depth)&&slab.k==='floor'&&near(slab.h+slab.off,0)&&eq(slab.a,A)&&eq(slab.b,c)
   },'Dejar abierta una esquina del recinto')
 }
 case 'ventana':{
  const w=rnd(65,145)/100,y=rnd(59,109)/100,t=rnd(28,72)/100
  const opening={k:'window',l,host:id,t,a:[round(x+L*t),z],w,h:1.2,off:y}
  return test('Inserta en el muro #'+id+' una ventana de '+metres(w)+' por 1,20 m con alféizar a '+metres(y)+' y centro al '+Math.round(t*100)+' % de su longitud.',
   create([opening]),create([{...opening,host:same.id}]),D=>{
    const o=D.items.at(-1)
    return o.k==='window'&&o.l===l&&o.host===id&&near(o.t,L*t)&&near(o.off,y)&&near(o.w,w)&&fits(D,o)
   },'Insertar en el muro de la planta contigua')
 }
 default:throw Error(task)
 }
}
export async function run(f,steps){
 const D=copy(f.d),S=copy(f.S),ctx={D,S,getDoc:()=>D,choose:ids=>S.ids=[...ids],switchView:v=>S.view=v,refresh(){},userPrompt:f.prompt,
  transact(fn){fn();validate(D);return true}}
 let result,trace=[]
 for(const {name,args} of steps){
  assert(toolset.has(name),name)
  const session=liveContext(ctx)
  result=await executeBIMTool(name,copy(args),ctx)
  trace.push({name,args,ok:!!result.ok,session})
  if(!result.ok)return {pass:false,trace,error:result.error}
  validate(D)
 }
 return {pass:!!f.check(D,S,result),trace}
}
const names=['hueco-arco','hueco-recto','delta-altura','altura-final','edicion-multiple','param-tipo','param-ejemplar','capas','traslacion','consulta','metadatos','lamina','saneamiento','impulsion','alimentacion','portico','recinto','ventana']
if(process.argv[1]===fileURLToPath(import.meta.url)){
const smoke=process.argv.includes('--smoke')
for(const task of names){
 let n=0
 for(let seed=0;n<(smoke?4:180)&&seed<800;seed++){
  const f=fixture(seed,task)
  const key=f.prompt.toLowerCase().replace(/^(por favor, |en la vista actual, |en este proyecto, |conserva el resto del modelo. )/,'')
  if(keys.has(key))continue
  const ok=await run(f,f.good),wrong=await run(f,f.bad)
  assert.ok(ok.pass,JSON.stringify({task,seed,prompt:f.prompt,args:f.good,error:ok.error}))
  assert.ok(!wrong.pass,task+' aceptó el resultado incorrecto '+seed)
  const split=seed%13<2?'validation':'train'
  const meta={source:'gabi-oracle-v1',id:sha(task+'|'+seed+'|'+key).slice(0,20),seed,task,split,prompt:f.prompt}
  variants.push({...meta,tools:ok.trace})
  if(split==='train')pairs.push({...meta,session:ok.trace[0].session,chosen:JSON.stringify(f.good),rejected:JSON.stringify(f.bad),reason:f.reason,chosenTools:ok.trace,rejectedTools:wrong.trace,rejectedError:wrong.error})
  keys.add(key);n++
 }
 counts[task]=n
}
const jsonl=rows=>rows.map(r=>JSON.stringify(r)).join('\n')+'\n'
const verified=jsonl(variants),dpo=jsonl(pairs)
const manifest={total:variants.length,train:pairs.length,validation:variants.length-pairs.length,counts,sha256:sha(verified),dpoSha256:sha(dpo),semanticNegatives:pairs.filter(p=>!p.rejectedError).length}
console.log(manifest)
if(!smoke){
 assert.ok(pairs.length>=2500&&manifest.validation>=300)
 const out=file('../dpo-pairs.jsonl')
 const existing=fs.existsSync(out)?fs.readFileSync(out,'utf8').split(/\r?\n/).filter(Boolean).filter(s=>JSON.parse(s).source!=='gabi-oracle-v1'):[]
 for(const [name,data] of [[file('verified-dataset.jsonl'),verified],[out,(existing.length?existing.join('\n')+'\n':'')+dpo],[file('verified-manifest.json'),JSON.stringify(manifest,null,2)+'\n']]){
  fs.writeFileSync(name+'.part',data);fs.renameSync(name+'.part',name)
 }
}
}
