import {commands,groups} from './ribbon'
import {labels,english} from './classic'
import {extra,caption27,names27} from './catalog27'
import {icon} from './icons'
import atlas from './modern-atlas.json'
import {esc} from './plan'

Object.assign(english,caption27)
Object.assign(labels,{home:'Home',undo:'Undo',redo:'Redo',search:'Search',open:'Open',save:'Save',print:'Print',dxf:'Export DXF',obj:'Export OBJ',stl:'Export STL',csv:'Export CSV',box:'Selection Box'})
for(const [key,[name,en,ic]] of Object.entries(extra)){
 commands[key]={key,name,ic:ic||key,short:''}
 labels[key]=en
}
Object.assign(labels,{site:'Toposolid',mirrorLine:'Mirror - Draw Axis',table:'Table',ref:'Ref Plane',review:'Review Warnings',ruler:'Measure',zoomIn:'Zoom In',zoomOut:'Zoom Out',fit:'Zoom to Fit'})
export function label27(k,en=false){
 const name=names27[k]||commands[k]?.name||k
 return en?labels[k]||english[name]||name:name
}
export function glyph(k,size=16){
 const key=size<=18&&atlas['sm'+k]?'sm'+k:atlas[k]?k:commands[k]?.ic||k
 if(!atlas[key])return icon(key,size)
 return `<img draggable="false" class="ico pixel modernGlyph" width="${size}" height="${size}" src="data:image/png;base64,${atlas[key]}" alt="">`
}
// Single keys are 32 px tools. Arrays are stacks. @ = two large icon rows,
// # = three small icon rows, * = separate action and flyout.
const model=['Modelo','text','line','group*'], openings=['Hueco','byface','shaft','opening','vertical','dormer']
const datum=['Referencia','level','grid'],work=['Plano de trabajo','plane*','show','ref','viewer']
const bars=['Refuerzo','rebar','rebarPath','rebarMorph','rebarArea','mesh','meshSheet','cover']
const modify=[
 ['Propiedades',['@type','@props']],['Portapapeles','paste*',['#cut','#clipboard','#match']],
 ['Geometría',['cope','cutGeo','join'],['#unjoin','#switchJoin','#linework'],['#wallJoin','#beamJoin','#demolish']],
 ['Controles','activate'],['Modificar',['@align','@move'],['@offset','@copy'],['@mirror','@rotate'],['@mirrorLine','@trim'],['#split','#array','#trimSingle'],['#splitGap','#scaleEdit','#trimMulti'],['#unpin','#pin','#delete']],
 ['Vista',['#hide*','#paint*','#profile'],['#box','#lines','#reset']],['Medir',['@ruler*','@dim']],
 ['Crear',['@assembly','@createGroup'],['@parts','@similar']]
]
export const tabs27={
 Arquitectura:[['Construir','wall*','door','window','sofa*','column*','roof*','ceiling','floor*','glass','curtain','mullion'],['Circulación','rail*','ramp','stairs*'],model,['Habitación y área','room','separator','tag*','area*','areaBound','areaTag*'],openings,datum,work],
 Estructura:[['Estructura','beam','structwall*','column*','floor*','truss','brace','beamSys'],['Conexión','joint','jointAuto'],['Cimentación','footing','basewall','slab'],['Modelo','sofa*','text','line','group*'],openings,datum,work],
 Hormigón:[bars,['Configuración','coverConfig','rebarConfig'],['Detallado de prefabricado','preSplit','preMount','preRebar','preSheet','preShop','preCAM'],['Configuración de prefabricado','preConfig','preCFS'],work],
 Acero:[['Conexión','joint','jointAuto'],['Elementos de fabricación','plate','bolts','anchor','holes','shear','weld'],['Cortes','contour','cutsteel','corner'],['Cortes paramétricos','notch','shorten','cope'],['Modificar',['#move','#copy','#rotate'],['#mirror','#array','#delete']],['Modelo','steel','steelcol','line','group*'],work],
 Sistemas:[...groups.Sistemas.slice(0,2),['Modelador de P&ID','pid'],['Mecánica','machine'],['Fontanería y tuberías','pipe','pipePlace','parallel','fitting','pipeaccessory','flexPipe','plumbing','sanitary'],['Protección contra incendios','sprinkler'],groups.Sistemas[4],model,datum,work,['Redes',['mepView','networks','sizing']]],
 Insertar:[['Gestionar','links'],['Vincular','link','ifc','linkcad','topo','dwf','decal','cloud','coord','linkpdf','linkimg','extProps'],['Importar','import','gbxml','importpdf','importImage','importGBI'],['Cargar desde biblioteca','load','family','lib','addGroup','fromfile*']],
 Anotar:[groups.Anotar[0],['Detalle','detailLine','region','sofa*','revision','detailGroup*','insulation'],groups.Anotar[2],['Etiqueta','categoryTag','allTags','multiTag','materialTag','areaTag','tag','refTag','tread','keynote'],['Relleno de color','legend'],['Símbolo','symbol','span','beamAnno','stairPath']],
 Analizar:[['Modelo analítico estructural','member','anaPanel','anaLink','boundary','loads'],['Herramientas','automation'],['Espacios y zonas','space','spaceSep','spaceTag','zoneName','zone'],['Informes y tablas','panels','schedule','ductReport','pipeReport'],groups.Analizar[4],['Relleno de color',['colorDuct','colorPipe','legend']],['Optimización energética','energy',['energyView','simulation','results']],['Análisis de ruta','pathTravel'],work],
 'Masa y emplazamiento':[['Masa conceptual','massShow','mass','massPlace'],['Modelo por cara','faceGlass','faceRoof','faceWall','faceFloor'],['Modelar emplazamiento','site','tree*','parking'],['Modificar emplazamiento','subdivide','propertyLine','graded','siteLabel'],work],
 Colaborar:[['Solicitudes de edición','requests'],['Administrar colaboración','collab','users','%workset'],['Sincronizar','sync','reload','relinquish'],['Gestionar modelos','workMonitor','history','backup','publish'],['Coordinar','monitor','compare','coordConfig','reconcile','audit','coordChange'],['Comunicar','issues']],
 Vista:[['Gráficos','viewTemplate',['visibility','viewFilter','thin'],['#graphics','#shadow','#darkCanvas']],['Presentación','render','renderGallery'],['Crear','three*','section','callout',['drafting','elevation*','plan*'],['duplicate*','legends','schedule*'],'scope'],['Composición de plano',['sheet','titleBlock','revisionSheet'],['guide','matchline','refTag'],'viewport'],['Ventanas','switch','closeViews',['replicate','single','tile'],'ui*']],
 Gestionar:[['Configuración','materials','objectstyle','snapSet','info','parametersService','params','sharedParams','globalParams','transfer','purge','units','structuralSettings',['mepSettings','panelTemplates','settings*']],['Ubicación del proyecto',['place','coordinates*','position*']],['Opciones de diseño','designOptions',['designAdd','designPick']],['Diseño generativo','studyNew','studyOpen'],['Gestionar proyecto','links','decalTypes','startView'],['Proceso por fases','phase'],['Selección',['saveSelection','loadSelection','editSelection']],['Consultar',['selectionIds','selectId','review']],['Macros','macroManager','macroSecurity'],['Programación visual','dynamo','player']],
 Complementos:[['Herramientas externas','external*'],['Entrega BIM',['auditIDS','classBIM','estimateBC3'],['axisIFC','issuesBCF','solidOC']],...groups.Complementos,['GABI',['tree','plant','pool'],['saveas','export','print']]],
 Modificar:modify
}
const compact={
 'Construir':['wall*','door','window','sofa*','column*',['roof*','ceiling','floor*'],['glass','curtain','mullion']],
 'Hueco':['byface','shaft',['opening','vertical','dormer']],
 'Plano de trabajo':['plane*',['show','ref','viewer']],
 'Climatización':['duct',['placeholder','fitduct','ductaccessory'],['convertFlex','flex','air']],
 'Fontanería y tuberías':['pipe',['pipePlace','parallel','fitting'],['pipeaccessory','flexPipe','plumbing'],'sanitary'],
 'Electricidad':['cable',['tray','conduit','parallelC'],['trayFitting','conduitFitting','panel'],['device*','light*']],
 'Cota':['dim','linear','angular',['radial','diameter','arc'],['spot','coordinate','slope']],
 'Detalle':['detailLine',['region','sofa*','detailGroup*'],['revision','insulation']],
 'Etiqueta':['categoryTag','allTags',['multiTag','materialTag','areaTag'],['tag','refTag','tread'],'keynote'],
 'Vincular':['link','ifc','linkcad',['topo','dwf','decal'],['cloud','coord','linkpdf'],['linkimg','extProps']]
}
const narrow={
 'Climatización':['duct',['#placeholder','#fitduct','#ductaccessory'],['#convertFlex','#flex','#air']],
 'Fontanería y tuberías':['pipe',['#pipePlace','#parallel','#fitting'],['#pipeaccessory','#flexPipe','#plumbing'],'sanitary'],
 'Electricidad':['cable',['#tray','#conduit','#parallelC'],['#trayFitting','#conduitFitting','#panel'],['#device*','#light*']],
 'Cota':['dim','linear','angular',['#radial','#diameter','#arc'],['#spot','#coordinate','#slope']],
 'Detalle':['detailLine',['#region','#sofa*','#detailGroup*'],['#revision','#insulation']],
 'Etiqueta':['categoryTag','allTags',['#multiTag','#materialTag','#areaTag'],['#tag','#refTag','#tread'],'keynote'],
 'Construir':['wall*','door','window','sofa*','column*',['#roof*','#ceiling','#floor*'],['#glass','#curtain','#mullion']],
 'Vincular':['link','ifc','linkcad',['#topo','#dwf','#decal'],['#cloud','#coord','#linkpdf'],['#linkimg','#extProps']]
}
const manageTools=['materials','objectstyle','snapSet','info','parametersService','params','sharedParams','globalParams','transfer','purge','units',['#structuralSettings','#mepSettings','#panelTemplates'],'settings*']
const narrowManage=['materials',['#objectstyle','#snapSet','#info'],['#parametersService','#sharedParams','#globalParams'],'params',['#transfer','#purge'],'units',['#structuralSettings','#mepSettings','#panelTemplates'],'settings*']
const priority=['Plano de trabajo','Referencia','Modelo','Habitación y área','Circulación','Hueco','Fontanería y tuberías','Climatización','Electricidad','Cota','Detalle','Etiqueta','Configuración','Construir','Vincular']
const clean=s=>s.replace(/[#@*]/g,'')
function stacked(keys){
 const result=[]
 for(let i=0;i<keys.length;i+=3)result.push(keys.slice(i,i+3))
 return result
}
export function panelTools(tab,name,keys,fold){
 const config=tab==='Gestionar'&&name==='Configuración'
 if(fold===1)return config?manageTools:compact[name]||stacked(keys.flat())
 if(fold===3)return config?narrowManage:narrow[name]||keys
 return keys
}
const font=typeof document==='undefined'?null:document.createElement('canvas').getContext('2d')
if(font)font.font='12px "Segoe UI"'
const widths=new Map()
function measure(s){
 if(!widths.has(s))widths.set(s,Math.ceil(font.measureText(s).width))
 return widths.get(s)
}
function wrap(s){
 const parts=s.split(' ')
 if(parts.length<2)return [s]
 let best=[s],score=Infinity
 for(let i=1;i<parts.length;i++){
  const p=[parts.slice(0,i).join(' '),parts.slice(i).join(' ')],w=Math.max(...p.map(measure))
  if(w<score){score=w;best=p}
 }
 return best
}
const dimensions={wall:41,door:42,window:48,sofa:90,column:59,roof:47,ceiling:42,floor:47,glass:49,curtain:42,mullion:49,
 rail:54,ramp:43,stairs:38,text:43,line:37,group:53,room:42,separator:52,tag:53,area:43,areaBound:55,areaTag:44,
 byface:36,shaft:40,opening:37,vertical:48,dormer:46,level:38,grid:36,plane:36,show:42,ref:38,viewer:42}
function active(s,k){
 return (!s.tool&&k==='select')||(s.tool&&s.tool===k)||({thin:s.thin,props:s.showProps,show:s.grid,shadow:s.shadows,darkCanvas:s.darkCanvas,straight:!s.rect&&s.drawMode==='straight',rectangle:s.rect||['floor','roof','ceiling','site','room','mass','shaft','pool'].includes(s.tool),polyIn:s.drawMode==='polyIn',polyOut:s.drawMode==='polyOut',circle:s.drawMode==='circle',arcStart:s.drawMode==='arcStart',arcCenter:s.drawMode==='arcCenter',arcTangent:s.drawMode==='arcTangent',arcFillet:s.drawMode==='arcFillet',ellipse:s.drawMode==='ellipse',spline:s.drawMode==='spline',pickLine:s.drawMode==='pickLine',pickFace:s.drawMode==='pickFace',pickWall:s.drawMode==='pickWall',sideIn:s.justify==='Cara interior',sideOut:s.justify==='Cara exterior',upHeight:!s.depth,depth:s.depth,autoJoin:s.autoJoin,joinMode:s.autoJoin,issues:s.showIssues,massShow:s.showMass,lines:s.showHiddenLines,activate:s.showAllDims})[k]
}
function tool(s,enabled,raw,mini=false){
 const key=clean(raw),name=label27(key,s.en),split=raw.endsWith('*'),on=enabled(key)
 const pair=raw.startsWith('@'),iconOnly=pair||raw.startsWith('#')
 const lines=mini||key==='select'?[name]:wrap(name)
 const w=key==='select'?(s.en?44:62):Math.max(38,...lines.map((t,i)=>measure(t)+(i&&split?21:8)),s.en&&s.tab==='Arquitectura'?dimensions[key]||0:0)
 const kind=iconOnly?pair?'pair':'square':mini?'small':'large'
 const drop=split?`<button class="drop" data-drop="${key}" aria-label="${s.en?'Options for':'Opciones de'} ${esc(name)}" aria-haspopup="menu" ${on||['paste','hide','paint','external','coordinates','position'].includes(key)?'':'disabled'}><i></i></button>`:''
 return `<div class="unit ${kind} ${active(s,key)?'pressed':''} ${split?'divided':''}" ${kind==='large'?'style="width:'+w+'px"':''}><button data-c="${key}" aria-label="${esc(name)}" ${on?'':'disabled'}>${glyph(key,mini&&!pair?16:32)}${iconOnly?'':'<span>'+lines.map(esc).join('<br>')+'</span>'}</button>${drop}</div>`
}
const launches={Seleccionar:'filters','Habitación y área':'quant',Gráficos:'graphics',Texto:'find',Fabricación:'fabrication','Cargar desde biblioteca':'lib',Climatización:'networks',Electricidad:'networks','Fontanería y tuberías':'networks',Importar:'importGBI',Cota:'units',Etiqueta:'allTags',Configuración:'settings',Geometría:'snapSet'}
function renderPanel(s,enabled,[name,...keys],index,context,inputs,fold=0){
 const title=s.en?english[name]||name:name
 const launch=launches[name]
 const cap=launch?( ['Seleccionar','Habitación y área','Cota','Etiqueta'].includes(name)?`<button data-c="${launch}">${title}<i></i></button>`:`${title}<button class="launch" data-c="${launch}" aria-label="${label27(launch,s.en)}">↘</button>`):title
 const panelClass=`group27 ${context?'contextual':''} ${fold===2?'folded':''}`
 const outer=content=>`<div class="${panelClass}" role="group" aria-label="${title}" data-index="${index}" data-panel="${name}">${content}</div>`
 if(fold===2){
  const first=clean(keys.flat()[0])
  return outer(`<button class="fold" data-fold="${index}" aria-haspopup="menu">${glyph(first,24)}<span>${s.presentation==='titles'?esc(title):wrap(title).map(esc).join('<br>')}</span><i></i></button>`)
 }
 keys=panelTools(s.tab,name,keys,fold)
 const content=keys.map(k=>Array.isArray(k)?`<div class="col27">${k.map(a=>tool(s,enabled,a,true)).join('')}</div>`:k.startsWith('%')?inputs[k.slice(1)]:tool(s,enabled,k)).join('')
 return outer(`<div class="row27">${content}</div><div class="foot27">${cap}</div>`)
}
export function ribbon27(bar,s,enabled,inputs,extras){
 const standard=[['Seleccionar','select'],...tabs27[s.tab]], all=[...standard,...extras]
 const make=(i,fold)=>renderPanel(s,enabled,all[i],i,i>=standard.length,inputs,fold)
 bar.dataset.presentation=s.presentation||'full'
 bar.innerHTML=all.map((_,i)=>make(i,s.presentation?2:0)).join('')
 bar.scrollLeft=0
 if(!bar.hidden&&!s.presentation){
  const widths=Array.from(bar.children,c=>c.offsetWidth),available=bar.clientWidth
  let total=widths.reduce((a,b)=>a+b,0)
  const order=standard.map(([t],i)=>i).slice(1).reverse().sort((i,j)=>(priority.indexOf(all[i][0])+1||100)-(priority.indexOf(all[j][0])+1||100))
  function shrink(i,fold){
   const original=bar.children[i]
   original.insertAdjacentHTML('afterend',make(i,fold))
   const next=original.nextElementSibling,w=next.offsetWidth
   if(w>=widths[i]){next.remove();return}
   original.remove();total+=w-widths[i];widths[i]=w
  }
  if(s.tab!=='Modificar'){
   for(const i of order){
    if(total<=available)break
    if((s.tab==='Gestionar'&&all[i][0]==='Configuración')||!all[i].slice(1).some(k=>Array.isArray(k)||k.startsWith('%')))shrink(i,1)
   }
   for(const i of order){
    if(total<=available)break
    if(narrow[all[i][0]]||(s.tab==='Gestionar'&&all[i][0]==='Configuración'))shrink(i,3)
   }
  }
  const foldFirst=['Plano de trabajo','Referencia','Modelo','Modelador de P&ID','Protección contra incendios','Macros','Diseño generativo','Opciones de diseño','Programación visual','Ubicación del proyecto','Símbolo','Relleno de color','Electricidad']
  order.sort((i,j)=>(foldFirst.indexOf(all[i][0])+1||100)-(foldFirst.indexOf(all[j][0])+1||100))
  for(const i of order){
   if(total<=available)break
   if(s.tab==='Modificar'&&['Modificar','Propiedades'].includes(all[i][0]))continue
   shrink(i,2)
  }
  if(total>available&&s.tool)bar.scrollLeft=bar.scrollWidth
 }
 return i=>make(i,0)
}


