// Interactive Canvas Manipulation (Revit 2027): Draggable Grips, Flip Controls, Witness Temporary Dimensions,
// Live Ghost Previews, True Interactive Rotate/Mirror/Offset/Array & Status Bar Selection Filters.
import {domain,portLevel} from './services.js'
import {kinds,get,len,angle,along,dist,project,height,annotation} from './model.js'
import {esc,num,dimension} from './plan.js'

const RAD2DEG=180/Math.PI

export function defaultSelToggles(){
 return {links:true,underlay:true,pinned:true,face:true,drag:true}
}

export function isLinkElement(d,id){
 if(!id)return false
 const e=get(d,id)
 if(e?.k==='ifcRef')return true
 return (d.links||[]).some(l=>l.ids?.includes(id))
}

export function pointNearRectBorder(e,p,tol){
 if(e.poly?.length>=3){
  for(let i=0;i<e.poly.length;i++){
   const a=e.poly[i],b=e.poly[(i+1)%e.poly.length]
   const seg={a,b}
   if(dist(along(seg,project(seg,p)),p)<=tol)return true
  }
  return false
 }
 const minX=Math.min(e.a[0],e.b[0]),maxX=Math.max(e.a[0],e.b[0])
 const minZ=Math.min(e.a[1],e.b[1]),maxZ=Math.max(e.a[1],e.b[1])
 const nearX=Math.abs(p[0]-minX)<=tol||Math.abs(p[0]-maxX)<=tol
 const nearZ=Math.abs(p[1]-minZ)<=tol||Math.abs(p[1]-maxZ)<=tol
 return (nearX&&p[1]>=minZ-tol&&p[1]<=maxZ+tol)||(nearZ&&p[0]>=minX-tol&&p[0]<=maxX+tol)
}

export function filterSelectableIds(d,S,ids,p,scale){
 const tog=S.selToggles||defaultSelToggles()
 const tol=Math.max(.22,12/Math.max(scale||20,1))
 return ids.filter(id=>{
  const e=get(d,id)
  if(!e||S.filter.includes(e.k))return false
  if(!tog.pinned&&e.pin)return false
  if(!tog.links&&isLinkElement(d,id))return false
  if(!tog.underlay&&e.l!==S.level&&e.k!=='grid'&&S.underlay!=null&&e.l===S.underlay)return false
  if(!tog.face&&kinds[e.k][2]==='rect'&&p&&!pointNearRectBorder(e,p,tol))return false
  return true
 })
}

export function selectionCentroid(d,ids){
 const list=ids.map(id=>get(d,id)).filter(Boolean)
 if(!list.length)return [0,0]
 let sx=0,sz=0,n=0
 for(const e of list){
  if(e.poly?.length>=3){for(const p of e.poly){sx+=p[0];sz+=p[1];n++}}
  else if(e.b){sx+=e.a[0]+e.b[0];sz+=e.a[1]+e.b[1];n+=2}
  else{sx+=e.a[0];sz+=e.a[1];n++}
 }
 return n?[sx/n,sz/n]:[0,0]
}

export function rotatePoint(p,c,rad){
 const dx=p[0]-c[0],dz=p[1]-c[1],cs=Math.cos(rad),sn=Math.sin(rad)
 return [c[0]+dx*cs-dz*sn,c[1]+dx*sn+dz*cs]
}

export function mirrorPoint(p,a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],L2=dx*dx+dz*dz
 if(L2<1e-9)return p.slice()
 const ux=dx/Math.sqrt(L2),uz=dz/Math.sqrt(L2)
 const vx=p[0]-a[0],vz=p[1]-a[1]
 const proj=vx*ux+vz*uz
 const fx=a[0]+proj*ux,fz=a[1]+proj*uz
 return [2*fx-p[0],2*fz-p[1]]
}

export function applyRotation(d,items,center,rad){
 const idSet=new Set(items.map(e=>e.id))
 for(const e of items){
  if(e.pin)throw Error('El elemento está bloqueado.')
  if(e.host){if(!idSet.has(e.host))e.flip=!e.flip;continue}
  e.a=rotatePoint(e.a,center,rad)
  if(e.b)e.b=rotatePoint(e.b,center,rad)
  else e.rot=(e.rot||0)+rad
  if(e.poly?.length)e.poly=e.poly.map(pt=>rotatePoint(pt,center,rad))
 }
}

export function applyMirror(d,items,axisA,axisB,copy,addFn,cloneFn){
 const idSet=new Set(items.map(e=>e.id))
 const axisAng=Math.atan2(axisB[1]-axisA[1],axisB[0]-axisA[0])
 const outIds=[]
 if(copy){
  const hostMap=new Map(),ordered=[...items].sort((a,b)=>Number(!!a.host)-Number(!!b.host))
  for(const orig of ordered){
   const e=addFn(d,cloneFn(orig));e.pin=false
   hostMap.set(orig.id,e.id);outIds.push(e.id)
   if(e.host){
    if(hostMap.has(e.host))e.host=hostMap.get(e.host)
    e.flip=!e.flip
    continue
   }
   e.a=mirrorPoint(e.a,axisA,axisB)
   if(e.b)e.b=mirrorPoint(e.b,axisA,axisB)
   else e.rot=2*axisAng-(e.rot||0)
   if(e.poly?.length)e.poly=e.poly.map(pt=>mirrorPoint(pt,axisA,axisB))
  }
 }else{
  for(const e of items){
   if(e.pin)throw Error('El elemento está bloqueado.')
   outIds.push(e.id)
   if(e.host){if(!idSet.has(e.host))e.flip=!e.flip;continue}
   e.a=mirrorPoint(e.a,axisA,axisB)
   if(e.b)e.b=mirrorPoint(e.b,axisA,axisB)
   else e.rot=2*axisAng-(e.rot||0)
   if(e.poly?.length)e.poly=e.poly.map(pt=>mirrorPoint(pt,axisA,axisB))
  }
 }
 return outIds
}

export function offsetSide(e,p){
 const r=angle(e),nx=-Math.sin(r),nz=Math.cos(r)
 const cross=(p[0]-e.a[0])*nx+(p[1]-e.a[1])*nz
 return cross>=0?1:-1
}

export function computeOffsetSegment(e,side,distance){
 const r=angle(e),nx=-Math.sin(r)*side*distance,nz=Math.cos(r)*side*distance
 return {a:[e.a[0]+nx,e.a[1]+nz],b:[e.b[0]+nx,e.b[1]+nz]}
}

// Compute Revit-style Temporary Witness Dimensions for a single selected element in plan view
export function computeWitnessDims(d,S,e){
 const out=[]
 if(!e)return out
 const md=kinds[e.k][2]
 // 1. Hosted Door / Window: distances along host wall to start/end or neighboring openings
 if(e.host){
  const host=get(d,e.host)
  if(!host)return out
  const L=len(host)
  const peers=d.items.filter(o=>o.host===host.id&&o.id!==e.id&&S.visible(o))
  let leftRef=0,rightRef=L
  for(const o of peers){
   if(o.t<e.t&&o.t>leftRef)leftRef=o.t
   if(o.t>e.t&&o.t<rightRef)rightRef=o.t
  }
  const td=d.extraSettings?.tempDims||{}
  const byOpening=td.openings==='Huecos'
  const halfW=byOpening?(e.w||0)/2:0
  const dLeft=Math.max(.02,e.t-halfW-leftRef),dRight=Math.max(.02,rightRef-(e.t+halfW))
  const side=Math.max(.55,host.w*.5+.45)
  if(dLeft>.05)out.push({
   idx:0,kind:'hostLeft',label:S.format(dLeft),val:dLeft,
   p1:along(host,leftRef,-side),p2:along(host,e.t-halfW,-side),
   w1:along(host,leftRef,0),w2:along(host,e.t-halfW,0),
   apply:(targetDist)=>{e.t=leftRef+targetDist+halfW}
  })
  if(dRight>.05)out.push({
   idx:1,kind:'hostRight',label:S.format(dRight),val:dRight,
   p1:along(host,e.t+halfW,-side),p2:along(host,rightRef,-side),
   w1:along(host,e.t+halfW,0),w2:along(host,rightRef,0),
   apply:(targetDist)=>{e.t=rightRef-targetDist-halfW}
  })
  return out
 }
 // 2. Linear Wall / Beam / Pipe / Duct / Grid: nearest parallel wall or grid on each side
 if(md==='line'&&e.b){
  const r=angle(e),ux=Math.cos(r),uz=Math.sin(r),nx=-uz,nz=ux
  const mid=[(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2]
  let bestPos=null,bestNeg=null
  for(const o of d.items){
   if(o.id===e.id||!o.b||!S.visible(o))continue
   if(o.k!=='grid'&&o.l!==e.l)continue
   if(!['wall','glass','grid','beam','ref'].includes(o.k))continue
   const ro=angle(o)
   const dot=Math.abs(Math.cos(ro-r))
   if(dot<.995)continue // not parallel
   const omid=[(o.a[0]+o.b[0])/2,(o.a[1]+o.b[1])/2]
   const signed=(omid[0]-mid[0])*nx+(omid[1]-mid[1])*nz
   const ad=Math.abs(signed)
   if(ad<.15||ad>20)continue
   // check slight overlap along parallel axis
   const projA=(o.a[0]-e.a[0])*ux+(o.a[1]-e.a[1])*uz
   const projB=(o.b[0]-e.a[0])*ux+(o.b[1]-e.a[1])*uz
   const minO=Math.min(projA,projB),maxO=Math.max(projA,projB)
   if(maxO<-2||minO>len(e)+2)continue
   const hitPt=[mid[0]+nx*signed,mid[1]+nz*signed]
   const rec={o,signed,ad,hitPt}
   if(signed>0&&(!bestPos||ad<bestPos.ad))bestPos=rec
   if(signed<0&&(!bestNeg||ad<bestNeg.ad))bestNeg=rec
  }
  const tdW=d.extraSettings?.tempDims?.walls||'Ejes'
  const addW=(rec,idx)=>{
   if(!rec)return
   const faceSub=tdW.startsWith('Caras')?((e.w||0)+(rec.o.w||0))/2:0
   const effDist=Math.max(.02,rec.ad-faceSub)
   const shiftSign=rec.signed>0?-1:1
   out.push({
    idx,kind:'wallShift',label:S.format(effDist),val:effDist,
    p1:mid,p2:rec.hitPt,w1:mid,w2:rec.hitPt,
    apply:(targetDist)=>{
     const delta=(targetDist+faceSub-rec.ad)*shiftSign
     e.a[0]+=nx*delta;e.a[1]+=nz*delta;e.b[0]+=nx*delta;e.b[1]+=nz*delta
    }
   })
  }
  addW(bestPos,0);addW(bestNeg,1)
  return out
 }
 // 3. Point Element: X & Z distance to nearest vertical & horizontal walls or grids
 if(md==='point'){
  let bestX=null,bestZ=null
  for(const o of d.items){
   if(o.id===e.id||!o.b||!S.visible(o))continue
   if(o.k!=='grid'&&o.l!==e.l)continue
   if(!['wall','glass','grid','ref'].includes(o.k))continue
   const isVert=Math.abs(o.a[0]-o.b[0])<.08
   const isHorz=Math.abs(o.a[1]-o.b[1])<.08
   if(isVert){
    const rx=o.a[0],dx=e.a[0]-rx,ad=Math.abs(dx)
    if(ad>.05&&ad<15&&(!bestX||ad<bestX.ad))bestX={rx,dx,ad,p2:[rx,e.a[1]]}
   }
   if(isHorz){
    const rz=o.a[1],dz=e.a[1]-rz,ad=Math.abs(dz)
    if(ad>.05&&ad<15&&(!bestZ||ad<bestZ.ad))bestZ={rz,dz,ad,p2:[e.a[0],rz]}
   }
  }
  if(bestX)out.push({
   idx:0,kind:'ptX',label:S.format(bestX.ad),val:bestX.ad,
   p1:e.a,p2:bestX.p2,w1:e.a,w2:bestX.p2,
   apply:(targetDist)=>{e.a[0]=bestX.rx+Math.sign(bestX.dx||1)*targetDist}
  })
  if(bestZ)out.push({
   idx:1,kind:'ptZ',label:S.format(bestZ.ad),val:bestZ.ad,
   p1:e.a,p2:bestZ.p2,w1:e.a,w2:bestZ.p2,
   apply:(targetDist)=>{e.a[1]=bestZ.rz+Math.sign(bestZ.dz||1)*targetDist}
  })
 }
 return out
}

// Render interactive grips, flip controls, and temporary witness dimensions onto the SVG overlay
export function renderSelectionControls(d,S,map,isPlan){
 if(!S.ids.length||S.tool)return {svg:'',witness:[]}
 const screen=map.screen
 const e=get(d,S.ids[0])
 if(!e)return {svg:'',witness:[]}
 let out='',witness=[]
 const md=kinds[e.k][2]
 const y=height(d,e)+(isPlan?0:e.h)

 // 1. Temporary Witness Dimensions (plan view, single selection)
 if(isPlan&&S.ids.length===1&&!e.pin){
  witness=computeWitnessDims(d,S,e)
  for(const w of witness){
   const s1=screen(w.p1,y),s2=screen(w.p2,y)
   const L=Math.hypot(s2[0]-s1[0],s2[1]-s1[1])
   if(L<18)continue
   const r=Math.atan2(s2[1]-s1[1],s2[0]-s1[0])*RAD2DEG
   const lbl=w.label
   const bw=Math.max(30,lbl.length*6.8+8)
   out+=`<g transform="translate(${s1[0]} ${s1[1]})rotate(${r})" stroke="#1263dc" fill="none" stroke-width=".9">
    <path d="M0 -6V6M${L} -6V6M0 0H${L}" stroke-dasharray="3 2"/>
    <rect x="-3" y="-3" width="6" height="6" fill="#fff" stroke="#1263dc"/>
    <rect x="${L-3}" y="-3" width="6" height="6" fill="#fff" stroke="#1263dc"/>
    <g class="witnessHit" data-witness="${w.idx}" pointer-events="all" cursor="pointer" transform="translate(${L/2} 0) rotate(${Math.abs(r)>90?180:0})">
     <rect x="${-bw/2}" y="-9" width="${bw}" height="17" rx="3" fill="var(--paper)" stroke="#1263dc" stroke-width="1"/>
     <text y="3.5" font-size="10.5" font-weight="600" text-anchor="middle" stroke="none" fill="#1263dc">${esc(lbl)}</text>
    </g>
   </g>`
  }
 }

 // 2. Interactive Grips (single selection on plan, or line endpoints on 3D)
 if(S.ids.length===1&&!e.pin){
  const grip=(pt,key,shape='circle')=>{
   const [sx,sy]=screen(pt,!isPlan&&domain(e.k)?portLevel(d,e,key==='b'?1:0):y)
   if(shape==='diamond')return `<g data-grip="${key}" pointer-events="all" cursor="grab" transform="translate(${sx} ${sy})"><polygon points="0,-6.5 6.5,0 0,6.5 -6.5,0" fill="#ffffff" stroke="#0055cc" stroke-width="2"/></g>`
   return `<circle data-grip="${key}" pointer-events="all" cursor="grab" cx="${sx}" cy="${sy}" r="5.5" fill="#ffffff" stroke="#0055cc" stroke-width="2"/>`
  }
  if(e.poly?.length>=3){
   e.poly.forEach((pt,i)=>{out+=grip(pt,'poly:'+i)})
  }else if(md==='line'&&e.b){
   out+=grip(e.a,'a')+grip(e.b,'b')
  }else if(md==='rect'&&e.b){
   const corners=[e.a,[e.b[0],e.a[1]],e.b,[e.a[0],e.b[1]]]
   corners.forEach((pt,i)=>{out+=grip(pt,'rect:'+i)})
  }else if(md==='host'&&isPlan){
   out+=grip(e.a,'host','diamond')
  }else if(md==='point'&&!annotation(e.k)){
   out+=grip(e.a,'pt','diamond')
  }
 }

 // 3. In-Canvas Blue Flip Controls (Revit ⇄ arrows) on Plan View
 if(isPlan&&S.ids.length===1&&!e.pin){
  if(e.k==='wall'&&e.b){
   const mid=along(e,len(e)/2,e.w/2+18/Math.max(map.scale,1))
   const [fx,fy]=screen(mid,y),r=angle(e)*RAD2DEG+90
   out+=`<g data-flip="wall" pointer-events="all" cursor="pointer" transform="translate(${fx} ${fy})rotate(${r})">
    <title>Voltear orientación del muro (Espacio)</title>
    <circle r="10" fill="rgba(255,255,255,.92)" stroke="#1263dc" stroke-width="1.2"/>
    <path d="M-6 -2.5H6M3 -5.5L6 -2.5L3 0.5M6 2.5H-6M-3 -0.5L-6 2.5L-3 5.5" fill="none" stroke="#1263dc" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
   </g>`
  }else if(e.host&&(e.k==='door'||e.k==='window')){
   const host=get(d,e.host)
   if(host){
    const r=angle(host)*RAD2DEG
    const pHand=along(host,e.t,host.w/2+18/Math.max(map.scale,1))
    const pFace=along(host,e.t,-(host.w/2+18/Math.max(map.scale,1)))
    const [hx,hy]=screen(pHand,y),[fx,fy]=screen(pFace,y)
    out+=`<g data-flip="hand" pointer-events="all" cursor="pointer" transform="translate(${hx} ${hy})rotate(${r})">
     <title>Voltear mano izquierda/derecha</title>
     <circle r="9.5" fill="rgba(255,255,255,.92)" stroke="#1263dc" stroke-width="1.2"/>
     <path d="M-5.5 -2H5.5M2.5 -5L5.5 -2L2.5 1M5.5 2H-5.5M-2.5 -1L-5.5 2L-2.5 5" fill="none" stroke="#1263dc" stroke-width="1.4" stroke-linecap="round"/>
    </g>
    <g data-flip="face" pointer-events="all" cursor="pointer" transform="translate(${fx} ${fy})rotate(${r+90})">
     <title>Voltear apertura interior/exterior</title>
     <circle r="9.5" fill="rgba(255,255,255,.92)" stroke="#1263dc" stroke-width="1.2"/>
     <path d="M-5.5 -2H5.5M2.5 -5L5.5 -2L2.5 1M5.5 2H-5.5M-2.5 -1L-5.5 2L-2.5 5" fill="none" stroke="#1263dc" stroke-width="1.4" stroke-linecap="round"/>
    </g>`
   }
  }
 }
 return {svg:out,witness}
}

// Render live ghost geometry for Move, Copy, Rotate, Mirror, Offset, Grip Drag & Direct Element Drag
export function renderGhostElements(d,items,transformPt,map,level,color='#1677ff'){
 const screen=map.screen
 let out=''
 for(const e of items){
  if(e.host)continue
  const y=height(d,e)
  if(e.poly?.length>=3){
   const pts=e.poly.map(pt=>screen(transformPt(pt),y).join(',')).join(' ')
   out+=`<polygon points="${pts}" fill="${color}22" stroke="${color}" stroke-width="1.6" stroke-dasharray="6 3"/>`
  }else if(e.b&&kinds[e.k][2]==='rect'){
   const c=[e.a,[e.b[0],e.a[1]],e.b,[e.a[0],e.b[1]]].map(pt=>screen(transformPt(pt),y).join(',')).join(' ')
   out+=`<polygon points="${c}" fill="${color}20" stroke="${color}" stroke-width="1.5" stroke-dasharray="6 3"/>`
  }else if(e.b){
   const a=screen(transformPt(e.a),y),b=screen(transformPt(e.b),y)
   out+=`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${color}" stroke-width="${Math.max(2,Math.min(10,(e.w||.15)*map.scale))}" stroke-dasharray="6 3" opacity=".75"/>`
  }else{
   const a=screen(transformPt(e.a),y),r=Math.max(6,(e.w||.4)*map.scale/2)
   out+=`<circle cx="${a[0]}" cy="${a[1]}" r="${r}" fill="${color}22" stroke="${color}" stroke-width="1.5" stroke-dasharray="5 3"/>`
  }
 }
 return out
}

export function renderModifyOverlay(d,S,map,level,tool,point,hover,typed,selList,pivot){
 const screen=map.screen
 let out=''
 // Interactive Rotate (RO)
 if(tool==='rotate'&&selList.length){
  const piv=pivot||selectionCentroid(d,S.ids)
  const [px,py]=screen(piv,level)
  out+=`<g data-grip="pivot" pointer-events="all" cursor="move" transform="translate(${px} ${py})">
   <circle r="8" fill="rgba(255,255,255,.92)" stroke="#e8590c" stroke-width="1.8"/>
   <path d="M-11 0H11M0 -11V11" stroke="#e8590c" stroke-width="1.4"/>
  </g>`
  if(hover){
   const [hx,hy]=screen(hover.p,level)
   if(!point){
    out+=`<line x1="${px}" y1="${py}" x2="${hx}" y2="${hy}" stroke="#1677ff" stroke-width="1.4" stroke-dasharray="6 3"/>`
   }else{
    const [sx,sy]=screen(point,level)
    const a0=Math.atan2(point[1]-piv[1],point[0]-piv[0])
    const a1=Math.atan2(hover.p[1]-piv[1],hover.p[0]-piv[0])
    let diff=a1-a0
    while(diff>Math.PI)diff-=Math.PI*2
    while(diff<-Math.PI)diff+=Math.PI*2
    const typedDeg=typed?Number(typed.replace(',','.')):NaN
    const rad=Number.isFinite(typedDeg)&&typed!==''?typedDeg*Math.PI/180:diff
    out+=renderGhostElements(d,selList,pt=>rotatePoint(pt,piv,rad),map,level,'#1677ff')
    out+=`<line x1="${px}" y1="${py}" x2="${sx}" y2="${sy}" stroke="#1677ff" stroke-width="1.3" stroke-dasharray="5 3"/>`
    out+=`<line x1="${px}" y1="${py}" x2="${hx}" y2="${hy}" stroke="#e8590c" stroke-width="1.6"/>`
    const R=Math.min(70,Math.max(28,Math.hypot(sx-px,sy-py)*.55))
    const x1=px+Math.cos(a0)*R,y1=py+Math.sin(a0)*R,x2=px+Math.cos(a0+rad)*R,y2=py+Math.sin(a0+rad)*R
    out+=`<path d="M${x1} ${y1} A${R} ${R} 0 ${Math.abs(rad)>Math.PI?1:0} ${rad>=0?1:0} ${x2} ${y2}" fill="none" stroke="#e8590c" stroke-width="1.6"/>`
    const midA=a0+rad/2,lx=px+Math.cos(midA)*(R+18),ly=py+Math.sin(midA)*(R+18)
    const degTxt=typed?typed+'°':num(rad*RAD2DEG,1)+'°'
    out+=`<rect x="${lx-24}" y="${ly-9}" width="48" height="17" rx="3" fill="var(--paper)" stroke="#e8590c"/><text x="${lx}" y="${ly+3.5}" font-size="10.5" font-weight="700" text-anchor="middle" fill="#e8590c">${esc(degTxt)}</text>`
   }
  }
  return out
 }
 // Mirror - Draw Axis (DM)
 if(tool==='mirrorLine'&&selList.length&&point&&hover){
  const a=screen(point,level),b=screen(hover.p,level)
  out+=renderGhostElements(d,selList,pt=>mirrorPoint(pt,point,hover.p),map,level,'#9c36b5')
  out+=`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#d6336c" stroke-width="1.8" stroke-dasharray="10 4 2 4"/>`
  return out
 }
 // Mirror - Pick Axis (MM)
 if(tool==='mirror'&&selList.length&&hover){
  const ref=hover.ids?.map(i=>get(d,i)).find(e=>e?.b&&kinds[e.k][2]==='line')
  if(ref){
   const a=screen(ref.a,level),b=screen(ref.b,level)
   out+=renderGhostElements(d,selList,pt=>mirrorPoint(pt,ref.a,ref.b),map,level,'#9c36b5')
   out+=`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#d6336c" stroke-width="2.4" stroke-dasharray="10 4"/>`
  }
  return out
 }
 // Offset (OF): parallel dashed preview on left/right side of hovered line/wall
 if(tool==='offset'&&hover){
  const ref=hover.host||hover.ids?.map(i=>get(d,i)).find(e=>e?.b&&kinds[e.k][2]==='line')
  if(ref){
   const side=offsetSide(ref,hover.p),distM=Math.max(.05,Number(S.offsetDist)||1)
   const {a:oa,b:ob}=computeOffsetSegment(ref,side,distM)
   const sa=screen(oa,level),sb=screen(ob,level)
   out+=`<line x1="${sa[0]}" y1="${sa[1]}" x2="${sb[0]}" y2="${sb[1]}" stroke="#1677ff" stroke-width="${Math.max(2,ref.w*map.scale)}" stroke-dasharray="7 4" opacity=".82"/>`
   const mid1=screen([(ref.a[0]+ref.b[0])/2,(ref.a[1]+ref.b[1])/2],level)
   const mid2=screen([(oa[0]+ob[0])/2,(oa[1]+ob[1])/2],level)
   out+=dimension(mid1,mid2,S.format(distM)+' '+S.unit,false,0,'#1677ff')
  }
  return out
 }
 // Move (MV) / Copy (CO) live ghost preview
 if(['move','copy'].includes(tool)&&point&&hover&&selList.length){
  const delta=[hover.p[0]-point[0],hover.p[1]-point[1]]
  out+=renderGhostElements(d,selList,pt=>[pt[0]+delta[0],pt[1]+delta[1]],map,level,'#1677ff')
  return out
 }
 return out
}

// Render Revit-authentic Status Bar right-side selection toggles with red X overlay when OFF
export function statusSelectionTogglesHTML(S){
 const tog=S.selToggles||defaultSelToggles()
 const defs=[
  ['links','Seleccionar vínculos','M5 10a3 3 0 0 1 0-6h3M11 4a3 3 0 0 1 0 6H8M6 7h4'],
  ['underlay','Seleccionar elementos subyacentes','M2 10l6 3 6-3M2 7l6 3 6-3M2 4l6 3 6-3 6 3'],
  ['pinned','Seleccionar elementos bloqueados','M8 2v5l2 2H6l2-2V2M8 9v5'],
  ['face','Seleccionar elementos por cara','M3 3h10v10H3zM5 5h6v6H5z'],
  ['drag','Arrastrar elementos en selección','M8 2v12M2 8h12M6 4l2-2 2 2M6 12l2 2 2-2M4 6l-2 2 2 2M12 6l2 2-2 2']
 ]
 return defs.map(([key,title,dPath])=>{
  const on=tog[key]!==false
  return `<button class="selToggle ${on?'on':'off'}" data-seltoggle="${key}" title="${esc(title)}: ${on?'Activado':'Desactivado'}" aria-label="${esc(title)}" aria-pressed="${on}">
   <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><path d="${dPath}"/>${on?'':'<path d="M10 10l5 5M15 10l-5 5" stroke="#d92626" stroke-width="2"/>'}</svg>
  </button>`
 }).join('')
}
