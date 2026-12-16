// Phase VII: Real Engineering Solvers — ASHRAE Fitting Loss (ζ) & Critical Index Path, Sloped Sanitary Piping (Manning),
// 3-Phase Balanced Electrical Panels (L1/L2/L3 + Demand Factor + Neutral Current), Exact 3D Triangle-Mesh BVH Hard Clash
// Detection (three-mesh-bvh), Eurocode 3 / AISC Steel Connection Check & EC2 / ISO 3766 Rebar Bending Schedule (Planilla)!
import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {len,get,height} from './model.js'
import {propagateMEP} from './fem-mep.js'
import {reinforcement} from './reinforcement.js'
import {connections} from './services.js'

// ============================================================================
// 1. ASHRAE FITTING LOSS (ζ) + CRITICAL INDEX PATH HYDRAULIC / HVAC SOLVER
// ============================================================================
export const ASHRAE_ZETA={
 fitduct:.35,fitting:.45,ductaccessory:.60,pipeaccessory:.55,
 air:1.25,plumbing:1.10,sprinkler:1.80,sanitary:.90,flex:.85,flexPipe:.75
}

export function computeMEPCriticalPath(d,domainName='Climatización'){
 const flowMap=propagateMEP(d)
 const rho=domainName==='Fontanería'?998:(d.mepSettings?.airDensity||1.2)
 const graph=connections(d)
 const domKinds=domainName==='Fontanería'
  ?['pipe','flexPipe','fitting','pipeaccessory','plumbing','sprinkler','sanitary']
  :['duct','flex','fitduct','ductaccessory','air','machine','fabrication']
 const items=d.items.filter(e=>domKinds.includes(e.k))
 const byId=new Map(items.map(e=>[e.id,e]))

 // Compute total pressure drop (straight Darcy-Weisbach + ASHRAE local fitting loss ζ * ½ρv²) per element
 const elemLoss=new Map()
 for(const e of items){
  const rec=flowMap.get(e.id)||{flow:0,velocity:0,dpTotal:0}
  const v=rec.velocity||0
  const zeta=ASHRAE_ZETA[e.k]??0
  const dpFitting=zeta*0.5*rho*v*v
  const dpStraight=rec.dpTotal||0
  elemLoss.set(e.id,{id:e.id,k:e.k,flow:rec.flow,velocity:+v.toFixed(2),dpStraight:+dpStraight.toFixed(2),dpFitting:+dpFitting.toFixed(2),dpTotal:+(dpStraight+dpFitting).toFixed(2),zeta})
 }

 // Identify terminals (leaves) and trace highest-resistance path back to source/root via DFS!
 const terminals=items.filter(e=>['air','plumbing','sprinkler','sanitary'].includes(e.k))
 const roots=items.filter(e=>e.k==='machine'||(graph.edges.get(e.id)?.size||0)<=1&&!terminals.includes(e))
 let bestPath=[],bestDp=0,bestFlow=0
 const startSet=roots.length?roots:items.slice(0,1)

 for(const r of startSet){
  const visited=new Set()
  const dfs=(curId,accDp,path)=>{
   visited.add(curId)
   const loss=elemLoss.get(curId)?.dpTotal||0
   const nextDp=accDp+loss
   const nextPath=[...path,curId]
   const nbrs=[...(graph.edges.get(curId)||[])].filter(nid=>byId.has(nid)&&!visited.has(nid))
   if(!nbrs.length){
    if(nextDp>bestDp){bestDp=nextDp;bestPath=nextPath;bestFlow=Math.max(bestFlow,elemLoss.get(r.id)?.flow||0)}
   }else{
    for(const nid of nbrs)dfs(nid,nextDp,nextPath)
   }
   visited.delete(curId)
  }
  dfs(r.id,0,[])
 }
 if(!bestPath.length&&items.length){
  // Fallback sum of all elements if disconnected
  bestPath=items.map(e=>e.id)
  bestDp=items.reduce((s,e)=>s+(elemLoss.get(e.id)?.dpTotal||0),0)
  bestFlow=Math.max(...items.map(e=>elemLoss.get(e.id)?.flow||0),0)
 }
 // Hydraulic/fan power P = Q(m³/s) * ΔP(Pa) / η (η = 0.65)
 const qM3s=bestFlow/1000
 const powerW=+(qM3s*bestDp/0.65).toFixed(1)
 return {
  domain:domainName,
  criticalPathIds:bestPath,
  criticalDpPa:+bestDp.toFixed(2),
  totalFlowLs:+bestFlow.toFixed(2),
  pumpFanPowerW:powerW,
  elementLosses:elemLoss
 }
}

// ============================================================================
// 2. SLOPED GRAVITY SANITARY PIPING (MANNING FORMULA CHECK)
// ============================================================================
export function checkSlopedPipeManning(e){
 const slopePct=Number(e.slopePct)||0
 if(slopePct<=0)return null
 const S=slopePct/100
 const D=Number(e.innerDiameter||e.w||.11)
 const L=len(e)
 const dropM=L*S
 const n=Number(e.manningN??.011),f=Number(e.fillPct??75)/100
 if(!(D>0&&n>0&&f>0&&f<=1))return null
 const theta=2*Math.acos(1-2*f)
 const area=D*D*(theta-Math.sin(theta))/8,perimeter=D*theta/2
 const Rh=area/perimeter
 const v=(1/n)*Math.pow(Rh,2/3)*Math.sqrt(S)
 const invert=(e.off??0)+(e.h??D)/2-D/2
 const qLs=area*v*1000
 const status=v<.6?'Riesgo sedimentación (<0,6 m/s)':v>3.0?'Velocidad excesiva (>3,0 m/s)':'OK (autolimpieza)'
 return {slopePct,fillPct:f*100,manningN:n,invertStart:invert,invertEnd:invert-dropM,hydraulicRadius:Rh,pipeLength:Math.hypot(L,dropM),dropM:+dropM.toFixed(4),velocityMs:+v.toFixed(2),capacityLs:+qLs.toFixed(2),status,ok:v>=.6&&v<=3.0}
}

// ============================================================================
// 3. 3-PHASE BALANCED ELECTRICAL PANEL SCHEDULE (L1/L2/L3 + DEMAND FACTOR)
// ============================================================================
export function demandFactorFor(kind,watts){
 if(kind==='Alumbrado')return 1.0
 if(kind==='Climatización'||kind==='Fuerza')return watts>10000?.85:1.0
 // Receptacles / General NEC 220.44 & REBT ITC-BT-10
 return watts<=3000?1.0:(3000+(watts-3000)*.5)/watts
}

export function analyzeThreePhasePanel(d,panelId){
 const circuits=(d.circuits||[]).filter(c=>c.panel===panelId)
 const phases={L1:0,L2:0,L3:0}
 const rows=[]
 let totalConnectedW=0,totalDemandW=0
 for(const [idx,c] of circuits.entries()){
  const watts=c.ids.reduce((s,id)=>s+(Number(get(d,id)?.load)||0),0)||Number(c.load)||0
  const df=demandFactorFor(c.type||'General',watts)
  const demW=watts*df
  totalConnectedW+=watts;totalDemandW+=demW
  const poles=Number(c.poles)||1
  const ph=poles>=3?'L1+L2+L3':(c.phase||['L1','L2','L3'][idx%3])
  if(poles>=3){phases.L1+=demW/3;phases.L2+=demW/3;phases.L3+=demW/3}
  else phases[ph]+=demW
  rows.push({id:c.id,name:c.name,poles,phase:ph,connectedW:+watts.toFixed(0),demandFactor:+df.toFixed(2),demandW:+demW.toFixed(0)})
 }
 const Vph=230,pf=0.92
 const I1=phases.L1/(Vph*pf),I2=phases.L2/(Vph*pf),I3=phases.L3/(Vph*pf)
 // Exact 3-phase vector neutral current I_N = sqrt(I1² + I2² + I3² - I1·I2 - I2·I3 - I3·I1)
 const In=Math.sqrt(Math.max(0,I1*I1+I2*I2+I3*I3-I1*I2-I2*I3-I3*I1))
 const avg=(phases.L1+phases.L2+phases.L3)/3||1
 const maxDev=Math.max(Math.abs(phases.L1-avg),Math.abs(phases.L2-avg),Math.abs(phases.L3-avg))
 const imbalancePct=totalDemandW>0?+(maxDev/avg*100).toFixed(1):0
 return {
  panelId,rows,
  phasesW:{L1:+phases.L1.toFixed(0),L2:+phases.L2.toFixed(0),L3:+phases.L3.toFixed(0)},
  phasesA:{L1:+I1.toFixed(1),L2:+I2.toFixed(1),L3:+I3.toFixed(1)},
  neutralA:+In.toFixed(1),
  totalConnectedW:+totalConnectedW.toFixed(0),
  totalDemandW:+totalDemandW.toFixed(0),
  demandKVA:+(totalDemandW/1000/pf).toFixed(2),
  imbalancePct,
  balanced:imbalancePct<=10
 }
}

// Greedy LPT 3-phase load balancer (assigns 1-pole circuits heaviest-first to least-loaded phase!)
export function balanceThreePhasePanel(d,panelId){
 const circuits=(d.circuits||[]).filter(c=>c.panel===panelId&&(Number(c.poles)||1)<3)
 const loads={L1:0,L2:0,L3:0}
 const scored=circuits.map(c=>({c,w:c.ids.reduce((s,id)=>s+(Number(get(d,id)?.load)||0),0)||Number(c.load)||100})).sort((a,b)=>b.w-a.w)
 for(const {c,w} of scored){
  const minPh=Object.entries(loads).sort((a,b)=>a[1]-b[1])[0][0]
  c.phase=minPh
  loads[minPh]+=w
 }
 return analyzeThreePhasePanel(d,panelId)
}

// ============================================================================
// 4. EXACT 3D TRIANGLE-MESH BVH HARD CLASH DETECTION (three-mesh-bvh!)
// ============================================================================
export function detectBVHClashes3D(d,world,maxClashes=40){
 world.updateMatrixWorld(true)
 const itemsById=new Map(d.items.map(e=>[e.id,e]))
 const disc=k=>['duct','pipe','tray','conduit','cable','flex','flexPipe','machine','air','plumbing','sprinkler','panel'].includes(k)?'MEP':['beam','column','brace','truss','footing','basewall'].includes(k)?'Estructura':'Arquitectura'

 // Gather world-space meshes with BVH + world Box3 for fast broadphase -> exact triangle-triangle narrowphase!
 const entries=[]
 for(const grp of world.children){
  const e=itemsById.get(grp.userData?.id)
  if(!e||['site','pool','room','ifcRef','cloud','tree','plant'].includes(e.k))continue
  const meshes=[]
  grp.traverse(o=>{if(o.isMesh&&!o.userData?.bars&&o.visible&&o.geometry?.attributes?.position?.count>=3)meshes.push(o)})
  if(!meshes.length)continue
  const m=meshes[0]
  const box=new T.Box3().setFromObject(m)
  if(box.isEmpty())continue
  entries.push({e,mesh:m,box,disc:disc(e.k),bvh:null})
 }

 const clashes=[]
 const invA=new T.Matrix4(),aToB=new T.Matrix4(),interBox=new T.Box3(),ctr=new T.Vector3()
 for(let i=0;i<entries.length&&clashes.length<maxClashes;i++){
  const A=entries[i]
  for(let j=i+1;j<entries.length&&clashes.length<maxClashes;j++){
   const B=entries[j]
   // Skip same-discipline non-MEP pairs or parent-host pairs (e.g. door inside its own host wall!)
   if(A.e.host===B.e.id||B.e.host===A.e.id)continue
   if(A.disc===B.disc&&A.disc!=='MEP')continue
   // Shrink slightly (5 mm tolerance) to ignore pure touching faces!
   if(!A.box.intersectsBox(B.box))continue
   interBox.copy(A.box).intersect(B.box)
   const sz=interBox.getSize(new T.Vector3())
   if(sz.x<.01||sz.y<.01||sz.z<.01)continue

   // Exact Triangle-to-Triangle BVH intersection test via three-mesh-bvh!
   try{
    A.bvh??=new MeshBVH(A.mesh.geometry)
    B.bvh??=new MeshBVH(B.mesh.geometry)
    invA.copy(A.mesh.matrixWorld).invert()
    aToB.multiplyMatrices(invA,B.mesh.matrixWorld)
    const hit=A.bvh.intersectsGeometry(B.mesh.geometry,aToB)
    if(!hit)continue
   }catch{
    continue
   }
   interBox.getCenter(ctr)
   clashes.push({
    a:A.e,b:B.e,
    pair:`${A.disc} ↔ ${B.disc}`,
    pt:[+ctr.x.toFixed(3),+ctr.z.toFixed(3)],
    y:+ctr.y.toFixed(3),
    exactBVH:true,
    overlapMm:Math.round(Math.min(sz.x,sz.y,sz.z)*1000)
   })
  }
 }
 return clashes
}

// ============================================================================
// 5. EUROCODE 3 (EN 1993-1-8) STEEL CONNECTION CHECK & EC2 REBAR BENDING SCHEDULE
// ============================================================================
export function checkSteelConnectionEC3({grade='S275',boltClass='8.8',boltDiaMm=20,nBolts=4,plateThickMm=12,weldThroatMm=6,weldLenMm=240,shearKN=120}){
 const fub=boltClass==='10.9'?1000:800 // MPa
 const fu=grade==='S355'?510:430 // MPa
 const gammaM2=1.25
 const As=0.78*Math.PI*(boltDiaMm/2)**2 // tensile stress area mm²
 const alphaV=boltClass==='10.9'?0.5:0.6
 // Single bolt shear capacity Fv,Rd (kN)
 const FvRd_1=alphaV*fub*As/gammaM2/1000
 const FvRd_total=FvRd_1*nBolts
 // Plate bearing capacity Fb,Rd (kN)
 const FbRd_total=2.5*0.8*fu*boltDiaMm*plateThickMm/gammaM2/1000*nBolts
 // Fillet weld resistance EN 1993-1-8 §4.5.3
 const betaW=grade==='S355'?0.9:0.85
 const fvwD=(fu/Math.sqrt(3))/(betaW*gammaM2)
 const FwRd=fvwD*weldThroatMm*weldLenMm/1000
 const governingRd=Math.min(FvRd_total,FbRd_total,FwRd)
 const util=+(shearKN/Math.max(.1,governingRd)).toFixed(3)
 return {
  code:'EN 1993-1-8 (EC3)',grade,boltClass,nBolts,boltDiaMm,
  FvRd_kN:+FvRd_total.toFixed(1),
  FbRd_kN:+FbRd_total.toFixed(1),
  FwRd_kN:+FwRd.toFixed(1),
  governingRd_kN:+governingRd.toFixed(1),
  shearKN,util,ok:util<=1.0
 }
}

// EC2 / ISO 3766 Rebar Bending Schedule (Planilla de Ferralla)
export function buildRebarBendingSchedule(d){
 const rows=[]
 let pos=1
 for(const e of d.items){
  if(!e.bars)continue
  const r=reinforcement(d,e)
  const dia=e.bars.diameter||12
  const mandrelMm=dia<=16?dia*4:dia*7
  const hookM=dia<=16?(dia*10)/1000:(dia*12)/1000
  const byShape=new Map()
  for(const b of r.bars){
   const shapeCode=b.axis?'00 (Recta)':e.k==='beam'||e.k==='column'?'51 (Estribo cerrado)':'11 (Patilla 90°)'
   const cutLen=b.axis?b.length:b.length+hookM*2
   const key=`${shapeCode}|${dia}|${cutLen.toFixed(2)}`
   const rec=byShape.get(key)||{pos:pos++,hostId:e.id,hostType:e.type,shapeCode,dia,mandrelMm,unitLen:+cutLen.toFixed(3),count:0,totalLen:0,massKg:0}
   rec.count++
   rec.totalLen=+(rec.totalLen+cutLen).toFixed(3)
   rec.massKg=+(rec.totalLen*(e.bars.mass||.888)).toFixed(2)
   byShape.set(key,rec)
  }
  rows.push(...byShape.values())
 }
 const totalMassKg=+rows.reduce((s,r)=>s+r.massKg,0).toFixed(2)
 const totalLengthM=+rows.reduce((s,r)=>s+r.totalLen,0).toFixed(2)
 return {standard:'EN 1992-1-1 (EC2) / ISO 3766',rows,totalBars:rows.reduce((s,r)=>s+r.count,0),totalLengthM,totalMassKg}
}
