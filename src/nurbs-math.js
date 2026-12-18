// Zero-dependency Rational NURBS B-Spline Curve/Surface & Exact Circular Arc Wall Math (Cox–de Boor)
export function clampedKnotVector(nCtrl,degree){
 const p=Math.min(Math.max(1,degree),Math.max(1,nCtrl-1))
 const m=nCtrl+p+1
 const knots=new Array(m)
 for(let i=0;i<m;i++){
  if(i<=p)knots[i]=0
  else if(i>=m-p-1)knots[i]=1
  else knots[i]=(i-p)/(nCtrl-p)
 }
 return {knots,p}
}

function bsplineBasis(i,p,u,knots){
 if(p===0){
  const last=knots[knots.length-1]
  if(u===last&&knots[i]<last&&knots[i+1]===last)return 1
  return u>=knots[i]&&u<knots[i+1]?1:0
 }
 const d1=knots[i+p]-knots[i],d2=knots[i+p+1]-knots[i+1]
 let r=0
 if(d1>1e-12)r+=((u-knots[i])/d1)*bsplineBasis(i,p-1,u,knots)
 if(d2>1e-12)r+=((knots[i+p+1]-u)/d2)*bsplineBasis(i+1,p-1,u,knots)
 return r
}

export function evalNURBSCurve(ctrlPts,weights=null,degree=3,u=0){
 const n=ctrlPts.length
 if(!n)return [0,0,0]
 if(n===1)return ctrlPts[0].slice()
 const dim=ctrlPts[0].length
 const t=Math.max(0,Math.min(1,u))
 const {knots,p}=clampedKnotVector(n,degree)
 const out=new Array(dim).fill(0)
 let wSum=0
 for(let i=0;i<n;i++){
  const w=(weights?.[i]??1)*bsplineBasis(i,p,t,knots)
  if(w===0)continue
  wSum+=w
  for(let k=0;k<dim;k++)out[k]+=ctrlPts[i][k]*w
 }
 if(wSum>1e-12)for(let k=0;k<dim;k++)out[k]/=wSum
 return out
}

export function evalNURBSSurface(gridPts,gridWeights=null,degU=3,degV=3,u=0,v=0){
 const nu=gridPts.length,nv=gridPts[0]?.length||0
 if(!nu||!nv)return [0,0,0]
 const {knots:ku,p:pu}=clampedKnotVector(nu,degU)
 const {knots:kv,p:pv}=clampedKnotVector(nv,degV)
 const tu=Math.max(0,Math.min(1,u)),tv=Math.max(0,Math.min(1,v))
 let x=0,y=0,z=0,wSum=0
 for(let i=0;i<nu;i++){
  const bu=bsplineBasis(i,pu,tu,ku)
  if(bu===0)continue
  for(let j=0;j<nv;j++){
   const bv=bsplineBasis(j,pv,tv,kv)
   if(bv===0)continue
   const w=(gridWeights?.[i]?.[j]??1)*bu*bv
   wSum+=w
   const P=gridPts[i][j]
   x+=P[0]*w;y+=P[1]*w;z+=P[2]*w
  }
 }
 return wSum>1e-12?[x/wSum,y/wSum,z/wSum]:[0,0,0]
}

export function evalWallCurveAt(e,t){
 const tc=Math.max(0,Math.min(1,t))
 const c=e?.curve
 if(!c||!e?.b){
  const dx=(e.b?.[0]??e.a[0])-e.a[0],dz=(e.b?.[1]??e.a[1])-e.a[1],L=Math.hypot(dx,dz)||1
  const tx=dx/L,tz=dz/L
  return {pt:[e.a[0]+dx*tc,e.a[1]+dz*tc],tangent:[tx,tz],normal:[-tz,tx]}
 }
 const evalPos=u=>{
  if(c.type==='nurbs'&&c.ctrlPts?.length>=3){
   return evalNURBSCurve(c.ctrlPts,c.weights||null,c.degree||3,u)
  }
  const dx=e.b[0]-e.a[0],dz=e.b[1]-e.a[1],chord=Math.hypot(dx,dz)||1
  const bulge=Number(c.bulge)||0.28
  if(Math.abs(bulge)<1e-4)return [e.a[0]+dx*u,e.a[1]+dz*u]
  const h=bulge*chord
  const nx=-dz/chord,nz=dx/chord
  const R=(chord*chord/4+h*h)/(2*Math.abs(h))
  const sgn=Math.sign(h)
  const mx=(e.a[0]+e.b[0])/2,mz=(e.a[1]+e.b[1])/2
  const cx=mx+nx*sgn*(h*sgn-R),cz=mz+nz*sgn*(h*sgn-R)
  const a0=Math.atan2(e.a[1]-cz,e.a[0]-cx)
  let a1=Math.atan2(e.b[1]-cz,e.b[0]-cx)
  const aMid=Math.atan2((mz+nz*h)-cz,(mx+nx*h)-cx)
  const normA=a=>{while(a<=-Math.PI)a+=Math.PI*2;while(a>Math.PI)a-=Math.PI*2;return a}
  const dMid=normA(aMid-a0)
  let da=normA(a1-a0)
  if(Math.sign(dMid)!==Math.sign(da)||Math.abs(dMid)>Math.abs(da)){
   da=da>0?da-Math.PI*2:da+Math.PI*2
  }
  const ang=a0+da*u
  return [cx+R*Math.cos(ang),cz+R*Math.sin(ang)]
 }
 const eps=1e-4
 const p0=evalPos(Math.max(0,tc-eps)),p1=evalPos(Math.min(1,tc+eps)),pt=evalPos(tc)
 const dtx=p1[0]-p0[0],dtz=p1[1]-p0[1],mag=Math.hypot(dtx,dtz)||1
 const tx=dtx/mag,tz=dtz/mag
 return {pt,tangent:[tx,tz],normal:[-tz,tx]}
}

export function sampleWallCurve(e,segs=null){
 const n=Math.max(8,Math.min(96,segs||e.curve?.segs||28))
 const samples=[]
 let total=0
 for(let i=0;i<=n;i++){
  const t=i/n,s=evalWallCurveAt(e,t)
  if(i>0)total+=Math.hypot(s.pt[0]-samples[i-1].pt[0],s.pt[1]-samples[i-1].pt[1])
  samples.push({...s,t,arcLen:total})
 }
 return {samples,totalLength:total}
}

export function wallCurveLength(e){
 if(!e?.curve||!e.b)return e?.b?Math.hypot(e.b[0]-e.a[0],e.b[1]-e.a[1]):(e?.w||0)
 return sampleWallCurve(e,32).totalLength
}

export function evalWallCurveByDist(e,distAlong){
 const {samples,totalLength}=sampleWallCurve(e,40)
 const s=Math.max(0,Math.min(totalLength,distAlong))
 for(let i=0;i<samples.length-1;i++){
  if(s<=samples[i+1].arcLen||i===samples.length-2){
   const span=Math.max(1e-6,samples[i+1].arcLen-samples[i].arcLen)
   const f=(s-samples[i].arcLen)/span
   return evalWallCurveAt(e,samples[i].t+(samples[i+1].t-samples[i].t)*f)
  }
 }
 return samples.at(-1)
}

export function projectOntoWallCurve(e,worldPt){
 const {samples}=sampleWallCurve(e,40)
 let nearest=0,min=Infinity
 for(let i=0;i<samples.length;i++){
  const p=samples[i].pt,d=(worldPt[0]-p[0])**2+(worldPt[1]-p[1])**2
  if(d<min){min=d;nearest=i}
 }
 // Preserve the arc-length parameterization used by evalWallCurveByDist.
 let lo=Math.max(0,nearest-1)/40,hi=Math.min(40,nearest+1)/40
 const error=t=>{
  const p=evalWallCurveAt(e,t).pt
  return Math.hypot(p[0]-worldPt[0],p[1]-worldPt[1])
 }
 for(let i=0;i<32;i++){
  const l=(2*lo+hi)/3,r=(lo+2*hi)/3
  if(error(l)<error(r))hi=r
  else lo=l
 }
 const t=error(nearest/40)<=error((lo+hi)/2)?nearest/40:(lo+hi)/2
 const i=Math.min(39,Math.floor(t*40))
 const arcLen=samples[i].arcLen+(samples[i+1].arcLen-samples[i].arcLen)*(40*t-i)
 return {...evalWallCurveAt(e,t),arcLen,t,dist:error(t)}

}
