// Exact Revit-Style Wall Corner Miter, T-Junction, X-Crossing & Compound Layer Join Engine (2D Plan + 3D)
import {len,dist,project,along} from './model.js'

const EPS=1e-6

function lineIntersect(p1,d1,p2,d2){
 const cross=d1[0]*d2[1]-d1[1]*d2[0]
 if(Math.abs(cross)<1e-5)return null
 const rx=p2[0]-p1[0],rz=p2[1]-p1[1]
 const t=(rx*d2[1]-rz*d2[0])/cross
 return [p1[0]+d1[0]*t,p1[1]+d1[1]*t,t]
}

// Compute exact world-space 4-corner mitered polygon [leftA, leftB, rightB, rightA] for a wall,
// resolving L-corners (exact face-to-face miter at ANY angle) and T-junctions (clean penetration into host core).
// Respects e.allowJoin === false and e.joinDisplay === 'No limpiar unión'.
export function computeWallMiter(e,levelWalls){
 const L=len(e)
 if(!e.b||L<1e-4)return null
 const ux=(e.b[0]-e.a[0])/L,uz=(e.b[1]-e.a[1])/L
 const nx=-uz,nz=ux,hw=e.w/2
 // Default square (unjoined) corners
 let leftA=[e.a[0]+nx*hw,e.a[1]+nz*hw]
 let rightA=[e.a[0]-nx*hw,e.a[1]-nz*hw]
 let leftB=[e.b[0]+nx*hw,e.b[1]+nz*hw]
 let rightB=[e.b[0]-nx*hw,e.b[1]-nz*hw]
 let joinedA=false,joinedB=false
 const uncleaned=e.joinDisplay==='No limpiar unión'||e.allowJoin===false
 if(uncleaned||!levelWalls?.length){
  return {leftA,leftB,rightB,rightA,joinedA,joinedB,uncleaned,u:[ux,uz],n:[nx,nz],L}
 }

 const solveEnd=(isB)=>{
  const P=isB?e.b:e.a
  // uOut points OUTWARD from the wall body toward the end P
  const uOut=isB?[ux,uz]:[-ux,-uz]
  const nL=[nx,nz],nR=[-nx,-nz]
  const pL=[P[0]+nx*hw,P[1]+nz*hw]
  const pR=[P[0]-nx*hw,P[1]-nz*hw]
  const maxReach=Math.max(e.w*3.2,0.85)
  let bestL=null,bestR=null,joined=false

  // 1. Check L-join (endpoint-to-endpoint) and T-join (endpoint onto body of another wall)
  let bestCandidate=null,bestScore=Infinity
  for(const o of levelWalls){
   if(o.id===e.id||!o.b||o.joinDisplay==='No limpiar unión'||o.allowJoin===false)continue
   const Lo=len(o);if(Lo<1e-4)continue
   const oux=(o.b[0]-o.a[0])/Lo,ouz=(o.b[1]-o.a[1])/Lo
   const cross=Math.abs(ux*ouz-uz*oux)
   if(cross<0.08)continue // nearly parallel / collinear
   const tol=.002 // A nearby opening or expansion gap is not a shared corner.
   const dA=dist(P,o.a),dB=dist(P,o.b)
   if(dA<=tol||dB<=tol){
    const score=Math.min(dA,dB)
    if(score<bestScore){
     bestScore=score
     // Orient partner vector vOut pointing AWAY from the corner along o
     const vOut=dA<=dB?[oux,ouz]:[-oux,-ouz]
     const Q=dA<=dB?o.a:o.b
     bestCandidate={kind:'L',o,Q,vOut,hw2:o.w/2}
    }
    continue
   }
   // Check T-junction onto body of wall o
   const proj=project(o,P)
   if(proj>=-o.w/2&&proj<=Lo+o.w/2){
    const hit=along(o,proj),dHit=dist(P,hit)
    if(proj>tol&&proj<Lo-tol&&dHit<=o.w/2+tol&&dHit+0.05<bestScore){
     bestScore=dHit+0.05
     bestCandidate={kind:'T',o,Q:hit,vOut:[oux,ouz],hw2:o.w/2}
    }
   }
  }

  if(!bestCandidate)return {Lpt:pL,Rpt:pR,joined:false}
  const {kind,Q,vOut,hw2}=bestCandidate
  // Normal of partner wall o
  const on=[-vOut[1],vOut[0]]
  if(kind==='L'){
   // Determine which side of partner wall o matches our left face vs right face!
   // Compute intersection of our left face (pL, uOut) with both faces of o:
   const oF1=[Q[0]+on[0]*hw2,Q[1]+on[1]*hw2]
   const oF2=[Q[0]-on[0]*hw2,Q[1]-on[1]*hw2]
   // Using signed turn (uOut x vOut):
   // When walking along e toward P (dir uOut), turning onto o (dir vOut):
   // Left normal of uOut is nLeft = (-uOut[1], uOut[0]); left normal of vOut is vLeft = (-vOut[1], vOut[0]).
   // The left face of uOut ALWAYS meets the left face of vOut! And right meets right!
   // Note: if !isB, e's left face (+nL) is actually uOut's RIGHT face! So match using dot(nL, uOutLeft):
   const uLeft=[-uOut[1],uOut[0]]
   const vLeft=[-vOut[1],vOut[0]]
   const eLeftIsULeft=(nL[0]*uLeft[0]+nL[1]*uLeft[1])>0
   const oMatchForELeft=eLeftIsULeft?[Q[0]+vLeft[0]*hw2,Q[1]+vLeft[1]*hw2]:[Q[0]-vLeft[0]*hw2,Q[1]-vLeft[1]*hw2]
   const oMatchForERight=eLeftIsULeft?[Q[0]-vLeft[0]*hw2,Q[1]-vLeft[1]*hw2]:[Q[0]+vLeft[0]*hw2,Q[1]+vLeft[1]*hw2]
   const iL=lineIntersect(pL,uOut,oMatchForELeft,vOut)
   const iR=lineIntersect(pR,uOut,oMatchForERight,vOut)
   if(iL&&Math.abs(iL[2])<=maxReach)bestL=[iL[0],iL[1]]
   if(iR&&Math.abs(iR[2])<=maxReach)bestR=[iR[0],iR[1]]
   // For Butt/Square Off join mode, clip slightly if user selected Square Off
   if(e.joinType==='En escuadra (Square off)'){
    const tAvg=((iL?iL[2]:0)+(iR?iR[2]:0))/2
    if(Math.abs(tAvg)<=maxReach){
     bestL=[pL[0]+uOut[0]*tAvg,pL[1]+uOut[1]*tAvg]
     bestR=[pR[0]+uOut[0]*tAvg,pR[1]+uOut[1]*tAvg]
    }
   }
   joined=true
  }else{
   // T-junction: butt cleanly against the NEAR face of partner wall o (zero interior overlap / zero Z-fighting!)
   const nearSign=(on[0]*uOut[0]+on[1]*uOut[1])<0?1:-1
   const nearFace=[Q[0]+on[0]*hw2*nearSign,Q[1]+on[1]*hw2*nearSign]
   const iL=lineIntersect(pL,uOut,nearFace,vOut)
   const iR=lineIntersect(pR,uOut,nearFace,vOut)
   if(iL&&iL[2]>=-L*.45&&iL[2]<=maxReach)bestL=[iL[0],iL[1]]
   if(iR&&iR[2]>=-L*.45&&iR[2]<=maxReach)bestR=[iR[0],iR[1]]
   joined=true
  }
  return {Lpt:bestL||pL,Rpt:bestR||pR,joined,isL:kind==='L'}
 }

 const endA=solveEnd(false),endB=solveEnd(true)
 leftA=endA.Lpt;rightA=endA.Rpt;joinedA=endA.joined
 leftB=endB.Lpt;rightB=endB.Rpt;joinedB=endB.joined
 return {leftA,leftB,rightB,rightA,joinedA,joinedB,isLA:!!endA.isL,isLB:!!endB.isL,uncleaned:false,u:[ux,uz],n:[nx,nz],L}
}

// Compute exact world-space miter polygons for ALL walls on a level in one fast pass (cached per frame)
export function computeLevelWallMiters(walls){
 const map=new Map()
 // Only walls crossing either end can take part in an L or T join.
 // Cap the index cost for very long diagonal walls using a separate list.
 const cells=new Map(),long=[],key=(x,z)=>x+','+z
 for(const w of walls){
  if(!w.b)continue
  const pad=w.w/2+.003
  const x0=Math.floor((Math.min(w.a[0],w.b[0])-pad)/4),x1=Math.floor((Math.max(w.a[0],w.b[0])+pad)/4)
  const z0=Math.floor((Math.min(w.a[1],w.b[1])-pad)/4),z1=Math.floor((Math.max(w.a[1],w.b[1])+pad)/4)
  if((x1-x0+1)*(z1-z0+1)>256){long.push(w);continue}
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
   const k=key(x,z)
   if(!cells.has(k))cells.set(k,[])
   cells.get(k).push(w)
  }
 }
 const at=p=>cells.get(key(Math.floor(p[0]/4),Math.floor(p[1]/4)))||[]
 for(const w of walls)if(w.b){
  const pool=new Set([...at(w.a),...at(w.b),...long])
  map.set(w.id,computeWallMiter(w,Array.from(pool)))
 }
 return map
}

// Local 2D coordinates (relative to wall midpoint & rotated by -angle(e)) for 3D mitered wall extrusion!
export function localMiterOffsets(e,levelWalls,known){
 const m=known||computeWallMiter(e,levelWalls)
 if(!m||m.uncleaned)return null
 const mx=(e.a[0]+e.b[0])/2,mz=(e.a[1]+e.b[1])/2
 const [ux,uz]=m.u,[nx,nz]=m.n
 // Transform world point to local (x along wall, z along right-normal matching scene.js group rotation -angle(e))
 // Wait: in scene.js, group.rotation.y = -angle(e): local +X = (cos a, sin a) = u; local +Z = (-sin a, cos a) = n!
 const toLocal=p=>{
  const dx=p[0]-mx,dz=p[1]-mz
  return [dx*ux+dz*uz,dx*nx+dz*nz]
 }
 const lA=toLocal(m.leftA),lB=toLocal(m.leftB),rB=toLocal(m.rightB),rA=toLocal(m.rightA)
 return {
  leftA:lA,leftB:lB,rightB:rB,rightA:rA,
  minX:Math.min(lA[0],rA[0]),maxX:Math.max(lB[0],rB[0]),
  joinedA:m.joinedA,joinedB:m.joinedB
 }
}

// Find connected chain of walls (for Revit TAB Chain Selection!)
export function findConnectedWallChain(d,startWall,level){
 if(!startWall?.b)return []
 const sameKind=startWall.k
 const pool=d.items.filter(e=>e.k===sameKind&&e.l===level&&e.b)
 const visited=new Set([startWall.id])
 const queue=[startWall]
 while(queue.length){
  const cur=queue.shift()
  for(const o of pool){
   if(visited.has(o.id))continue
   const tol=.002
   if(cur.allowJoin===false||o.allowJoin===false)continue
   const onFace=(p,w)=>{
    if(w.k!=='wall')return false
    const t=project(w,p)
    return t>tol&&t<len(w)-tol&&dist(p,along(w,t))<=w.w/2+tol
   }
   const hits=[cur.a,cur.b].some(p=>[o.a,o.b].some(q=>dist(p,q)<=tol)||onFace(p,o))||[o.a,o.b].some(p=>onFace(p,cur))
   if(hits){visited.add(o.id);queue.push(o)}
  }
 }
 return [...visited]
}

// Find all wall endpoints sharing a corner with (wall, endKey) for "Keep Wall Joins" corner dragging!
export function findJoinedWallEnds(d,wall,endKey){
 const pt=wall[endKey]
 if(!pt||wall.allowJoin===false)return []
 const tol=.002
 const linked=[]
 for(const o of d.items){
  if(o.id===wall.id||o.k!=='wall'||o.l!==wall.l||!o.b||o.pin||o.allowJoin===false)continue
  if(dist(o.a,pt)<=tol)linked.push({e:o,end:'a'})
  else if(dist(o.b,pt)<=tol)linked.push({e:o,end:'b'})
 }
 return linked
}
