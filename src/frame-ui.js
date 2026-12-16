import {esc,num} from './plan.js'
import {caseIds,combinations,frameKinds,createFrameAction,solveProjectFrame,attachFrame} from './frame-project.js'

const diagrams={My:'Momento My · kN·m',Mz:'Momento Mz · kN·m',Vy:'Cortante Vy · kN',Vz:'Cortante Vz · kN',T:'Torsor · kN·m',N:'Axil · kN',u:'Desplazamiento · mm'}
export function drawFrameDiagram({kind,solved},screen){
 const value=p=>kind==='u'?Math.hypot(...p.u)*1000:p[kind]
 let peak=0,L=0
 for(const m of solved.members){
  L=Math.max(m.L,L)
  for(const s of m.samples)peak=Math.max(peak,Math.abs(value(s)))
 }
 const factor=peak>1e-10?.22*L/peak:0
 const project=([x,y,z])=>screen([x,-y],z).map(v=>+v.toFixed(2))
 return solved.members.map(m=>{
  const normal=m.axes[kind==='My'||kind==='Vz'?2:1],org=project(m.samples[0].xyz),end=project(m.samples.at(-1).xyz)
  const points=m.samples.map(s=>project(s.xyz.map((x,j)=>x+factor*(kind==='u'?s.u[j]*1000:normal[j]*value(s)))))
  const p=m.samples.reduce((a,b)=>Math.abs(value(a))>=Math.abs(value(b))?a:b)
  const [x,y]=points[m.samples.indexOf(p)],color=value(p)<0?'#ab2b48':'#0957aa'
  const ribs=kind==='u'?'':points.map((q,i)=>i%4?'':'M'+project(m.samples[i].xyz)+'L'+q).join('')
  return `<g data-fem-bar="${m.element}" pointer-events="none" stroke="${color}"><path fill="${color}" fill-opacity=".12" stroke-width=".7" d="M${org}L${points.join('L')}L${end}Z${ribs}"/><path fill="none" stroke-width="1.8" d="M${points.join('L')}"/><text x="${x+6}" y="${y-6}" font-size="12" font-weight="600" fill="${color}" stroke="#fff" stroke-width="3" paint-order="stroke">${num(value(p),2)}</text></g>`
 }).join('')
}
export function frameLegend(diagram){
 return `<div id="femLegend" style="position:absolute;bottom:32px;left:12px;padding:10px 12px;background:white;border:1px solid #989fa8;box-shadow:0 2px 6px #0002;z-index:8;font-size:12px">
 <div style="font-weight:600;margin-bottom:6px">Pórtico 3D · Análisis lineal</div>
 <select aria-label="Diagrama de esfuerzos" id="framePlot">${Object.entries(diagrams).map(([v,label])=>`<option value="${v}" ${v===diagram.kind?'selected':''}>${label}</option>`).join('')}</select>
 <div style="margin:8px 0 3px">Tensión normal máxima por barra</div>
 <div style="height:5px;background:linear-gradient(to right,#1c7ed6,#15aabf,#40c057,#fab005,#fd7e14,#e03131)"></div>
 <div style="display:flex;justify-content:space-between"><span>0</span><span>${num(diagram.peak,2)} MPa</span></div>
 <button type="button" class="standard" data-c="clearFem" style="margin-top:7px">Cerrar resultados</button></div>`
}
const fixed=n=>Math.abs(n)<1e-7?'0':num(n,3)
function present(d,S,result,{dialog,modal,saveBlob,refresh,switchView,input}){
 const {solved,frame,rows}=result
 const table=(labels,values)=>'<div class="list" style="max-height:210px"><table><thead><tr>'+labels.map(n=>'<th>'+n+'</th>').join('')+'</tr></thead><tbody>'+values.map(row=>'<tr>'+row.map(v=>'<td>'+esc(String(v))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
 const forces=rows.map(r=>[r.id,r.section,...[r.L,r.axial,r.shear,r.torsion,r.moment,r.deflMm,r.stress].map(fixed)])
 const reactions=solved.nodes.filter((n,i)=>frame.nodes[i].fixed||frame.nodes[i].spring).map(n=>[n.id,...n.xyz.map(fixed),...n.reaction.map(fixed)])
 const diag=Object.values(diagrams)
 dialog('Pórtico espacial · Resultados del análisis lineal',
  `<div class="band">${esc(frame.combo)} · ${solved.nodes.length} nudos · ${solved.members.length===1?'1 barra':solved.members.length+' barras'} · ${solved.dofs} GDL · ${solved.freeDofs} libres</div>
  <p>Máximos absolutos por elemento en 33 estaciones por barra. Ejes locales de esfuerzos y desplazamiento absoluto.</p>`+
  table(['ID','Perfil','L (m)','N (kN)','V (kN)','T (kN·m)','M (kN·m)','u (mm)','σ (MPa)'],forces)+
  '<div class="band">Reacciones en ejes globales · Z vertical</div>'+
  table(['Nudo','X','Y','Z','Rx (kN)','Ry','Rz','Mx (kN·m)','My','Mz'],reactions)+
  `<p>Residuo libre ${solved.residual.toExponential(2)} · equilibrio global [${solved.balance.map(fixed).join(', ')}] · factores ${Object.entries(frame.factors).map(([k,v])=>k+' '+v).join(' / ')}</p>
  <p>${esc(frame.warnings.join(' '))} El análisis elástico no comprueba resistencia normativa, pandeo ni segundo orden.</p>`+
  input('Diagrama 3D','effort',diag[0],diag)+'<button type="button" class="standard" id="frameJson">Exportar modelo analítico y resultados</button>',
  v=>{attachFrame(S,result,Object.keys(diagrams)[diag.indexOf(v.effort)]);switchView('three');refresh()},'Ver diagrama 3D',840)
 modal.querySelector('#frameJson').onclick=()=>saveBlob(JSON.stringify({frame,solved,rows}),d.name+'-FEM.json','application/json')
}
export function frameDialog(d,S,selected,ctx){
 const {dialog,input,check,modal,toast,transact}=ctx,targets=d.items.filter(e=>frameKinds.includes(e.k)&&!e.sourceId)
 const first=selected.find(e=>targets.includes(e))||targets[0]
 if(!first){toast('Crea al menos una viga, pilar o barra analítica.');return}
 const labels=targets.map(e=>'#'+e.id+' · '+e.type)
 const cases=[...Object.keys(combinations),...caseIds]
 const field=(title,key)=>input(title,key,'0')
 dialog('Análisis matricial 3D · Barras y acciones',
  '<div class="band">Modelo elástico lineal · 6 GDL por nudo</div><p>El eje Z es vertical. Los signos siguen los ejes globales. Las vigas se unen por su cara superior salvo desfase analítico explícito.</p>'+
  input('Combinación o caso','combo',cases[0],cases)+check('Añadir peso propio desde la densidad de materiales','self',false)+
  `<details><summary>Factores de combinación</summary><p>${Object.entries(combinations).map(([name,v])=>name+' · '+Object.entries(d.frameCombinations?.[name]||v).map(([id,f])=>esc(id)+' '+esc(String(f))).join(' / ')).join('<br>')}</p></details>`+
  '<div class="band">Asignar a una barra</div>'+input('Elemento','bar',labels[targets.indexOf(first)],labels)+input('Extremo','end','A',['A','B'])+
  input('Apoyo','support','Fijo',['Fijo','Articulado','Rodillo Z','Horquilla'])+
  '<button class="standard" id="addFrameSupport" type="button">Asignar apoyo</button>'+
  '<div class="band">Acciones · G permanente, Q variable, WL viento, SL nieve, EQ sismo estático, H hidrostática</div>'+
  input('Caso','case','Q',caseIds)+input('Distribución','kind','Puntual (kN)',['Puntual (kN)','Uniforme (kN/m)','Lineal A → B (kN/m)'])+
  '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px">'+['X','Y','Z'].map((k,i)=>field('F'+k,'v'+i)).join('')+'</div>'+
  '<div id="frameEndForces" style="display:none;grid-template-columns:repeat(3,1fr);gap:4px">'+['X','Y','Z'].map((k,i)=>field('B · '+k,'b'+i)).join('')+'</div>'+
  '<button class="standard" id="addFrameLoad" type="button">Asignar carga</button>'+
  '<p id="frameCount" role="status"></p>',
  v=>{
   const args={combo:v.combo,selfWeight:!!v.self}
   toast('Resolviendo el pórtico en segundo plano…')
   solveProjectFrame(d,args).then(result=>{
    if(ctx.doc&&ctx.doc()!==d)return
    toast('Análisis terminado.');present(d,S,result,ctx)
   }).catch(e=>dialog('Revisar el modelo analítico','<p>'+esc(e.message)+'</p>',()=>setTimeout(()=>frameDialog(d,S,selected,ctx),0),'Volver al modelo'))
  },'Calcular pórtico',680)
 const f=modal.querySelector('form'),count=()=>modal.querySelector('#frameCount').textContent=targets.length+' barras · '+d.items.filter(e=>e.k==='boundary').length+' apoyos · '+d.items.filter(e=>e.k==='loads').length+' acciones'
 count()
 f.elements.kind.onchange=()=>{modal.querySelector('#frameEndForces').style.display=f.elements.kind.value.includes('→')?'grid':'none'}
 const assign=support=>{
  const v=Object.fromEntries(new FormData(f)),id=targets[labels.indexOf(v.bar)].id
  const vec=key=>[0,1,2].map(i=>Number(v[key+i].replace(',','.')))
  const action=support?{kind:'support',support:v.support,end:v.end}:{kind:v.kind.startsWith('Puntual')?'point':'line',end:v.end,case:v.case,vector:vec('v'),endVector:v.kind.includes('→')?vec('b'):null}
  if(transact(()=>createFrameAction(d,id,action),support?'Asignar apoyo':'Asignar carga'))count()
 }
 modal.querySelector('#addFrameSupport').onclick=()=>assign(true)
 modal.querySelector('#addFrameLoad').onclick=()=>assign(false)
}
