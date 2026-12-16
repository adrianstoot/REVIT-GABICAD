// Steel connections (including Revit 2027.3 stiffeners), fabrication elements and parametric cuts.
import {add,get,len,angle,along,dist,make,height} from './model.js'
import {esc,num} from './plan.js'

export const connectionTypes=[
 'Placa base con rigidizadores',
 'Ángulo de cortante doble',
 'Placa extrema de momento con rigidizadores',
 'Cartela en esquina',
 'Empalme de viga con cubrejuntas',
 'Unión de tornapunta con cartela'
]
export const boltGrades=['8.8','10.9','A325','A490']
export const weldTypes=['En ángulo (Fillet)','A tope (Butt)','Tapón (Plug)','Ranura (Slot)']
export const cutTypes={
 cutsteel:'Corte recto',
 corner:'Corte de esquina (Chaflán)',
 contour:'Corte de contorno',
 cope:'Muesca de encuentro (Cope)',
 notch:'Muesca paramétrica (Notch)',
 shorten:'Acortar extremo (Shorten)'
}

export function isSteelElement(e){
 if(!e)return false
 return ['beam','column','brace','plate','truss'].includes(e.k)&&(e.mat==='Acero'||e.mat==='Grafito'||e.k==='brace'||e.k==='plate')
}

export function steelCommand(k,d,selected,S,{dialog,modal,transact,input,check,toast,begin,status,choose}){
 const cur=selected[0]
 if(k==='jointAuto'){
  const beams=d.items.filter(e=>['beam','brace','truss'].includes(e.k))
  const cols=d.items.filter(e=>e.k==='column')
  const candidates=[]
  for(const col of cols){
   const cy=d.levels[col.l].y+col.off
   if(!d.items.some(j=>j.k==='joint'&&dist(j.a,col.a)<.25&&Math.abs(height(d,j)-cy)<.25)){
    candidates.push({kind:'base',p:col.a.slice(),l:col.l,off:col.off,target:col.id,type:connectionTypes[0]})
   }
   for(const bm of beams){
    for(const end of [bm.a,bm.b]){
     if(!end||dist(end,col.a)>.35)continue
     const by=d.levels[bm.l].y+bm.off
     if(!d.items.some(j=>j.k==='joint'&&dist(j.a,end)<.25&&Math.abs(height(d,j)-by)<.25)){
      candidates.push({kind:'beamCol',p:end.slice(),l:bm.l,off:bm.off,rot:angle(bm),target:bm.id,other:col.id,type:connectionTypes[2]})
     }
    }
   }
  }
  for(let i=0;i<beams.length;i++){
   for(let j=i+1;j<beams.length;j++){
    const a=beams[i],b=beams[j]
    if(a.l!==b.l)continue
    for(const p of [a.a,a.b]){
     if(p&&[b.a,b.b].some(q=>q&&dist(p,q)<.25)&&!d.items.some(x=>x.k==='joint'&&dist(x.a,p)<.25)){
      candidates.push({kind:'beamBeam',p:p.slice(),l:a.l,off:a.off,rot:angle(a),target:a.id,other:b.id,type:connectionTypes[1]})
     }
    }
   }
  }
  return dialog('Automatización de conexiones estructurales',
   `<div class="band">Reglas de detección automática (Revit 2027)</div>
   <p>Nudos estructurales detectados sin conexión: <b>${candidates.length}</b></p>`+
   input('Tipo de unión viga-pilar','beamCol',connectionTypes[2],connectionTypes)+
   input('Tipo de placa base','baseType',connectionTypes[0],connectionTypes)+
   input('Grado de tornillería','grade','8.8',boltGrades)+
   check('Incluir rigidizadores de alma (Revit 2027.3)','stiffeners',true)+
   check('Aplicar a pilares y vigas aunque el material sea hormigón','allMats',true)+
   `<p class="muted">Si el proyecto no tiene vigas ni pilares todavía, coloca pilares o vigas y vuelve a ejecutar la automatización.</p>`,
   v=>{
    if(!candidates.length)throw Error('No se encontraron nudos de vigas o pilares libres para conectar.')
    const ids=[]
    transact(()=>{
     for(const c of candidates){
      const t=c.kind==='base'?v.baseType:v.beamCol
      const e=add(d,make('joint',c.l,{
       a:c.p,off:c.off,rot:c.rot||0,w:.42,h:.38,mat:'Acero',
       type:t,steel:{stiffeners:!!v.stiffeners,grade:v.grade,bolts:c.kind==='base'?4:6,plateT:.018,members:[c.target,c.other].filter(Boolean)}
      }))
      ids.push(e.id)
     }
    })
    choose(ids)
    toast(`Automatización: ${ids.length} conexiones creadas.`)
   },'Ejecutar automatización',540)
 }
 if(k==='joint'){
  return dialog('Conexión estructural',
   '<div class="band">Conexión paramétrica de acero</div>'+
   input('Tipo de conexión','type',connectionTypes[0],connectionTypes)+
   input('Anchura de pletina (mm)','w',420)+
   input('Altura / Canto (mm)','h',380)+
   input('Espesor pletina (mm)','t',18)+
   input('N.º de tornillos','bolts',4)+
   input('Calidad de tornillos','grade','8.8',boltGrades)+
   check('Incluir rigidizadores (Revit 2027.3)','stiffeners',true),
   v=>{
    const w=Number(v.w)/1000,h=Number(v.h)/1000,t=Number(v.t)/1000,bolts=Math.max(2,Math.min(24,Math.round(Number(v.bolts)||4)))
    if(!(w>.05&&h>.05&&t>.002))throw Error('Indique medidas válidas en milímetros.')
    if(cur&&['column','beam','brace','plate'].includes(cur.k)){
     const pos=cur.a.slice()
     transact(()=>{
      const e=add(d,make('joint',cur.l,{a:pos,off:cur.off,rot:angle(cur),w,h,mat:'Acero',type:v.type,steel:{stiffeners:!!v.stiffeners,grade:v.grade,bolts,plateT:t,members:[cur.id]}}))
      S.ids=[e.id]
     })
     return
    }
    begin('joint',{type:v.type,w,h,mat:'Acero',steel:{stiffeners:!!v.stiffeners,grade:v.grade,bolts,plateT:t}})
   },cur&&['column','beam','brace','plate'].includes(cur.k)?'Colocar en selección':'Colocar en vista',520)
 }
 if(['bolts','anchor','holes'].includes(k)){
  const title=k==='bolts'?'Tornillos de fabricación':k==='anchor'?'Anclajes estructurales':'Patrón de agujeros'
  return dialog(title,
   '<div class="band">Patrón paramétrico</div>'+
   input('Diámetro (mm)','dia',k==='anchor'?24:20)+
   input('Filas','rows',2)+
   input('Columnas','cols',2)+
   input('Separación X (mm)','sx',120)+
   input('Separación Y (mm)','sy',120)+
   (k!=='holes'?input('Calidad','grade','8.8',boltGrades):'')+
   (k==='anchor'?input('Longitud de empotramiento (mm)','embed',350):''),
   v=>{
    const dia=Number(v.dia),rows=Math.max(1,Math.min(12,Math.round(Number(v.rows)))),cols=Math.max(1,Math.min(12,Math.round(Number(v.cols))))
    const sx=Number(v.sx)/1000,sy=Number(v.sy)/1000,embed=Number(v.embed||120)/1000
    if(!(dia>=6&&dia<=64&&sx>.01&&sy>.01))throw Error('Revise diámetro y separaciones.')
    const w=Math.max(.12,(cols-1)*sx+dia/500+.06),h=k==='anchor'?embed:.08
    const spec={dia,rows,cols,sx,sy,grade:v.grade||'',embed}
    const label=k==='bolts'?`Tornillos M${dia} ${v.grade} (${rows}×${cols})`:k==='anchor'?`Anclajes M${dia} L=${Math.round(embed*1000)} (${rows}×${cols})`:`Agujeros Ø${dia} (${rows}×${cols})`
    if(cur&&['plate','beam','column','footing','joint'].includes(cur.k)){
     const pos=cur.b?along(cur,len(cur)/2):cur.a.slice()
     transact(()=>{
      const e=add(d,make(k,cur.l,{a:pos,off:k==='anchor'?cur.off-embed+0.08:cur.off+cur.h,rot:angle(cur),w,h,mat:'Acero',type:label,steel:spec,targetId:cur.id}))
      S.ids=[e.id]
     })
     return
    }
    begin(k,{type:label,w,h,mat:'Acero',steel:spec})
   },cur?'Aplicar en elemento':'Colocar',490)
 }
 if(k==='shear'||k==='weld'){
  const isShear=k==='shear'
  return dialog(isShear?'Conectores de cortante (Shear Studs)':'Soldadura de fabricación',
   '<div class="band">Parámetros</div>'+
   (isShear?input('Diámetro vástago (mm)','dia',19)+input('Altura conector (mm)','studH',125)+input('Separación longitudinal (mm)','step',200)+input('Filas por ala','rows',2):
   input('Tipo de soldadura','wtype',weldTypes[0],weldTypes)+input('Garganta a (mm)','throat',6)+input('Ubicación','loc','Taller',['Taller','Obra'])),
   v=>{
    const spec=isShear?{dia:Number(v.dia)||19,studH:(Number(v.studH)||125)/1000,step:Math.max(.05,(Number(v.step)||200)/1000),rows:Math.max(1,Math.min(4,Math.round(Number(v.rows)||2)))}:{wtype:v.wtype,throat:Number(v.throat)||6,loc:v.loc}
    const label=isShear?`Conectores Ø${spec.dia} @ ${Math.round(spec.step*1000)} mm`:`Soldadura ${v.wtype} a=${spec.throat} mm`
    if(cur&&cur.b&&['beam','plate','brace','truss'].includes(cur.k)){
     transact(()=>{
      const e=add(d,make(k,cur.l,{a:cur.a.slice(),b:cur.b.slice(),off:cur.off+cur.h,w:isShear?.04:.025,h:isShear?spec.studH:.025,mat:'Acero',type:label,steel:spec,targetId:cur.id}))
      S.ids=[e.id]
     })
     return
    }
    begin(k,{type:label,w:isShear?.04:.025,h:isShear?spec.studH:.025,mat:'Acero',steel:spec})
   },cur?.b?'Aplicar en viga':'Trazar línea',480)
 }
 if(Object.hasOwn(cutTypes,k)){
  const target=cur&&['beam','column','brace','plate','truss','wall'].includes(cur.k)?cur:null
  if(!target){
   begin(k)
   status(`Seleccione una viga, pilar o pletina para aplicar ${cutTypes[k]}.`)
   return
  }
  return steelCutDialog(k,d,target,{dialog,transact,input,toast})
 }
}

export function steelCutDialog(k,d,target,{dialog,transact,input,toast}){
 const title=cutTypes[k]||'Corte paramétrico'
 dialog(title,
  `<div class="band">${esc(target.type)} · ID ${target.id}</div>`+
  input('Extremo / Zona','end','Inicio',['Inicio','Final','Ambos extremos'])+
  input(k==='shorten'?'Acortamiento / Extensión (mm, negativo alarga)':'Profundidad de corte (mm)','depth',k==='shorten'?120:80)+
  (k!=='shorten'?input('Anchura / Radio de muesca (mm)','width',100):'')+
  (k==='corner'?input('Tipo de esquina','shape','Chaflán rectilíneo',['Chaflán rectilíneo','Chaflán cóncavo','Redondeo convexo']):''),
  v=>{
   const depth=Number(String(v.depth).replace(',','.'))/1000
   const width=Number(String(v.width||100).replace(',','.'))/1000
   if(!Number.isFinite(depth)||Math.abs(depth)>5)throw Error('Indique una medida válida en milímetros.')
   return transact(()=>{
    if(target.pin)throw Error('El elemento está bloqueado.')
    target.steelCuts??=[]
    target.steelCuts.push({kind:k,end:v.end,depth,width,shape:v.shape||''})
    if(k==='shorten'&&target.b){
     const L=len(target)
     if(v.end==='Inicio'||v.end==='Ambos extremos')if(L-depth>.1)target.a=along(target,depth)
     if(v.end==='Final'||v.end==='Ambos extremos')if(len(target)-depth>.1)target.b=along(target,len(target)-depth)
    }else if(k==='shorten'&&!target.b){
     if(target.h-depth>.1)target.h-=depth
    }
    const pos=v.end==='Final'&&target.b?target.b.slice():target.a.slice()
    add(d,make('steelCut',target.l,{a:pos,off:target.off,rot:angle(target),w:Math.max(.08,Math.abs(width)),h:Math.max(.08,Math.abs(depth)),mat:'Acero',type:title,targetId:target.id,steel:{kind:k,end:v.end,depth,width,shape:v.shape||''}}))
   })
  },'Aplicar corte',480)
}

export function steelGeometry3D(e,{box,rod,line,c,h,w,L,x,z,frame,steel}){
 const k=e.k,s=e.steel||{}
 if(k==='joint'){
  const t=s.plateT||.018
  box(0,t/2,0,w,t,w,'#528ec4')
  box(0,h/2,0,.02,h,w*.7,'#528ec4')
  if(s.stiffeners!==false){
   for(const side of [-1,1]){
    box(side*w*.26,h*.28,0,.014,h*.55,w*.68,'#6ea8dc')
    box(0,h*.28,side*w*.26,w*.68,h*.55,.014,'#6ea8dc')
   }
  }
  const n=Math.max(2,Math.min(12,s.bolts||4)),half=Math.ceil(n/2)
  for(let i=0;i<half;i++)for(const side of [-1,1]){
   const px=(half===1?0:(i/(half-1)-.5)*w*.72),pz=side*w*.34
   rod([px,-.01,pz],[px,t+.035,pz],.014,'#2d3844')
  }
 }else if(k==='bolts'||k==='anchor'||k==='holes'){
  const rows=s.rows||2,cols=s.cols||2,sx=s.sx||.12,sy=s.sy||.12,r=(s.dia||20)/2000
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
   const px=(i-(cols-1)/2)*sx,pz=(j-(rows-1)/2)*sy
   if(k==='holes')rod([px,0,pz],[px,.04,pz],r,'#1f2429')
   else if(k==='anchor'){
    rod([px,0,pz],[px,h,pz],r,'#334354')
    box(px,h-.015,pz,r*3.2,.022,r*3.2,'#4f667d')
    box(px,.015,pz,r*2.6,.02,r*2.6,'#4f667d')
   }else{
    rod([px,-.03,pz],[px,.05,pz],r,'#3b4b5c')
    box(px,.04,pz,r*3,.018,r*3,'#58738f')
   }
  }
 }else if(k==='shear'){
  const step=s.step||.2,rows=s.rows||2,r=(s.dia||19)/2000,n=Math.max(1,Math.min(80,Math.floor(L/step)))
  for(let i=0;i<=n;i++)for(let j=0;j<rows;j++){
   const px=-x+i*L/Math.max(1,n),pz=rows===1?0:(j-(rows-1)/2)*.08
   rod([px,0,pz],[px,h,pz],r,'#6e7d8a')
   box(px,h,pz,r*2.4,.014,r*2.4,'#8998a6')
  }
 }else if(k==='weld'){
  rod([-x,h/2,0],[x,h/2,0],Math.max(.008,(s.throat||6)/1000),'#d4622b')
  for(let t=-x;t<x;t+=Math.max(.05,L/60))line([t,0,-.02],[t+.025,h,.02],'#ff9944')
 }else if(k==='steelCut'){
  const d=Math.max(.05,Math.abs(s.depth||h)),wd=Math.max(.05,Math.abs(s.width||w))
  line([-wd/2,0,-wd/2],[wd/2,0,-wd/2],'#c43b2f');line([wd/2,0,-wd/2],[wd/2,d,wd/2],'#c43b2f')
  line([wd/2,d,wd/2],[-wd/2,d,wd/2],'#c43b2f');line([-wd/2,d,wd/2],[-wd/2,0,-wd/2],'#c43b2f')
 }
}
