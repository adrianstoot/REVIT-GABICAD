// Authentic Autodesk Revit 2027 Live Object Snap (OSnap), Alignment/Extension Inference Guides,
// Polar Angle Tracking, Live Double-Line Wall Preview & Dedicated Snaps Dialog.
import {dist,kinds} from './model.js'
import {domain} from './services.js'
import {snapIndex,parameter,crossing,mix,curveFoot} from './snap-index.js'
import {esc,num} from './plan.js'

export function defaultSnapConfig(){
 return {
  enabled:true,
  end:true,
  mid:true,
  inter:true,
  perp:true,
  center:true,
  quad:true,
  near:true,
  grid:true,
  align:true,
  polar:true,
  lenIncs:[1,0.5,0.1,0.05],
  angIncs:[90,45,15,5,1]
 }
}

const SNAP_META={
 end:{prio:1,label:'Punto final / Vértice',short:'SE'},
 inter:{prio:1.5,label:'Intersección',short:'SI'},
 mid:{prio:2,label:'Punto medio',short:'SM'},
 center:{prio:2,label:'Centro',short:'SC'},
 perp:{prio:2,label:'Perpendicular',short:'SP'},
 quad:{prio:3,label:'Cuadrante',short:'SQ'},
 near:{prio:5,label:'Cercano',short:'SN'},
 align:{prio:4,label:'Alineación',short:''},
 grid:{prio:6,label:'Rejilla',short:'SW'}
}

function clamp(v,lo,hi){return Math.max(lo,Math.min(hi,v))}

export function useSnap(out,c,point){
 out.p=c.p.slice();out.snapY=c.y;out.snapKind=c.kind;out.snapLabel=c.label
 out.snapShort=c.short;out.targetEl=c.el;out.snapRole=c.role
 if(point&&dist(point,c.p)>.001)out.polarAngle=Math.round((Math.atan2(c.p[1]-point[1],c.p[0]-point[0])*180/Math.PI+360)%360*10)/10
 return out
}

export function computeOSnap(D,S,map,rawP,point,ev,excludeIds=[],cursor={}){
 const cfg=S.snapConfig||defaultSnapConfig(),mode=S.snap||'auto'
 const out={p:rawP.slice(),snapKind:'',snapLabel:'',snapShort:'',alignGuides:[],polarAngle:null,targetEl:null,candidates:[]}
 if(!cfg.enabled||mode==='off'||ev?.altKey)return out
 const allow=k=>mode==='auto'?!!cfg[k]:mode.toLowerCase()==='snap'+k
 const scale=Math.max(.001,map.scale||30),level=D.levels[S.level]?.y||0
 const screen=map.screen||((p)=>p.map(n=>n*scale))
 const xy=Number.isFinite(cursor.x+cursor.y)?[cursor.x,cursor.y]:screen(rawP,level)
 const ex=new Set(excludeIds),candidates=[],segs=[],tool=cursor.tool||S.tool
 const radius=ev?.pointerType==='touch'?18:12
 const lock=ev?.shiftKey&&point?(Math.abs(point[0]-rawP[0])>Math.abs(point[1]-rawP[1])?1:0):-1
 const wallJoin=tool==='wall'&&S.autoJoin!==false&&!S.justify?.startsWith('Cara')
 const service=domain(tool)
 const activeId=cursor.hitId??cursor.ids?.[0]
 const add=(p,y,kind,el,role='axis',pos=screen(p,y))=>{
  if(!allow(kind)||!Number.isFinite(pos[0]+pos[1])||map.clipped?.(p,y))return
  const d=dist(xy,pos),near=kind==='near'
  if(d>(near&&mode==='auto'?radius*.67:radius)||lock>=0&&Math.abs(p[lock]-point[lock])>1e-6)return
  const axis=role==='axis',meta=SNAP_META[kind]
  const join=axis&&(wallJoin&&el.k==='wall'&&el.allowJoin!==false||
   ['beam','truss','brace'].includes(tool)&&['column','beam','truss','brace'].includes(el.k)||
   service&&S.connect&&service===domain(el.k))
  const penalty=map.three&&activeId&&el.id!==activeId?3:0
  const score=d+penalty+(near?7:meta.prio*.55)+(role==='mesh'?1:0)-(join&&el.l===S.level?6:0)
  const label=role==='mesh'||role==='face'&&kind==='end'?'Vértice':kind==='end'&&el.b?'Punto final':meta.label
  candidates.push({p,y,kind,el,role,d,score,label:label+(el.k==='wall'?(axis?' · Eje de muro':' · Cara de muro'):''),short:meta.short})
 }
 const index=mode==='snapGrid'?null:snapIndex(D,S,map,screen)
 if(index){
  for(const f of index.around(...xy)){
   if(ex.has(f.el.id))continue
   if(f.p){add(f.p,f.y,f.kind,f.el,f.role,f.xy);continue}
   const {a,b,y,y2,A,B,el,role}=f
   const t=clamp(parameter(xy,A,B),0,1)
   if(dist(xy,mix(A,B,t))>radius+1)continue
   if(allow('inter'))segs.push(f)
   if(allow('near')){
    // Interpolate in homogeneous coordinates under a perspective camera.
    const u=map.parameter3D?map.parameter3D(a,y,b,y2,t):t
    const p=f.curve?curveFoot(f,xy,p=>screen(p,y)):mix(a,b,u)
    add(p,y+(y2-y)*u,'near',el,role)
   }
   if(point&&allow('perp')){
    const u=parameter(point,a,b)
    if(u>=0&&u<=1){
     const p=f.curve?curveFoot(f,point,p=>p):mix(a,b,u)
     add(p,y+(y2-y)*u,'perp',el,role)
    }
   }
  }
  for(const v of cursor.vertices||[]){
   const el=index.elements.get(v.id)
   if(el&&!ex.has(el.id)&&!domain(el.k)&&!el.curve)add(v.p,v.y,'end',el,'mesh')
  }
  for(let i=0;i<segs.length;i++)for(let j=0;j<i;j++){
   const a=segs[i],b=segs[j]
   if(a.el.id===b.el.id)continue
   const c=crossing(a,b)
   if(c)add(c.p,c.y,'inter',a.el,a.role==='axis'&&b.role==='axis'?'axis':'boundary')
  }
 }
 candidates.sort((a,b)=>a.score-b.score||a.d-b.d)
 const seen=new Set()
 for(const c of candidates){
  const key=[...c.p,c.y].map(n=>Math.round(n*1e5)).join(',')
  if(!seen.has(key)){out.candidates.push(c);seen.add(key)}
 }
 if(out.candidates.length)return useSnap(out,out.candidates[(S.snapCycleIdx||0)%out.candidates.length],point)
 const step=S.step||.1,p=rawP.slice()
 if(allow('grid'))for(let i=0;i<2;i++)p[i]=Math.round(p[i]/step)*step
 if(index&&mode==='auto'&&cfg.align){
  for(let i=0;i<2;i++){
   const ref=index.aligned(rawP,i,5/scale,ex,point)
   if(ref&&i!==lock){p[i]=ref[i];out.alignGuides.push({from:ref,to:p,axis:i?'Z':'X'})}
  }
 }
 if(lock>=0)p[lock]=point[lock]
 if(point&&lock<0&&mode==='auto'&&cfg.polar&&!out.alignGuides.length){
  const r=dist(point,rawP),theta=Math.atan2(rawP[1]-point[1],rawP[0]-point[0])
  const dir=Math.round(theta/(Math.PI/4))*Math.PI/4
  if(Math.abs(theta-dir)<.06&&r>.001){
   const length=allow('grid')?Math.round(r/step)*step:r
   p[0]=point[0]+length*Math.cos(dir);p[1]=point[1]+length*Math.sin(dir)
  }
 }
 if(out.alignGuides.length){
  out.snapKind='align';out.snapLabel=out.alignGuides.length===2?'Cruce de alineaciones':'Alineación'
 }else if(allow('grid'))out.snapKind='grid'
 if(point&&dist(point,p)>.001)out.polarAngle=Math.round((Math.atan2(p[1]-point[1],p[0]-point[0])*180/Math.PI+360)%360*10)/10
 out.p=p
 return out
}

// Render Rich Revit 2027 2D OSnap Overlay: Blue Dashed Alignment Guides, Polar Angle Badge,
// Live Double-Line Wall Thickness Preview, Bold Magenta OSnap Symbol + Floating Tooltip Tag!
export function renderOSnapOverlay(hover,point,draft,S,map,level,typed,dimensionFn){
 if(!hover||!hover.p)return ''
 const screen=map.screen,s=map.scale
 const q=hover.p,b=screen(q,level)
 let out=''

 // 1. Blue dashed Revit Alignment / Extension Tracking Guides
 if(hover.alignGuides?.length){
  for(const g of hover.alignGuides){
   const sa=screen(g.from,level),sb=screen(g.to,level)
   out+=`<line x1="${sa[0].toFixed(1)}" y1="${sa[1].toFixed(1)}" x2="${sb[0].toFixed(1)}" y2="${sb[1].toFixed(1)}" stroke="#0b7285" stroke-width="1.15" stroke-dasharray="6 4" opacity=".88"/>`
   out+=`<path d="M${sa[0]-3.5} ${sa[1]-3.5}L${sa[0]+3.5} ${sa[1]+3.5}M${sa[0]+3.5} ${sa[1]-3.5}L${sa[0]-3.5} ${sa[1]+3.5}" stroke="#0b7285" stroke-width="1.1"/>`
  }
 }

 // 2. Live Drawing Geometry Preview + Listening Length & Angle Dimensions
 if(point){
  const a=screen(point,level)
  const isRect=kinds[draft?.k]?.[2]==='rect'||S.rect||S.tool==='beamSys'
  if(isRect){
   out+=`<polyline points="${[a,screen([q[0],point[1]],level),b,screen([point[0],q[1]],level),a].join(' ')}" fill="#ef00a914" stroke="#ef00a9" stroke-width="1.6"/>`
  }else if(draft?.k==='wall'||draft?.k==='duct'||draft?.k==='beam'||draft?.k==='pipe'){
   // Live Double-Line Architectural Preview showing REAL element width & location line!
   const dx=q[0]-point[0],dz=q[1]-point[1],L=Math.hypot(dx,dz)
   if(L>.01){
    const ux=dx/L,uz=dz/L,nx=-uz,nz=ux,hw=(draft.w||.25)/2
    const jOff=draft.k==='wall'&&S.justify==='Cara exterior'?hw:draft.k==='wall'&&S.justify==='Cara interior'?-hw:0
    const cA=[point[0]+nx*jOff,point[1]+nz*jOff],cB=[q[0]+nx*jOff,q[1]+nz*jOff]
    if(map.three&&draft.k==='wall'&&draft.h>0){
     const top=level+(S.depth?-1:1)*draft.h
     const capA=screen(cA,top),capB=screen(cB,top)
     out+=`<polygon data-wall-preview="3d" points="${[screen(cA,level),screen(cB,level),capB,capA].join(' ')}" fill="#228be61a" stroke="#1971c2" stroke-width="1.25" stroke-dasharray="5 3"/>`
    }
    const poly=[
     screen([cA[0]+nx*hw,cA[1]+nz*hw],level),
     screen([cB[0]+nx*hw,cB[1]+nz*hw],level),
     screen([cB[0]-nx*hw,cB[1]-nz*hw],level),
     screen([cA[0]-nx*hw,cA[1]-nz*hw],level)
    ].map(pt=>pt.map(v=>v.toFixed(1)).join(',')).join(' ')
    out+=`<polygon points="${poly}" fill="#228be624" stroke="#1971c2" stroke-width="1.5"/>`
    out+=`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#1971c2" stroke-width="1" stroke-dasharray="5 3" opacity=".8"/>`
   }
  }else{
   out+=`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#2472d9" stroke-width="1.6" opacity=".82"/>`
  }
  if(dimensionFn)out+=dimensionFn(a,b,typed||S.format(dist(point,q))+' '+S.unit)
  // Live Polar Angle Badge (Listening Angle Dimension!)
  if(hover.polarAngle!=null&&!isRect){
   const angTxt=num(hover.polarAngle,1)+'°'
   const ax=a[0]+(b[0]-a[0])*.28,ay=a[1]+(b[1]-a[1])*.28+14
   out+=`<g transform="translate(${ax.toFixed(1)} ${ay.toFixed(1)})"><rect x="-20" y="-9" width="40" height="15" rx="3" fill="#fff9db" stroke="#e67700" stroke-width=".9"/><text y="2.5" font-size="9.5" font-weight="600" text-anchor="middle" fill="#b45309">${angTxt}</text></g>`
  }
 }

 // 3. Authentic Magenta Revit OSnap Glyph + Floating Tooltip Tag!
 const sk=hover.snapKind||'grid'
 const [bx,by]=hover.snapY!=null?screen(q,hover.snapY):b
 if(!Number.isFinite(bx+by))return out
 if(map.three&&dist([bx,by],b)>3){
  out+=`<path d="M${bx} ${by}L${b}" stroke="#087eaa" stroke-dasharray="4 3" fill="none"/><circle cx="${b[0]}" cy="${b[1]}" r="3" stroke="#087eaa" fill="white"/>`
 }
 out+=`<g data-snap="${sk}" data-role="${hover.snapRole||''}" data-target="${hover.targetEl?.id||0}" data-x="${q[0]}" data-z="${q[1]}" data-y="${hover.snapY??level}" pointer-events="none">`
 if(sk==='end'){
  out+=`<rect x="${bx-5.5}" y="${by-5.5}" width="11" height="11" fill="#d6008f18" stroke="#d6008f" stroke-width="1.9"/>`
 }else if(sk==='mid'){
  out+=`<polygon points="${bx},${by-7} ${bx-6.5},${by+5} ${bx+6.5},${by+5}" fill="#d6008f18" stroke="#d6008f" stroke-width="1.9"/>`
 }else if(sk==='inter'){
  out+=`<path d="M${bx-6} ${by-6}L${bx+6} ${by+6}M${bx+6} ${by-6}L${bx-6} ${by+6}" stroke="#d6008f" stroke-width="2.1"/>`
 }else if(sk==='perp'){
  out+=`<path d="M${bx-6} ${by+5}H${bx+6}M${bx} ${by+5}V${by-6}M${bx} ${by}H${bx+4.5}V${by+5}" fill="none" stroke="#d6008f" stroke-width="1.8"/>`
 }else if(sk==='center'){
  out+=`<circle cx="${bx}" cy="${by}" r="6.5" fill="#d6008f18" stroke="#d6008f" stroke-width="1.9"/><circle cx="${bx}" cy="${by}" r="1.6" fill="#d6008f"/>`
 }else if(sk==='quad'){
  out+=`<polygon points="${bx},${by-7} ${bx+7},${by} ${bx},${by+7} ${bx-7},${by}" fill="#d6008f18" stroke="#d6008f" stroke-width="1.8"/>`
 }else if(sk==='near'){
  out+=`<polygon points="${bx-5.5},${by-5.5} ${bx+5.5},${by-5.5} ${bx-5.5},${by+5.5} ${bx+5.5},${by+5.5}" fill="none" stroke="#d6008f" stroke-width="1.6"/>`
 }else if(sk==='align'){
  out+=`<circle cx="${bx}" cy="${by}" r="4.5" fill="none" stroke="#0b7285" stroke-width="1.5"/>`
 }else{
  out+=`<path d="M${bx-4} ${by}H${bx+4}M${bx} ${by-4}V${by+4}" stroke="#b411ac" stroke-width="1.3"/>`
 }

 // Floating Tooltip Badge beside cursor for real geometric snaps (Endpoint, Midpoint, Intersection, Perp, Center, Quad, Nearest)
 if(hover.snapLabel&&sk!=='grid'){
  const h=map.three&&hover.snapY!=null?' · Z '+num(hover.snapY,2)+' m':''
  const txt=hover.snapLabel+h+(hover.candidates?.length>1?' · Tab '+((S.snapCycleIdx||0)%hover.candidates.length+1)+'/'+hover.candidates.length:'')
  const tw=txt.length*5.5+12
  const side=bx+tw+45>(map.W||Infinity)?bx-12-tw:bx+12
  const tx=clamp(side,3,(map.W||Infinity)-tw-4),ty=clamp(by<32?by+25:by-18,12,(map.H||Infinity)-10)
  out+=`<g transform="translate(${tx.toFixed(1)} ${ty.toFixed(1)})"><rect x="0" y="-10" width="${tw.toFixed(0)}" height="16" rx="2.5" fill="rgba(255,253,235,.95)" stroke="#d6008f" stroke-width=".85"/><text x="6" y="1.5" font-size="10.5" font-weight="600" fill="#86005a">${esc(txt)}</text></g>`
 }
 return out+'</g>'
}

// Dedicated Autodesk Revit "Forzados de cursor (Snaps)" Dialog (Manage -> Settings -> Snaps / Status Bar Magnet)
export function openSnapsDialog(S,{dialog,input,check,refresh,toast}){
 const cfg=S.snapConfig||defaultSnapConfig()
 dialog('Forzados de cursor (Snaps · Revit 2027)',
  `<div class="band">Control general y cotas temporales de dibujo</div>`+
  check('Forzados de cursor activados (desmarcar = SO)','enabled',cfg.enabled&&S.snap!=='off')+
  input('Incremento de rejilla (m)','step',S.step||0.1)+
  check('Rastreo polar de ángulos (0° / 45° / 90° / 135°)','polar',cfg.polar)+
  check('Líneas azules de alineación y extensión','align',cfg.align)+
  `<div class="band">Forzados de objeto (Object Snaps · Atajos de teclado)</div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 12px;margin:6px 0">`+
  check('□ Punto final / Vértice (SE)','end',cfg.end)+
  check('△ Punto medio (SM)','mid',cfg.mid)+
  check('× Intersección (SI)','inter',cfg.inter)+
  check('⊥ Perpendicular (SP)','perp',cfg.perp)+
  check('○ Centro (SC)','center',cfg.center)+
  check('◇ Cuadrante (SQ)','quad',cfg.quad)+
  check('⧖ Cercano (SN)','near',cfg.near)+
  check('⊞ Plano de trabajo / Rejilla (SW)','grid',cfg.grid)+
  `</div>
  <p class="muted">Consejo Revit: durante cualquier comando de dibujo o edición, pulsa <b>TAB</b> para alternar entre puntos de forzado superpuestos, o escribe <b>SE/SM/SI/SP/SC/SN</b> para forzar temporalmente un solo tipo.</p>`,
  v=>{
   const st=Number(String(v.step).replace(',','.'))
   if(!(st>0&&st<=10))throw Error('El incremento de rejilla debe estar entre 0,01 y 10 m.')
   S.step=st
   S.snapConfig={
    ...cfg,
    enabled:!!v.enabled,
    polar:!!v.polar,
    align:!!v.align,
    end:!!v.end,
    mid:!!v.mid,
    inter:!!v.inter,
    perp:!!v.perp,
    center:!!v.center,
    quad:!!v.quad,
    near:!!v.near,
    grid:!!v.grid
   }
   S.snap=v.enabled?'auto':'off'
   refresh()
   toast(v.enabled?'Configuración de Forzados de cursor (OSnap) actualizada.':'Forzados de cursor desactivados (SO).')
  },'Aceptar',560)
}
