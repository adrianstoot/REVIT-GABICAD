// Phase X: Complex Parametric Stairs (Straight / L / U / Helical Spiral with Sloped Carriage Stringers,
// Continuous Waist Slab, Balusters & Helical Handrails) + Complex Curtain Walls (Slanted/Tilted,
// Curved Arc/NURBS, Non-Orthogonal/Angled U-V Diagrid Mullions & Spandrel/Glazed Panels)!
import {stepCount} from './stair-layout.js'
import * as T from 'three'
import {len,height} from './model.js'
import {sampleWallCurve} from './nurbs-math.js'

// ============================================================================
// 1. COMPLEX PARAMETRIC STAIRS (STRAIGHT / EN L / EN U / CARACOL HELICOIDAL)
// ============================================================================
export function complexStairStats(e){
 const shape=e.stairShape||'Recta'
 const h=Math.max(.5,Number(e.h)||3.0)
 const n=stepCount(e)
 const R=h/n
 const L=Math.max(1.2,len(e))
 const w=Math.max(.75,Number(e.w)||1.2)
 const spiralDeg=Math.max(90,Math.min(720,Number(e.spiralAngle)||360))
 let H
 if(shape==='Caracol'){
  const walkR=Math.max(.45,w*.68)
  H=Math.max(.22,(spiralDeg*Math.PI/180)*walkR/n)
 }else if(shape==='En U'||shape==='En L'){
  const run1=Math.floor(n/2)
  H=(L-w)/run1
 }else{
  H=L/n
 }
 const blondel=2*R+H
 const ok=blondel>=.58&&blondel<=.66
 const stringer=e.stairStringer||'Zancas laterales'
 const turn=e.stairTurn||'Derecha'
 const balusters=e.stairBalusters!==false
 return {n,R,H,blondel,ok,shape,stringer,turn,balusters,spiralDeg}
}

export function buildComplexStair3D(e,{box,rod,c,h,w,L,x,z,frame}){
 const shape=e.stairShape||'Recta'
 const turn=(e.stairTurn||'Derecha')==='Izquierda'?-1:1
 const stringer=e.stairStringer||'Zancas laterales'
 const balusters=e.stairBalusters!==false
 const n=stepCount(e),dh=h/n
 const strCol='#4f565d'
 const woodOrStep=c

 const addSlopedStringer=(p0,p1,zOff,thick=.07,depth=.26)=>{
  const dx=p1[0]-p0[0],dy=p1[1]-p0[1],dz=p1[2]-p0[2]
  const dist=Math.hypot(dx,dy,dz)||.01
  const mx=(p0[0]+p1[0])/2,my=(p0[1]+p1[1])/2,mz=(p0[2]+p1[2])/2+zOff
  const dir=new T.Vector3(dx,dy,dz).normalize()
  const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(1,0,0),dir)
  box(mx,my,mz,dist,depth,thick,strCol,false,q)
 }

 // ---- HELICAL / SPIRAL STAIRCASE WITH CENTRAL MAST, FAN TREADS, BALUSTERS & HELICAL RAIL ----
 if(shape==='Caracol'){
  const rad=Math.max(.85,w)
  const poleR=Math.max(.09,Math.min(.25,Number(e.innerRadius)||.13))
  const spiralRad=(Math.max(90,Math.min(720,Number(e.spiralAngle)||360))*Math.PI)/180
  rod([0,0,0],[0,h+1.05,0],poleR,strCol)
  // Base flange & top cap on central structural column
  box(0,.025,0,poleR*3.2,.05,poleR*3.2,strCol)
  box(0,h+1.06,0,poleR*2.5,.04,poleR*2.5,strCol)

  let prevOuter=null,prevInner=null,prevStr=null
  const stepAngle=spiralRad/n
  for(let i=0;i<n;i++){
   const a=turn*i*stepAngle,y=(i+.5)*dh
   const midR=(poleR+rad)/2,treadLen=rad-poleR
   const arcChord=Math.max(.22,rad*Math.abs(stepAngle)*1.18)
   const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-a)
   // Wedge-profile layered tread (narrow inner neck + wider outer fan tread)
   box(Math.cos(a)*midR,y,Math.sin(a)*midR,treadLen,.065,arcChord*.62,woodOrStep,true,q)
   box(Math.cos(a)*(poleR+treadLen*.72),y+.005,Math.sin(a)*(poleR+treadLen*.72),treadLen*.54,.055,arcChord,woodOrStep,true,q)
   // Under-tread structural bracket / spine ring
   if(stringer!=='Losa armada'){
    box(Math.cos(a)*midR,y-.055,Math.sin(a)*midR,treadLen*.88,.045,.07,strCol,false,q)
   }
   // Helical outer perimeter steel stringer ribbon
   const ox=Math.cos(a)*(rad-.03),oz=Math.sin(a)*(rad-.03)
   const curStr=[ox,y-.03,oz]
   if(stringer==='Zancas laterales'&&prevStr)rod(prevStr,curStr,.042,strCol)
   prevStr=curStr
   // Outer vertical balusters & continuous helical tubular handrail
   const curOut=[ox,y+.96,oz]
   if(balusters)rod([ox,y+.02,oz],curOut,.018,frame)
   if(prevOuter)rod(prevOuter,curOut,.028,frame)
   prevOuter=curOut
   // Inner helical handrail for wider spiral stairs (radius >= 1.25 m)
   if(rad>=1.25){
    const ix=Math.cos(a)*(poleR+.14),iz=Math.sin(a)*(poleR+.14)
    const curIn=[ix,y+.94,iz]
    if(prevInner)rod(prevInner,curIn,.022,frame)
    prevInner=curIn
   }
  }
  return true
 }

 // ---- STRAIGHT STAIR WITH STRINGERS, WAIST SLAB & BALUSTERS ----
 if(shape==='Recta'){
  const stepL=L/n
  for(let i=0;i<n;i++){
   const sx=-x+(i+.5)*stepL,sy=(i+1)*dh
   if(stringer==='Losa armada'){
    box(sx,sy/2,0,stepL,sy,w,woodOrStep)
   }else{
    box(sx,sy-.035,0,stepL,.065,w-.04,woodOrStep)
    // Open or closed riser plate
    box(sx-stepL/2+.015,sy-dh/2-.01,0,.028,dh*.88,w-.08,strCol)
   }
   if(balusters){
    rod([sx,sy,z-.04],[sx,sy+.94,z-.04],.017,frame)
    rod([sx,sy,-z+.04],[sx,sy+.94,-z+.04],.017,frame)
   }
  }
  if(stringer==='Zancas laterales'){
   addSlopedStringer([-x,0,0],[x,h,0],z-.035,.07,.28)
   addSlopedStringer([-x,0,0],[x,h,0],-z+.035,.07,.28)
  }else if(stringer==='Zanca central'){
   addSlopedStringer([-x,-.08,0],[x,h-.08,0],0,.18,.32)
  }
  rod([-x,.94,z-.04],[x,h+.94,z-.04],.028,frame)
  rod([-x,.94,-z+.04],[x,h+.94,-z+.04],.028,frame)
  return true
 }

 // ---- L-SHAPED (90°) & U-SHAPED (180° DOG-LEG) MULTI-RUN STAIRS ----
 const half=Math.floor(n/2),run1=half,run2=n-half
 const stepL=(L-w)/run1
 const r1Len=run1*stepL,r2Len=run2*stepL
 const lx=-x+r1Len+w/2,ly=run1*dh

 // Run 1 along +X
 for(let i=1;i<=run1;i++){
  const sx=-x+(i-.5)*stepL,sy=i*dh
  if(stringer==='Losa armada')box(sx,sy-(dh+.12)/2,0,stepL,dh+.12,w,woodOrStep)
  else box(sx,sy-.035,0,stepL,.065,w-.04,woodOrStep)
  if(balusters){
   rod([sx,sy,z-.04],[sx,sy+.94,z-.04],.016,frame)
   rod([sx,sy,-z+.04],[sx,sy+.94,-z+.04],.016,frame)
  }
 }
 if(stringer==='Zancas laterales'){
  addSlopedStringer([-x,0,0],[-x+r1Len,ly,0],z-.035,.07,.26)
  addSlopedStringer([-x,0,0],[-x+r1Len,ly,0],-z+.035,.07,.26)
 }else if(stringer==='Zanca central'){
  addSlopedStringer([-x,-.08,0],[-x+r1Len,ly-.08,0],0,.18,.30)
 }

 if(shape==='En L'){
  // Square intermediate landing + 90° Turn Run 2 along turn*Z
  box(lx,ly-.09,0,w,.18,w,woodOrStep)
  const z0=turn*(w/2)
  for(let i=1;i<=run2;i++){
   const sz=z0+turn*(i-.5)*stepL,sy=ly+i*dh
   if(stringer==='Losa armada')box(lx,sy-(dh+.12)/2,sz,w,dh+.12,stepL,woodOrStep)
   else box(lx,sy-.035,sz,w-.04,.065,stepL,woodOrStep)
   if(balusters){
    rod([lx+w/2-.04,sy,sz],[lx+w/2-.04,sy+.94,sz],.016,frame)
    rod([lx-w/2+.04,sy,sz],[lx-w/2+.04,sy+.94,sz],.016,frame)
   }
  }
  if(stringer==='Zancas laterales'){
   addSlopedStringer([lx+w/2-.035,ly,z0],[lx+w/2-.035,h,z0+turn*r2Len],0,.07,.26)
   addSlopedStringer([lx-w/2+.035,ly,z0],[lx-w/2+.035,h,z0+turn*r2Len],0,.07,.26)
  }else if(stringer==='Zanca central'){
   addSlopedStringer([lx,ly-.08,z0],[lx,h-.08,z0+turn*r2Len],0,.18,.30)
  }
  // Continuous outer & inner handrails + landing guardrail
  const outZ=-turn*(z-.04),inZ=turn*(z-.04)
  rod([-x,.94,inZ],[lx-w/2+.04,ly+.94,inZ],.028,frame)
  rod([-x,.94,outZ],[lx+w/2-.04,ly+.94,outZ],.028,frame)
  rod([lx+w/2-.04,ly+.94,outZ],[lx+w/2-.04,ly+.94,z0],.028,frame)
  rod([lx+w/2-.04,ly+.94,z0],[lx+w/2-.04,h+.94,z0+turn*r2Len],.028,frame)
  rod([lx-w/2+.04,ly+.94,z0],[lx-w/2+.04,h+.94,z0+turn*r2Len],.028,frame)
  // Landing corner baluster posts
  if(balusters){
   rod([lx+w/2-.04,ly,outZ],[lx+w/2-.04,ly+.94,outZ],.022,frame)
   rod([lx,ly,outZ],[lx,ly+.94,outZ],.018,frame)
  }
  return true
 }

 // En U (180° Dog-leg switchback with full double-width landing + stairwell eye gap)
 const gap=.20,r2Z=turn*(w+gap)
 box(lx,ly-.09,turn*(w+gap)/2,w,.18,w*2+gap,woodOrStep)
 for(let i=1;i<=run2;i++){
  const sx=lx-w/2-(i-.5)*stepL,sy=ly+i*dh
  if(stringer==='Losa armada')box(sx,sy-(dh+.12)/2,r2Z,stepL,dh+.12,w,woodOrStep)
  else box(sx,sy-.035,r2Z,stepL,.065,w-.04,woodOrStep)
  if(balusters){
   rod([sx,sy,r2Z+z-.04],[sx,sy+.94,r2Z+z-.04],.016,frame)
   rod([sx,sy,r2Z-z+.04],[sx,sy+.94,r2Z-z+.04],.016,frame)
  }
 }
 if(stringer==='Zancas laterales'){
  addSlopedStringer([lx-w/2,ly,r2Z],[lx-w/2-r2Len,h,r2Z],z-.035,.07,.26)
  addSlopedStringer([lx-w/2,ly,r2Z],[lx-w/2-r2Len,h,r2Z],-z+.035,.07,.26)
 }else if(stringer==='Zanca central'){
  addSlopedStringer([lx-w/2,ly-.08,r2Z],[lx-w/2-r2Len,h-.08,r2Z],0,.18,.30)
 }
 const outer1Z=-turn*(z-.04),outer2Z=r2Z+turn*(z-.04),inner1Z=turn*(z-.04),inner2Z=r2Z-turn*(z-.04)
 rod([-x,.94,outer1Z],[lx-w/2,ly+.94,outer1Z],.028,frame)
 rod([lx-w/2,ly+.94,outer1Z],[lx+w/2-.04,ly+.94,outer1Z],.028,frame)
 rod([lx+w/2-.04,ly+.94,outer1Z],[lx+w/2-.04,ly+.94,outer2Z],.028,frame)
 rod([lx+w/2-.04,ly+.94,outer2Z],[lx-w/2,ly+.94,outer2Z],.028,frame)
 rod([lx-w/2,ly+.94,outer2Z],[lx-w/2-r2Len,h+.94,outer2Z],.028,frame)
 rod([-x,.94,inner1Z],[lx-w/2+.04,ly+.94,inner1Z],.028,frame)
 rod([lx-w/2+.04,ly+.94,inner1Z],[lx-w/2+.04,ly+.94,inner2Z],.028,frame)
 rod([lx-w/2+.04,ly+.94,inner2Z],[lx-w/2-r2Len,h+.94,inner2Z],.028,frame)
 if(balusters){
  for(const bz of [outer1Z,turn*(w+gap)/2,outer2Z])rod([lx+w/2-.04,ly,bz],[lx+w/2-.04,ly+.94,bz],.02,frame)
 }
 return true
}

export function renderComplexStairPlan2D(e,t,h,L,w,s,color,ink){
 const shape=e.stairShape||'Recta'
 const turn=(e.stairTurn||'Derecha')==='Izquierda'?-1:1
 const stringer=e.stairStringer||'Zancas laterales'
 const n=stepCount(e)
 const cutIdx=Math.max(2,Math.min(n-1,Math.round(1.2/(e.h/n))))
 const strInset=stringer==='Zancas laterales'?Math.max(2.2,.05*s):0

 if(shape==='Caracol'){
  const r=Math.max(.85,e.w)*s
  const poleR=Math.max(4,(Number(e.innerRadius)||.13)*s)
  const spiralRad=(Math.max(90,Math.min(720,Number(e.spiralAngle)||360))*Math.PI)/180
  let out=`<circle r="${r}" fill="${ink}" stroke="${color}" stroke-width="1.2"/><circle r="${poleR}" fill="${color}"/>`
  if(strInset)out+=`<circle r="${Math.max(poleR+2,r-strInset)}" fill="none" stroke="${color}" stroke-width=".65" opacity=".7"/>`
  for(let i=0;i<n;i++){
   const a=turn*i*(spiralRad/n)
   const dashed=i>cutIdx?' stroke-dasharray="3 2" opacity=".52"':''
   out+=`<line x1="${(Math.cos(a)*poleR).toFixed(1)}" y1="${(Math.sin(a)*poleR).toFixed(1)}" x2="${(Math.cos(a)*r).toFixed(1)}" y2="${(Math.sin(a)*r).toFixed(1)}" stroke="${color}" stroke-width=".8"${dashed}/>`
  }
  const wr=r*.64
  const aEnd=turn*Math.min(Math.PI*1.65,spiralRad*.78)
  const sweep=turn>0?1:0,large=Math.abs(aEnd)>Math.PI?1:0
  out+=`<path d="M${wr.toFixed(1)} 0 A${wr.toFixed(1)} ${wr.toFixed(1)} 0 ${large} ${sweep} ${(Math.cos(aEnd)*wr).toFixed(1)} ${(Math.sin(aEnd)*wr).toFixed(1)}" stroke="#1971c2" fill="none" stroke-width="1.25"/>`
  out+=`<circle cx="${wr.toFixed(1)}" cy="0" r="2.6" fill="#1971c2"/>`
  out+=`<text x="0" y="${r+12}" font-size="9" text-anchor="middle" fill="#1971c2" stroke="none">SUBE (${n})</text>`
  return out
 }

 const flipY=turn<0?' transform="scale(1 -1)"':''
 if(shape==='En L'){
  const half=Math.floor(n/2),step=(L-w)/Math.max(1,half),r2=(n-half)*step
  let out=`<g${flipY}><rect x="${-t}" y="${-h}" width="${L}" height="${w}" fill="${ink}"/><rect x="${t-w}" y="${h}" width="${w}" height="${r2}" fill="${ink}"/>`
  if(strInset){
   out+=`<line x1="${-t}" y1="${-h+strInset}" x2="${t-strInset}" y2="${-h+strInset}" stroke="${color}" stroke-width=".65"/>`
   out+=`<line x1="${-t}" y1="${h-strInset}" x2="${t-w+strInset}" y2="${h-strInset}" stroke="${color}" stroke-width=".65"/>`
   out+=`<line x1="${t-w+strInset}" y1="${h}" x2="${t-w+strInset}" y2="${h+r2}" stroke="${color}" stroke-width=".65"/>`
   out+=`<line x1="${t-strInset}" y1="${-h+strInset}" x2="${t-strInset}" y2="${h+r2}" stroke="${color}" stroke-width=".65"/>`
  }
  for(let i=1;i<=half;i++){
   const d=i>cutIdx?' stroke-dasharray="3 2" opacity=".52"':''
   out+=`<line x1="${-t+i*step}" y1="${-h}" x2="${-t+i*step}" y2="${h}"${d}/>`
  }
  for(let i=1;i<=n-half;i++){
   const d=(half+i)>cutIdx?' stroke-dasharray="3 2" opacity=".52"':''
   out+=`<line x1="${t-w}" y1="${h+i*step}" x2="${t}" y2="${h+i*step}"${d}/>`
  }
  out+=`<path d="M${-t} 0H${t-w/2}V${h+r2-6}l-5-7m5 7l5-7" stroke="#1971c2" stroke-width="1.15" fill="none"/>`
  out+=`<path d="M${-t+L*.38} ${-h-4}L${-t+L*.48} ${h+4}M${-t+L*.42} ${-h-4}L${-t+L*.52} ${h+4}" stroke="${color}" stroke-width="1.2"/></g>`
  return out
 }

 if(shape==='En U'){
  const half=Math.floor(n/2),step=(L-w)/Math.max(1,half),gap=.20*s
  let out=`<g${flipY}><rect x="${-t}" y="${-h}" width="${L}" height="${w}" fill="${ink}"/><rect x="${-t}" y="${h+gap}" width="${L}" height="${w}" fill="${ink}"/><rect x="${t-w}" y="${-h}" width="${w}" height="${w*2+gap}" fill="${ink}"/>`
  if(strInset){
   out+=`<line x1="${-t}" y1="${-h+strInset}" x2="${t-strInset}" y2="${-h+strInset}" stroke="${color}" stroke-width=".65"/>`
   out+=`<line x1="${-t}" y1="${h-strInset}" x2="${t-w}" y2="${h-strInset}" stroke="${color}" stroke-width=".65"/>`
   out+=`<line x1="${-t}" y1="${h+gap+strInset}" x2="${t-w}" y2="${h+gap+strInset}" stroke="${color}" stroke-width=".65"/>`
   out+=`<line x1="${-t}" y1="${h+gap+w-strInset}" x2="${t-strInset}" y2="${h+gap+w-strInset}" stroke="${color}" stroke-width=".65"/>`
  }
  for(let i=1;i<=half;i++){
   const d=i>cutIdx?' stroke-dasharray="3 2" opacity=".52"':''
   out+=`<line x1="${-t+i*step}" y1="${-h}" x2="${-t+i*step}" y2="${h}"${d}/>`
  }
  for(let i=1;i<=n-half;i++){
   const d=(half+i)>cutIdx?' stroke-dasharray="3 2" opacity=".52"':''
   out+=`<line x1="${t-w-i*step}" y1="${h+gap}" x2="${t-w-i*step}" y2="${h+gap+w}"${d}/>`
  }
  out+=`<path d="M${-t} 0H${t-w/2}V${w+gap}H${-t+8}l7-5m-7 5l7 5" stroke="#1971c2" stroke-width="1.15" fill="none"/>`
  out+=`<path d="M${-t+L*.36} ${-h-4}L${-t+L*.46} ${h+4}M${-t+L*.40} ${-h-4}L${-t+L*.50} ${h+4}" stroke="${color}" stroke-width="1.2"/></g>`
  return out
 }

 // Straight stair with stringer lines, architectural 45° cut break-line & SUBE arrow
 let out=`<rect x="${-t}" y="${-h}" width="${L}" height="${w}" fill="${ink}"/>`
 if(strInset){
  out+=`<line x1="${-t}" y1="${-h+strInset}" x2="${t}" y2="${-h+strInset}" stroke="${color}" stroke-width=".7"/>`
  out+=`<line x1="${-t}" y1="${h-strInset}" x2="${t}" y2="${h-strInset}" stroke="${color}" stroke-width=".7"/>`
 }else if(stringer==='Zanca central'){
  out+=`<line x1="${-t}" y1="0" x2="${t}" y2="0" stroke="${color}" stroke-dasharray="5 3" stroke-width="1.2" opacity=".55"/>`
 }
 for(let i=1;i<n;i++){
  const sx=-t+i*L/n,dashed=i>cutIdx?' stroke-dasharray="3 2" opacity=".52"':''
  out+=`<line x1="${sx}" y1="${-h}" x2="${sx}" y2="${h}"${dashed}/>`
 }
 out+=`<path d="M${-t+L*.52} ${-h-4}L${-t+L*.60} ${h+4}M${-t+L*.56} ${-h-4}L${-t+L*.64} ${h+4}" stroke="${color}" stroke-width="1.2"/>`
 out+=`<path d="M${-t} 0H${t-6}l-9-5m9 5-9 5" stroke="#1971c2" stroke-width="1.15"/>`
 return out
}

// ============================================================================
// 2. COMPLEX CURTAIN WALLS (SLANTED/TILTED, CURVED ARC/NURBS, ANGLED DIAGRID!)
// ============================================================================
export function isComplexCurtainWall(e){
 if(!e||e.k!=='glass'||!e.b)return false
 return !!(e.curve||Math.abs(Number(e.slantedDeg)||0)>.05||Math.abs(Number(e.gridAngleU)||0)>.05||Math.abs(Number(e.gridAngleV)||0)>.05||(e.panelPattern&&e.panelPattern!=='Vidrio continuo'))
}

// Exact Liang-Barsky 2D segment clipper against rectangle [0,L] x [0,H]
function clipSegment2D(x0,y0,x1,y1,L,H){
 const dx=x1-x0,dy=y1-y0
 let t0=0,t1=1
 const checks=[[-dx,x0],[dx,L-x0],[-dy,y0],[dy,H-y0]]
 for(const [p,q] of checks){
  if(Math.abs(p)<1e-9){if(q<0)return null}
  else{
   const r=q/p
   if(p<0){if(r>t1)return null;if(r>t0)t0=r}
   else{if(r<t0)return null;if(r<t1)t1=r}
  }
 }
 if(t1-t0<1e-4)return null
 return [[x0+t0*dx,y0+t0*dy],[x0+t1*dx,y0+t1*dy]]
}

export function buildComplexCurtainWall3D(d,e,colorHex,S){
 const group=new T.Group()
 const L=Math.max(.3,len(e)),h=Math.max(.3,Number(e.h)||3.0)
 const cols=Math.max(1,Math.min(120,Number(e.panels)||Math.round(L/1.26)))
 const rows=Math.max(1,Math.min(40,Number(e.rows)||Math.max(1,Math.round(h/1.4))))
 const postW=Math.max(.03,Math.min(.22,Number(e.post)||.07))
 const postD=Math.max(.08,Math.min(.32,Number(e.mullionDepth)||.14))
 const tiltRad=(Math.max(-45,Math.min(45,Number(e.slantedDeg)||0))*Math.PI)/180
 const tanTilt=Math.tan(tiltRad)
 const angU=(Math.max(-60,Math.min(60,Number(e.gridAngleU)||0))*Math.PI)/180
 const angV=(Math.max(-60,Math.min(60,Number(e.gridAngleV)||0))*Math.PI)/180
 const pattern=e.panelPattern||'Vidrio continuo'
 const realistic=['Realista','Trazado de rayos'].includes(S.style)
 const ghost=S.style==='Rayos X'
 const hidden=S.style==='Línea oculta'

 // Map wall-local surface (u in [0..L], v in [0..h]) -> 3D world-centered local coords (x,y,z)
 const curvePts=e.curve?sampleWallCurve(e,Math.max(cols,16)).samples.map(s=>s.pt):null
 const cx=(e.a[0]+e.b[0])/2,cz=(e.a[1]+e.b[1])/2
 const cArcLens=[]
 let totalArcL=L
 if(curvePts){
  let acc=0;cArcLens.push(0)
  for(let i=1;i<curvePts.length;i++){
   acc+=Math.hypot(curvePts[i][0]-curvePts[i-1][0],curvePts[i][1]-curvePts[i-1][1])
   cArcLens.push(acc)
  }
  totalArcL=Math.max(.3,acc)
 }

 const evalSurface=(u,v)=>{
  if(!curvePts){
   return new T.Vector3(u-L/2,v,v*tanTilt)
  }
  const s=Math.max(0,Math.min(totalArcL,(u/L)*totalArcL))
  let idx=0
  while(idx<cArcLens.length-2&&cArcLens[idx+1]<s)idx++
  const segL=Math.max(1e-6,cArcLens[idx+1]-cArcLens[idx])
  const t=(s-cArcLens[idx])/segL
  const p0=curvePts[idx],p1=curvePts[idx+1]
  const px=p0[0]+(p1[0]-p0[0])*t-cx,pz=p0[1]+(p1[1]-p0[1])*t-cz
  const tx=(p1[0]-p0[0])/segL,tz=(p1[1]-p0[1])/segL
  const nx=-tz,nz=tx
  return new T.Vector3(px+nx*(v*tanTilt),v,pz+nz*(v*tanTilt))
 }

 const glassMat=hidden
  ?new T.MeshBasicMaterial({color:S.darkCanvas?0x222933:0xeaf6ff,transparent:true,opacity:.55,side:T.DoubleSide})
  :realistic
   ?new T.MeshPhysicalMaterial({color:colorHex||'#8ecae6',roughness:.08,metalness:.1,clearcoat:1,clearcoatRoughness:.05,reflectivity:.95,transparent:true,opacity:ghost?.14:.52,side:T.DoubleSide})
   :new T.MeshLambertMaterial({color:colorHex||'#8ecae6',transparent:true,opacity:ghost?.14:.62,side:T.DoubleSide})
 const spandrelMat=hidden
  ?new T.MeshBasicMaterial({color:S.darkCanvas?0x2a323d:0xdde3e9,side:T.DoubleSide})
  :realistic
   ?new T.MeshStandardMaterial({color:'#384654',roughness:.36,metalness:.55,side:T.DoubleSide,transparent:ghost,opacity:ghost?.18:1})
   :new T.MeshLambertMaterial({color:'#435260',side:T.DoubleSide,transparent:ghost,opacity:ghost?.18:1})
 const mullionMat=hidden
  ?new T.MeshBasicMaterial({color:S.darkCanvas?0x3a434e:0xf1f3f5})
  :realistic
   ?new T.MeshStandardMaterial({color:'#49525a',roughness:.32,metalness:.72,transparent:ghost,opacity:ghost?.22:1})
   :new T.MeshLambertMaterial({color:'#505860',transparent:ghost,opacity:ghost?.22:1})

 // 1. Build subdivided glass & spandrel panel quads across the slanted / curved surface
 const glassPos=[],spandrelPos=[]
 const uDivs=curvePts?Math.max(cols,16):cols,vDivs=rows
 for(let j=0;j<vDivs;j++){
  const v0=h*j/vDivs,v1=h*(j+1)/vDivs
  for(let i=0;i<uDivs;i++){
   const u0=L*i/uDivs,u1=L*(i+1)/uDivs
   const p00=evalSurface(u0,v0),p10=evalSurface(u1,v0),p11=evalSurface(u1,v1),p01=evalSurface(u0,v1)
   const isSpandrel=(pattern==='Alterno opaco (Spandrel)'&&(i+j)%2===1)||(pattern==='Franja forjado (Spandrel)'&&(j===0||j===vDivs-1))
   const dst=isSpandrel?spandrelPos:glassPos
   dst.push(p00.x,p00.y,p00.z,p10.x,p10.y,p10.z,p11.x,p11.y,p11.z,p00.x,p00.y,p00.z,p11.x,p11.y,p11.z,p01.x,p01.y,p01.z)
  }
 }
 const addPanelMesh=(arr,mat,baseCol)=>{
  if(!arr.length)return
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(arr,3))
  geo.computeVertexNormals()
  const m=new T.Mesh(geo,mat)
  m.userData.baseColor=baseCol
  m.visible=S.style!=='Estructura alámbrica'
  m.castShadow=false;m.receiveShadow=true
  group.add(m)
 }
 addPanelMesh(glassPos,glassMat,colorHex||'#8ecae6')
 addPanelMesh(spandrelPos,spandrelMat,'#384654')

 // 2. Extrude 3D structural aluminum mullions along perimeter + non-orthogonal U/V grid segments!
 const mulGeo=new T.BoxGeometry(1,1,1)
 const mulMatrices=[]
 const addMullionSeg=(a3,b3,mw=postW,md=postD)=>{
  const dir=new T.Vector3().subVectors(b3,a3)
  const segL=dir.length()
  if(segL<.02)return
  const mid=new T.Vector3().addVectors(a3,b3).multiplyScalar(.5)
  const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(1,0,0),dir.normalize())
  const mat4=new T.Matrix4().compose(mid,q,new T.Vector3(segL,mw,md))
  mulMatrices.push(mat4)
 }

 // Perimeter frame mullions (head, sill, left & right corner jambs)
 const perimSegs=curvePts?Math.max(cols,16):1
 for(let i=0;i<perimSegs;i++){
  const u0=L*i/perimSegs,u1=L*(i+1)/perimSegs
  addMullionSeg(evalSurface(u0,0),evalSurface(u1,0),postW*1.25,postD*1.1)
  addMullionSeg(evalSurface(u0,h),evalSurface(u1,h),postW*1.25,postD*1.1)
 }
 addMullionSeg(evalSurface(0,0),evalSurface(0,h),postW*1.25,postD*1.1)
 addMullionSeg(evalSurface(L,0),evalSurface(L,h),postW*1.25,postD*1.1)

 // Interior U-Grid mullions (vertical when angU=0, angled/diagrid when angU!=0!)
 const stepU=L/cols,tanU=Math.tan(angU)
 const extraU=Math.ceil(Math.abs(h*tanU)/stepU)+1
 for(let i=1-extraU;i<cols+extraU;i++){
  const uBase=i*stepU
  const clipped=clipSegment2D(uBase,0,uBase+h*tanU,h,L,h)
  if(!clipped)continue
  const steps=curvePts?Math.max(4,Math.ceil(Math.abs(clipped[1][0]-clipped[0][0])/(L/12))):1
  for(let k=0;k<steps;k++){
   const t0=k/steps,t1=(k+1)/steps
   const pa=evalSurface(clipped[0][0]+(clipped[1][0]-clipped[0][0])*t0,clipped[0][1]+(clipped[1][1]-clipped[0][1])*t0)
   const pb=evalSurface(clipped[0][0]+(clipped[1][0]-clipped[0][0])*t1,clipped[0][1]+(clipped[1][1]-clipped[0][1])*t1)
   addMullionSeg(pa,pb)
  }
 }

 // Interior V-Grid transoms (horizontal when angV=0, angled/counter-diagrid when angV!=0!)
 const stepV=h/rows,tanV=Math.tan(angV)
 const extraV=Math.ceil(Math.abs(L*tanV)/stepV)+1
 for(let j=1-extraV;j<rows+extraV;j++){
  const vBase=j*stepV
  const clipped=clipSegment2D(0,vBase,L,vBase+L*tanV,L,h)
  if(!clipped)continue
  const steps=curvePts?Math.max(6,Math.ceil(Math.abs(clipped[1][0]-clipped[0][0])/(L/14))):1
  for(let k=0;k<steps;k++){
   const t0=k/steps,t1=(k+1)/steps
   const pa=evalSurface(clipped[0][0]+(clipped[1][0]-clipped[0][0])*t0,clipped[0][1]+(clipped[1][1]-clipped[0][1])*t0)
   const pb=evalSurface(clipped[0][0]+(clipped[1][0]-clipped[0][0])*t1,clipped[0][1]+(clipped[1][1]-clipped[0][1])*t1)
   addMullionSeg(pa,pb)
  }
 }

 // Diagrid X-bracing mode if explicitly selected!
 if(pattern==='Diagrid acristalado'&&Math.abs(angU)<.05&&Math.abs(angV)<.05){
  for(let j=0;j<rows;j++){
   const v0=h*j/rows,v1=h*(j+1)/rows
   for(let i=0;i<cols;i++){
    const u0=L*i/cols,u1=L*(i+1)/cols
    addMullionSeg(evalSurface(u0,v0),evalSurface(u1,v1),postW*.82,postD*.85)
    addMullionSeg(evalSurface(u1,v0),evalSurface(u0,v1),postW*.82,postD*.85)
   }
  }
 }

 if(mulMatrices.length){
  const inst=new T.InstancedMesh(mulGeo,mullionMat,mulMatrices.length)
  mulMatrices.forEach((m,i)=>inst.setMatrixAt(i,m))
  inst.instanceMatrix.needsUpdate=true
  inst.userData.baseColor='#49525a'
  inst.castShadow=!ghost;inst.receiveShadow=true
  group.add(inst)
 }
 if(curvePts){
  // Curved curtain wall is already in world-centered (cx,cz) coordinates — no extra Y-rotation needed!
  group.position.set(cx,height(d,e),cz)
  group.userData.noLocalRotate=true
 }
 return group
}

export function renderComplexCurtainPlan2D(e,screen,s,t,h,L,w,color,ink){
 if(e.curve){
  const pts=sampleWallCurve(e,24).samples.map(pt=>pt.pt)
  const sp=pts.map(p=>screen(p))
  let out=`<polyline points="${sp.map(p=>p.map(v=>v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="#1c7ed6" stroke-width="${Math.max(2.5,e.w*s).toFixed(1)}"/>`
  const n=Math.max(2,Math.min(48,e.panels||Math.round(len(e)/1.26)))
  for(let i=0;i<=n;i++){
   const idx=Math.min(sp.length-1,Math.round(i/n*(sp.length-1)))
   out+=`<rect x="${(sp[idx][0]-2).toFixed(1)}" y="${(sp[idx][1]-2).toFixed(1)}" width="4" height="4" fill="#495057" stroke="none"/>`
  }
  return {svg:out,worldSpace:true}
 }
 const tiltDeg=Number(e.slantedDeg)||0
 let out=`<rect x="${-t}" y="${-h}" width="${L}" height="${w}" fill="${ink}"/><path d="M${-t} 0H${t}" stroke="#1c7ed6" stroke-width="1.2"/>`
 const n=Math.max(1,Math.min(180,e.panels||Math.round(len(e)/1.26)))
 for(let i=0;i<=n;i++)out+=`<rect x="${-t+L*i/n-1.6}" y="${-h-.6}" width="3.2" height="${w+1.2}" fill="#505860"/>`
 if(Math.abs(tiltDeg)>.1){
  const dy=Math.tan(tiltDeg*Math.PI/180)*(e.h||3)*s
  out+=`<rect x="${-t}" y="${Math.min(0,dy)-h*.3}" width="${L}" height="${Math.abs(dy)+h*.6}" fill="#1c7ed614" stroke="#1c7ed6" stroke-dasharray="5 3" stroke-width=".85"/>`
 }
 if(Math.abs(Number(e.gridAngleU)||0)>.1||Math.abs(Number(e.gridAngleV)||0)>.1||e.panelPattern==='Diagrid acristalado'){
  out+=`<path d="M${-t+6} ${-h}L${t-6} ${h}M${-t+6} ${h}L${t-6} ${-h}" stroke="#1c7ed6" stroke-width=".6" opacity=".55"/>`
 }
 return {svg:out,worldSpace:false}
}
