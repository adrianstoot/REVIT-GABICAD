// Authentic Autodesk Revit 2027 Live Object Snap (OSnap), Alignment/Extension Inference Guides,
// Polar Angle Tracking, Live Double-Line Wall Preview & Dedicated Snaps Dialog.
import {len,dist,project,along,kinds} from './model.js'
import {intersectLines} from './geometry-ops.js'
import {computeLevelWallMiters} from './wall-joins.js'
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

export function computeOSnap(D,S,map,rawP,point,ev,excludeIds=[]){
 const cfg=S.snapConfig||defaultSnapConfig()
 const mode=S.snap||'auto'
 const off=!cfg.enabled||mode==='off'
 const scale=Math.max(5,map?.scale||30)
 const tol=18/scale // Generous 18px Revit magnetic OSnap aperture!
 const alignTol=9/scale
 const out={p:rawP.slice(),snapKind:'',snapLabel:'',snapShort:'',alignGuides:[],polarAngle:null,targetEl:null,candidates:[]}
 if(off)return out

 const only=k=>mode==='auto'?!!cfg[k]:(
  (k==='end'&&mode==='snapEnd')||
  (k==='mid'&&mode==='snapMid')||
  (k==='inter'&&mode==='snapInter')||
  (k==='perp'&&mode==='snapPerp')||
  (k==='center'&&mode==='snapCenter')||
  (k==='quad'&&mode==='snapQuad')||
  (k==='near'&&mode==='snapNear')||
  (k==='grid'&&mode==='snapGrid')
 )

 const exSet=new Set(excludeIds)
 const visibleItems=D.items.filter(e=>!exSet.has(e.id)&&(e.l===S.level||e.k==='grid')&&S.visible(e))
 const levelWalls=visibleItems.filter(e=>e.k==='wall'&&e.b)
 const wallMiters=computeLevelWallMiters(levelWalls)

 const candidates=[]
 const addCand=(pt,kind,el,customTol=tol)=>{
  if(!pt||!Number.isFinite(pt[0])||!Number.isFinite(pt[1]))return
  const d0=dist(pt,rawP)
  if(d0<=customTol){
   const meta=SNAP_META[kind]||{prio:5,label:kind,short:''}
   candidates.push({p:[pt[0],pt[1]],kind,prio:meta.prio,d:d0,label:meta.label,short:meta.short,el})
  }
 }

 const segs=[] // Linear segments for intersections & nearest/perp
 const refPts=[] // Key anchor points for blue dashed alignment tracking guides

 if(mode!=='snapGrid'){
  for(const e of visibleItems){
   const md=kinds[e.k]?.[2]
   const isRect=md==='rect'
   const isLine=md==='line'||e.k==='grid'
   if(e.b&&!isRect)segs.push(e)

   // 1. Endpoints & Vertices (SE) — including wall miter corners & polygon vertices!
   if(only('end')){
    addCand(e.a,'end',e)
    refPts.push(e.a)
    if(e.b){addCand(e.b,'end',e);refPts.push(e.b)}
    if(e.k==='wall'){
     const m=wallMiters.get(e.id)
     if(m){
      for(const cp of [m.leftA,m.leftB,m.rightB,m.rightA]){
       addCand(cp,'end',e,tol*.85)
       refPts.push(cp)
      }
     }
    }
    if(e.poly?.length>=3){
     for(const vp of e.poly){addCand(vp,'end',e);refPts.push(vp)}
    }else if(isRect&&e.b){
     const c1=[e.b[0],e.a[1]],c2=[e.a[0],e.b[1]]
     addCand(c1,'end',e);addCand(c2,'end',e)
     refPts.push(c1,c2)
    }
   }else{
    refPts.push(e.a)
    if(e.b)refPts.push(e.b)
   }

   // 2. Midpoints (SM) — every line, wall, beam, duct, pipe, grid, AND every polygon/rect edge!
   if(only('mid')){
    if(e.b&&!isRect){
     addCand([(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2],'mid',e)
    }else if(e.poly?.length>=3){
     for(let i=0;i<e.poly.length;i++){
      const p1=e.poly[i],p2=e.poly[(i+1)%e.poly.length]
      addCand([(p1[0]+p2[0])/2,(p1[1]+p2[1])/2],'mid',e)
     }
    }else if(isRect&&e.b){
     const mx=(e.a[0]+e.b[0])/2,mz=(e.a[1]+e.b[1])/2
     addCand([mx,e.a[1]],'mid',e);addCand([mx,e.b[1]],'mid',e)
     addCand([e.a[0],mz],'mid',e);addCand([e.b[0],mz],'mid',e)
    }
   }

   // 3. Centers (SC) — columns, equipment, trees, rooms, pools, slabs, footings!
   if(only('center')){
    if(md==='point')addCand(e.a,'center',e)
    else if(isRect&&e.b)addCand([(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2],'center',e)
   }

   // 4. Quadrants (SQ) — circular elements (trees, columns, risers, round tables)
   if(only('quad')&&md==='point'&&e.w>0.08){
    const r=e.w/2
    addCand([e.a[0]+r,e.a[1]],'quad',e,tol*.8)
    addCand([e.a[0]-r,e.a[1]],'quad',e,tol*.8)
    addCand([e.a[0],e.a[1]+r],'quad',e,tol*.8)
    addCand([e.a[0],e.a[1]-r],'quad',e,tol*.8)
   }

   // 5. Perpendicular (SP) — exact perpendicular foot from active drawing origin `point` onto segment!
   if(only('perp')&&point&&e.b&&!isRect){
    const tp=project(e,point)
    if(tp>=-0.02&&tp<=len(e)+0.02)addCand(along(e,clamp(tp,0,len(e))),'perp',e,tol*1.15)
   }

   // 6. Nearest (SN) — closest point along any edge (lower priority than end/inter/mid/center/perp!)
   if(only('near')&&e.b&&!isRect){
    const tn=clamp(project(e,rawP),0,len(e))
    addCand(along(e,tn),'near',e,mode==='snapNear'?tol*2.2:tol*.72)
   }
  }

  // 7. Intersections (SI) — exact crossing of any two linear elements (walls, grids, beams, ducts, pipes, lines)!
  if(only('inter')&&segs.length<=160){
   for(let i=0;i<segs.length;i++){
    const a=segs[i],La=len(a)
    for(let j=i+1;j<segs.length;j++){
     const b=segs[j],ip=intersectLines(a.a,a.b,b.a,b.b)
     if(!ip)continue
     const ta=project(a,ip),tb=project(b,ip)
     if(ta>=-.1&&ta<=La+.1&&tb>=-.1&&tb<=len(b)+.1){
      addCand(ip,'inter',a,tol*1.1)
     }
    }
   }
  }
 }

 // Deduplicate nearly identical snap candidates and sort:
 // Discrete point snaps (end/mid/inter/center/perp/quad) always beat continuous fallback (near).
 // Among discrete snaps, pick the closest to cursor (tie-break within 4px by Revit priority: end > mid > inter > center > perp > quad).
 const tiePx=4/scale
 candidates.sort((a,b)=>{
  const aNear=a.kind==='near'?1:0,bNear=b.kind==='near'?1:0
  if(aNear!==bNear)return aNear-bNear
  if(Math.abs(a.d-b.d)<=tiePx)return a.prio-b.prio
  return a.d-b.d
 })
 const unique=[]
 for(const c of candidates){
  if(!unique.some(u=>u.kind===c.kind&&dist(u.p,c.p)<.01))unique.push(c)
 }
 out.candidates=unique

 if(unique.length){
  const idx=Math.max(0,(S.snapCycleIdx||0)%unique.length)
  const win=unique[idx]
  out.p=win.p.slice()
  out.snapKind=win.kind
  out.snapLabel=win.label
  out.snapShort=win.short
  out.targetEl=win.el||null
 }else{
  // No direct point/edge snap -> Check Blue Dashed Alignment Tracking Guides (X, Z, Virtual Intersection & Collinear Extension!)
  let p=rawP.slice()
  if(cfg.align&&mode==='auto'){
   let bestX=null,bestZ=null
   for(const rp of refPts){
    if(point&&dist(rp,point)<.01)continue
    const dx=Math.abs(rawP[0]-rp[0]),dz=Math.abs(rawP[1]-rp[1])
    if(dx<alignTol&&(!bestX||dx<bestX.d))bestX={d:dx,ref:rp}
    if(dz<alignTol&&(!bestZ||dz<bestZ.d))bestZ={d:dz,ref:rp}
   }
   if(bestX){p[0]=bestX.ref[0];out.alignGuides.push({from:bestX.ref,to:[p[0],p[1]],axis:'X'})}
   if(bestZ){p[1]=bestZ.ref[1];out.alignGuides.push({from:bestZ.ref,to:[p[0],p[1]],axis:'Z'})}
   if(bestX&&bestZ){
    out.alignGuides[0].to=p.slice();out.alignGuides[1].to=p.slice()
    out.snapKind='inter';out.snapLabel='Intersección de alineación'
   }else if(bestX||bestZ){
    out.snapKind='align';out.snapLabel='Línea de alineación'
   }
  }
  // Polar Angle Tracking & Zoom-Adaptive Listening Length Increments when drawing from `point`
  if(point&&(cfg.polar||ev?.shiftKey)){
   const dx=p[0]-point[0],dz=p[1]-point[1],rLen=Math.hypot(dx,dz)
   if(rLen>.03){
    const rawDeg=Math.atan2(dz,dx)*180/Math.PI
    const stepDeg=ev?.shiftKey?90:45
    const snappedDeg=Math.round(rawDeg/stepDeg)*stepDeg
    const diffDeg=Math.abs(rawDeg-snappedDeg)
    if(ev?.shiftKey||diffDeg<=3.8){
     const rad=snappedDeg*Math.PI/180
     // Apply Revit zoom-adaptive listening length increment (when not locked onto an alignment guide)
     let effLen=rLen
     if(!out.alignGuides.length&&cfg.grid){
      const inc=scale>140?0.05:scale>60?0.1:scale>25?0.25:0.5
      effLen=Math.max(inc,Math.round(rLen/inc)*inc)
     }
     p=[point[0]+Math.cos(rad)*effLen,point[1]+Math.sin(rad)*effLen]
     out.polarAngle=((snappedDeg%360)+360)%360
     if(!out.snapKind){out.snapKind='grid';out.snapLabel=out.polarAngle+'°'}
    }
   }
  }else if(!out.alignGuides.length&&(only('grid')||mode==='auto')){
   const step=S.step||0.1
   p=p.map(n=>Math.round(n/step)*step)
   out.snapKind='grid';out.snapLabel='Rejilla'
  }
  out.p=p
 }

 // Also compute live polar angle display whenever `point` is active
 if(point&&out.polarAngle==null){
  const dx=out.p[0]-point[0],dz=out.p[1]-point[1]
  if(Math.hypot(dx,dz)>.02)out.polarAngle=Math.round((((Math.atan2(dz,dx)*180/Math.PI)%360)+360)%360*10)/10
 }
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
 const bx=b[0],by=b[1]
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
  const txt=hover.snapLabel+(hover.snapShort?' ('+hover.snapShort+')':'')
  const tw=txt.length*5.9+12
  const tx=bx+12,ty=by-18
  out+=`<g transform="translate(${tx.toFixed(1)} ${ty.toFixed(1)})"><rect x="0" y="-10" width="${tw.toFixed(0)}" height="16" rx="2.5" fill="rgba(255,253,235,.95)" stroke="#d6008f" stroke-width=".85"/><text x="6" y="1.5" font-size="9.5" font-weight="600" fill="#86005a">${esc(txt)}</text></g>`
 }
 return out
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
