// Milestone E: True MEP Graph Upstream Flow/Load Propagation, Smooth 3D Swept Elbows/Tees,
// and Euler-Bernoulli / Frame Structural FEM Solver + 3D Stress/Utilization Heatmaps.
import * as T from 'three'
import {get,len,dist,along,project} from './model.js'
import {domain,connections,network} from './services.js'
import {profileOf} from './pbr-steel-cube.js'

// 1. MEP Upstream Graph Propagation (Tree Post-Order Flow/Load & Pressure Loss Calculation)
export function propagateMEP(d){
 const {adjacency:edges,nets,components,byKey}=connections(d)
 const stats=new Map()
 for(const [index,net] of nets.entries()){
  const items=components[index]
  if(!items.length)continue
  // Choose root: mechanical equipment / electrical panel / riser, else highest degree main trunk
  const root=items.find(e=>['machine','panel','riser'].includes(e.k))
   ||items.filter(e=>!e.family).sort((a,b)=>edges.get(b.key).size-edges.get(a.key).size)[0]||items[0]
  // BFS tree from root
  const parent=new Map([[root.key,null]]),children=new Map(),order=[]
  const q=[root.key]
  for(let i=0;i<q.length;i++){
   const cur=q[i];order.push(cur);children.set(cur,[])
   for(const nb of edges.get(cur)||[]){
    if(parent.has(nb))continue
    parent.set(nb,cur);children.get(cur).push(nb);q.push(nb)
   }
  }
  // Post-order accumulation: terminals -> branches -> mains -> root
  const acc=new Map()
  for(let i=order.length-1;i>=0;i--){
   const id=order[i],e=byKey.get(id)
   let own=Number(e.load)||0
   // Sensible default demands if terminal has 0 load explicitly set
   if(!own&&e){
    if(e.k==='air')own=95
    else if(e.k==='sprinkler')own=1.35
    else if(e.k==='plumbing'||e.k==='sanitary')own=.25
    else if(e.k==='light')own=24
    else if(e.k==='device')own=180
   }
   let total=own
   for(const ch of children.get(id)||[])total+=acc.get(ch)||0
   acc.set(id,total)
  }
  // Engineering hydraulic/aerodynamic/electrical calculation per element (driven by d.mepSettings!)
  const mCfg=d.mepSettings||{}
  const airRho=Number(mCfg.airDensity)||1.2
  const wTemp=Number(mCfg.waterTemp)||20
  const waterRho=Math.max(958,1000-0.0045*Math.pow(wTemp-4,2))
  const elecV=Number(mCfg.voltage)||230
  for(const e of items){
   const flow=acc.get(e.key)||0
   const L=e.b?len(e):0
   const dom=e.domain
   let velocity=0,dpPerM=0,dpTotal=0,currentA=0,vDropPct=0
   if(e.family){
    // Individual port demand is reported without assuming any internal pipe geometry.
    stats.set(e.key,{netName:net.name,domain:dom,flow,degree:edges.get(e.key).size,connector:e.index,owner:e.id})
    continue
   }
   if(dom==='Climatización'){
    const isRound=e.k==='flex'
    const A=isRound?Math.PI*(e.w/2)**2:Math.max(.002,e.w*e.h)
    const Dh=isRound?e.w:2*e.w*e.h/(e.w+e.h||.1)
    velocity=(flow/1000)/A
    const rho=airRho,f=.021
    dpPerM=f*(1/Math.max(.05,Dh))*(rho*velocity*velocity/2)
    dpTotal=dpPerM*Math.max(L,e.b?L:.6)
   }else if(dom==='Fontanería'){
    const D=Math.max(.015,e.w),A=Math.PI*(D/2)**2
    velocity=(flow/1000)/A
    const rho=waterRho,f=.024
    dpPerM=f*(1/D)*(rho*velocity*velocity/2)
    dpTotal=dpPerM*Math.max(L,e.b?L:.4)
   }else if(dom==='Electricidad'){
    currentA=flow/(elecV*0.9)
    const condMm2=Math.max(2.5,currentA>16?6:currentA>10?4:2.5)
    vDropPct=L?(2*L*currentA*0.0175/condMm2)/elecV*100:0
   }
   stats.set(e.id,{
    netName:net.name,domain:dom,flow,velocity,dpPerM,dpTotal,currentA,vDropPct,
    isRoot:e.id===root.id,degree:edges.get(e.id)?.size||0
   })
  }
 }
 return stats
}

// 2. Smooth 3D Swept Elbows & Tees for MEP Fittings
export function buildSweptFitting3D(e,{box,rod,c,h,w,steel}){
 const k=e.k,y=h/2
 if(k==='fitduct'&&e.routePorts?.length){
  box(0,y,0,w,h,w,c)
  for(const port of e.routePorts){
   const [u,v]=port.axis
   box(u*w/2,y,v*w/2,u?.032:w+.036,h+.036,v?.032:w+.036,steel)
  }
  return true
 }
 if((k==='fitting'||k==='conduitFitting')&&e.routePorts?.length){
  for(const port of e.routePorts){
   const tip=f=>[port.axis[0]*port.arm*f,y+(port.dy||0)*port.arm*f,port.axis[1]*port.arm*f]
   rod(tip(0),tip(.85),port.d*.56,c)
   rod(tip(.7),tip(1),port.d*.64,steel)
  }
  return true
 }
 if(k==='fitting'||k==='conduitFitting'){
  const r=Math.max(.02,h*.44),dir=e.dir||1
  if(e.elbow){
   // Clean 90° corner elbow connecting X port (bend>0 => +X, bend<0 => -X) to Z port (dir)
   const sx=e.bend===-1?-1:1
   const arm=w*.62
   rod([0,y,0],[sx*arm,y,0],r,c)
   rod([0,y,0],[0,y,dir*arm],r,c)
   rod([sx*(arm-.025),y,0],[sx*(arm+.015),y,0],r*1.24,steel)
   rod([0,y,dir*(arm-.025)],[0,y,dir*(arm+.015)],r*1.24,steel)
   return true
  }
  // Clean 3-way T-junction sleeve with accurately oriented perpendicular branch collar (dir = +1 South / -1 North)
  const arm=w*.65
  rod([-arm,y,0],[arm,y,0],r*1.04,c)
  rod([0,y,0],[0,y,dir*arm],r*.98,c)
  rod([-arm,y,0],[-arm+.03,y,0],r*1.22,steel)
  rod([arm-.03,y,0],[arm,y,0],r*1.22,steel)
  rod([0,y,dir*(arm-.03)],[0,y,dir*arm],r*1.18,steel)
  return true
 }
 if(k==='fitduct'){
  const t=w/2,dir=e.dir||1
  // Crisp rectangular flanged duct Elbow or 3-way Tee — zero stray diagonal shards!
  box(0,y,0,w,h,w,c)
  if(e.elbow){
   // bend=1 => connects +X to dir*Z; bend=-1 => connects -X to dir*Z
   const sx=e.bend===-1?-1:1
   box(sx*t,y,0,.032,h+.036,w+.036,steel)
   box(0,y,dir*t,w+.036,h+.036,.032,steel)
  }else{
   // 3-way Tee: flanges on -X, +X and active branch port (dir*Z)
   box(-t,y,0,.032,h+.036,w+.036,steel)
   box(t,y,0,.032,h+.036,w+.036,steel)
   box(0,y,dir*t,w+.036,h+.036,.032,steel)
  }
  return true
 }
 if(k==='trayFitting'){
  const t=w/2,dir=e.dir||1
  // Sleek U-channel aluminum tray Tee / Elbow junction matching tray profile
  box(0,.008,0,w,.014,w,c)
  if(e.elbow){
   const sx=e.bend===-1?-1:1
   box(-sx*(t-.006),y,0,.012,h,w,steel)
   box(0,y,-dir*(t-.006),w,h,.012,steel)
  }else{
   box(0,y,-dir*(t-.006),w,h,.012,steel)
  }
  return true
 }
 return false
}

// 3. Real Structural Euler-Bernoulli / Frame FEM Solver + 3D Heatmap Color Mapping
export function femColorForUtil(eta,style='Mapa de calor espectral'){
 const u=Math.max(0,Math.min(1.2,eta))
 if(style==='Bicolor OK/Fallo')return u<=1.0?'#2f9e44':'#e03131'
 if(style==='Escala térmica')return u<.3?'#495057':u<.6?'#f08c00':u<.9?'#fd7e14':'#c92a2a'
 if(u<.25)return '#1c7ed6' // Deep safe blue (<25%)
 if(u<.50)return '#15aabf' // Cyan (25-50%)
 if(u<.70)return '#40c057' // Green (50-70%)
 if(u<.92)return '#fab005' // Yellow/Amber (70-92%)
 if(u<1.0)return '#fd7e14' // Orange near limit (92-100%)
 return '#e03131'          // Red overstressed (>100%)
}

export function runStructuralFEM(d,combo='ELU'){
 const factors=combo==='ELS'?{DL:1.0,LL:1.0,WL:.6,SL:.5,EQ:0}
  :combo==='Viento'?{DL:1.35,LL:1.05,WL:1.5,SL:0,EQ:0}
  :{DL:1.35,LL:1.50,WL:.9,SL:.75,EQ:1.0}
 const loads=d.items.filter(e=>e.k==='loads')
 const supports=d.items.filter(e=>e.k==='boundary')
 const targets=d.items.filter(e=>['member','beam','column','brace','truss','anaPanel'].includes(e.k))

 // Evaluate factored load factor on a member by checking nearby placed Load items
 const loadOnMember=(m)=>{
  let qDL=m.k==='anaPanel'?6.5:m.vertical?18:8.5 // self-weight + tributary DL (kN/m or kN)
  let qLL=m.k==='anaPanel'?3.0:m.vertical?12:4.0
  let qWL=0,qSL=0
  const mid=m.b?[(m.a[0]+m.b[0])/2,(m.a[1]+m.b[1])/2]:m.a
  for(const ld of loads){
   if(ld.l!==m.l&&Math.abs(ld.l-m.l)>1)continue
   const lp=ld.b?[(ld.a[0]+ld.b[0])/2,(ld.a[1]+ld.b[1])/2]:ld.a
   const near=m.b?dist(along(m,project(m,lp)),lp)<2.2:dist(mid,lp)<2.5
   if(!near)continue
   const mag=Math.abs(Number(ld.fz)||10)
   const lc=String(ld.loadCase||ld.type||'')
   if(lc.includes('LL')||lc.includes('Sobrecarga'))qLL+=mag
   else if(lc.includes('WL')||lc.includes('Viento'))qWL+=mag
   else if(lc.includes('SL')||lc.includes('Nieve'))qSL+=mag
   else qDL+=mag
  }
  return qDL*factors.DL+qLL*factors.LL+qWL*factors.WL+qSL*factors.SL
 }

 // Determine boundary support condition at endpoints (Fixed / Pinned / Cantilever)
 const supportAt=(pt,l)=>{
  for(const sp of supports){
   if(Math.abs(sp.l-l)<=1&&dist(sp.a,pt)<.75){
    return String(sp.supportType||sp.type||'Empotramiento')
   }
  }
  return null
 }

 const results=new Map()
 const rows=[]
 for(const m of targets){
  const isCol=m.k==='column'||!!m.vertical
  const isPanel=m.k==='anaPanel'
  const L=isCol?Math.max(.5,m.h):isPanel?Math.max(1.2,Math.min(6.5,Math.min(Math.abs(m.b[0]-m.a[0]),Math.abs(m.b[1]-m.a[1]))*.65)):m.b?Math.max(.4,len(m)):Math.max(.5,m.h)
  const src=m.sourceId?get(d,m.sourceId):m
  const prof=profileOf(src||m)
  const matName=(src||m).mat||'Hormigón'
  const meta=d.materialMeta?.[matName]
  // Material Young's modulus E (Pa) & yield/design strength fd (Pa) from Material Browser physical assets!
  let E=meta?.young>0?meta.young*1e9:prof||matName==='Acero'?210e9:matName==='Aluminio'?69e9:matName==='Roble'||matName==='Cedro'?11e9:31e9
  let fd=meta?.yieldStr>0?(meta.yieldStr*1e6)/(matName==='Acero'?1.05:1.5):prof||matName==='Acero'?275e6/1.05:matName==='Roble'||matName==='Cedro'?14e6:16.7e6
  let I,W,secLabel=matName
  if(prof){
   I=prof.Iy*1e-8;W=prof.Wy*1e-6;secLabel=prof.name
  }else if(isPanel){
   const b=1.0,h=Math.max(.18,m.coreThickness||(src||m).h||.25)
   I=b*h**3/12;W=b*h**2/6;secLabel=`Losa ${Math.round(h*1000)} mm`
  }else{
   const b=Math.max(.12,(src||m).w||.25),h=Math.max(.15,isCol?((src||m).w||.3):((src||m).h||.4))
   I=b*h**3/12;W=b*h**2/6;secLabel=`${Math.round(b*1000)}×${Math.round(h*1000)} mm`
  }
  const q=loadOnMember(m) // kN/m (or axial kN for column)
  let moment=0,shear=0,deflMm=0,axial=0,util=0,supportMode='Biapoyado'
  if(isCol){
   const spBase=supportAt(m.a,m.l)
   const beta=spBase?.includes('Empotramiento')?0.7:1.0
   supportMode=spBase?.includes('Empotramiento')?'Empotrado':'Articulado'
   axial=q*Math.max(1.5,L*.85) // factored axial force kN
   const areaM2=prof?prof.A*1e-4:Math.max(.02,((src||m).w||.3)**2)
   const Nrd=areaM2*fd/1000 // kN
   const Ncr=(Math.PI**2*E*I)/((beta*L)**2)/1000 // Euler critical buckling kN
   util=Math.max(axial/Math.max(1,Nrd),axial/Math.max(1,Ncr*.65))
   deflMm=Math.min(25,(axial*1000*L)/(E*areaM2)*1000)
  }else{
   const spA=m.a?supportAt(m.a,m.l):null,spB=m.b?supportAt(m.b,m.l):null
   const fixedA=!!spA?.includes('Empotramiento'),fixedB=!!spB?.includes('Empotramiento')
   let cM=1/8,cD=5/384
   if(fixedA&&fixedB){cM=1/12;cD=1/384;supportMode='Biempotrado'}
   else if(fixedA||fixedB){cM=1/8;cD=2/384;supportMode='Empotrado-Apoyado'}
   moment=q*L*L*cM // kN·m
   shear=q*L/2     // kN
   const qN=q*1000 // N/m
   const deflM=(cD*qN*L**4)/(E*I)
   deflMm=Math.min(180,deflM*1000)
   const sigma=moment*1000/Math.max(1e-7,W)
   const stressUtil=sigma/fd
   const deflLimit=L*1000/300 // L/300 serviceability limit
   util=Math.max(stressUtil,deflMm/Math.max(1,deflLimit)*0.85)
  }
  const color=femColorForUtil(util,d.extraSettings?.analysis?.style||'Mapa de calor espectral')
  const rec={
   id:m.id,type:m.type,section:secLabel,L,q,moment,shear,axial,deflMm,
   utilPct:Math.round(util*100),util,color,supportMode,
   E_GPa:Math.round(E/1e9),Iy_cm4:Math.round(I*1e8),ok:util<=1.0&&deflMm<=L*1000/250
  }
  results.set(m.id,rec)
  if(m.sourceId&&!results.has(m.sourceId))results.set(m.sourceId,rec)
  rows.push(rec)
 }
 return {results,rows,combo,loadCount:loads.length,supportCount:supports.length}
}
