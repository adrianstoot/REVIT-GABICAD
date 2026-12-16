// Three.js 3D Surface & Adaptive Structural Mesh Builders for Revit Conceptual Massing,
// Divided Surfaces, Geodesic Diagrids, Double-Curved Model-by-Face Shells & Articulated Brise-Soleil Louver Wings!
import * as T from 'three'
import {evalMassPoint,evalMassNormal} from './massing.js'
import {getPBRTexture,addTriplanarUVs} from './pbr-steel-cube.js'

const V=(...a)=>new T.Vector3(...a),Y=V(0,1,0)

function makeStrutGeometry(struts){
 // Batch all cylindrical/box ribs & fins into one crisp indexed BufferGeometry!
 const pos=[],nrm=[]
 const pushQuad=(a,b,c,d)=>{
  const e1=V(b[0]-a[0],b[1]-a[1],b[2]-a[2]),e2=V(c[0]-a[0],c[1]-a[1],c[2]-a[2])
  const nm=e1.cross(e2).normalize()
  for(const pt of [a,b,c,a,c,d]){pos.push(...pt);nrm.push(nm.x,nm.y,nm.z)}
 }
 for(const s of struts){
  const {p0,p1,n0,n1,w,d}=s
  const dir=V(p1[0]-p0[0],p1[1]-p0[1],p1[2]-p0[2])
  if(dir.lengthSq()<1e-6)continue
  dir.normalize()
  const out0=V(...n0).normalize(),out1=V(...n1).normalize()
  const side0=new T.Vector3().crossVectors(dir,out0).normalize()
  const side1=new T.Vector3().crossVectors(dir,out1).normalize()
  if(side0.lengthSq()<.01)side0.set(1,0,0)
  if(side1.lengthSq()<.01)side1.set(1,0,0)
  const hw=w/2
  const pt=(base,side,out,s,t)=>[base[0]+side.x*s+out.x*t,base[1]+side.y*s+out.y*t,base[2]+side.z*s+out.z*t]
  const a0=pt(p0,side0,out0,-hw,0),b0=pt(p0,side0,out0,hw,0),c0=pt(p0,side0,out0,hw,d),d0=pt(p0,side0,out0,-hw,d)
  const dTip=s.d1??d
  const a1=pt(p1,side1,out1,-hw,0),b1=pt(p1,side1,out1,hw,0),c1=pt(p1,side1,out1,hw,dTip),d1=pt(p1,side1,out1,-hw,dTip)
  pushQuad(a0,b0,b1,a1)
  pushQuad(b0,c0,c1,b1)
  pushQuad(c0,d0,d1,c1)
  pushQuad(d0,a0,a1,d1)
  pushQuad(d0,c0,b0,a0)
  pushQuad(a1,b1,c1,d1)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('normal',new T.Float32BufferAttribute(nrm,3))
 return geo
}

function buildSurfaceBandGeometry(form,L,W,H,vMin,vMax,thickness,uSegs,vSegs){
 const pos=[]
 const tri=(a,b,c)=>pos.push(...a,...b,...c)
 const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)}
 const outerGrid=[],innerGrid=[]
 for(let j=0;j<=vSegs;j++){
  const v=vMin+(vMax-vMin)*j/vSegs
  const oRow=[],iRow=[]
  for(let i=0;i<=uSegs;i++){
   const u=(i%uSegs)/uSegs
   const p=evalMassPoint(form,L,W,H,u,v)
   const n=evalMassNormal(form,L,W,H,u,v)
   oRow.push([p[0]+n[0]*thickness*.5,p[1]+n[1]*thickness*.5,p[2]+n[2]*thickness*.5])
   iRow.push([p[0]-n[0]*thickness*.5,p[1]-n[1]*thickness*.5,p[2]-n[2]*thickness*.5])
  }
  outerGrid.push(oRow);innerGrid.push(iRow)
 }
 for(let j=0;j<vSegs;j++){
  for(let i=0;i<uSegs;i++){
   quad(outerGrid[j][i],outerGrid[j][i+1],outerGrid[j+1][i+1],outerGrid[j+1][i])
   if(thickness>.02)quad(innerGrid[j][i+1],innerGrid[j][i],innerGrid[j+1][i],innerGrid[j+1][i+1])
  }
 }
 // Close bottom & top rims if shell has thickness
 if(thickness>.02){
  for(let i=0;i<uSegs;i++){
   quad(innerGrid[0][i],innerGrid[0][i+1],outerGrid[0][i+1],outerGrid[0][i])
   quad(outerGrid[vSegs][i],outerGrid[vSegs][i+1],innerGrid[vSegs][i+1],innerGrid[vSegs][i])
  }
 }
 // Seal pointed vault ridge seam cleanly at v = 1 so no narrow slot shows along the apex!
 if(vMax>=.99&&form?.profile?.includes('Óvalo apuntado')){
  const half=Math.floor(uSegs/2)
  for(let i=0;i<half;i++){
   const j0=uSegs-i,j1=uSegs-(i+1)
   quad(outerGrid[vSegs][i],outerGrid[vSegs][i+1],outerGrid[vSegs][j1],outerGrid[vSegs][j0])
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.computeVertexNormals()
 return geo
}

function makeMaterial(colHex,matName,S,opacity=1,doubleSided=true){
 const ghost=S.style==='Rayos X'
 const effOp=ghost?Math.min(opacity,.14):opacity
 const realistic=['Realista','Trazado de rayos'].includes(S.style)
 if(S.style==='Línea oculta')return {mat:new T.MeshBasicMaterial({color:S.darkCanvas?0x222933:0xffffff,side:doubleSided?T.DoubleSide:T.FrontSide}),tex:null}
 const isMetal=['Acero','Acero blanco','Aluminio','Grafito'].includes(matName)
 const tex=realistic&&effOp===1?getPBRTexture(matName,colHex):null
 const mat=realistic
  ?new T.MeshStandardMaterial({color:tex?0xffffff:colHex,map:tex||null,bumpMap:tex||null,bumpScale:tex?.03:0,roughness:isMetal?.32:effOp<1?.12:.65,metalness:isMetal?.55:.08,transparent:effOp<1,opacity:effOp,depthWrite:effOp===1,side:doubleSided?T.DoubleSide:T.FrontSide})
  :new T.MeshLambertMaterial({color:colHex,transparent:effOp<1,opacity:effOp,depthWrite:effOp===1,side:doubleSided?T.DoubleSide:T.FrontSide})
 return {mat,tex}
}

function addStyledMesh(grp,geo,colHex,matName,S,opacity=1,edgeThresh=24,doubleSided=true){
 const {mat,tex}=makeMaterial(colHex,matName,S,opacity,doubleSided)
 if(tex)addTriplanarUVs(geo)
 const mesh=new T.Mesh(geo,mat)
 mesh.userData.baseColor=tex?0xffffff:colHex
 mesh.visible=S.style!=='Estructura alámbrica'
 mesh.castShadow=opacity>=.95&&S.style!=='Rayos X'
 mesh.receiveShadow=true
 grp.add(mesh)
 if(S.style!=='Sombreado'&&edgeThresh>0){
  const ls=new T.LineSegments(new T.EdgesGeometry(geo,edgeThresh),new T.LineBasicMaterial({color:S.darkCanvas?0xdddddd:0x2b3540,transparent:true,opacity:opacity<1?.38:.55}))
  ls.userData.baseColor=S.darkCanvas?0xdddddd:0x2b3540
  grp.add(ls)
 }
}

// Build Adaptive Structural Ribs / Geodesic Diagrid / Mullions directly on a mass or curved face!
function buildRibsAndGrid(grp,d,form,L,W,H,vMin,vMax,opts,S){
 const uDiv=Math.max(4,Math.min(72,opts.uDiv||32))
 const vDiv=Math.max(2,Math.min(36,opts.vDiv||10))
 const pat=opts.pattern||'Costillas estructurales'
 const ribW=opts.ribW||.28,ribD=opts.ribD||.58,ribOff=opts.ribOff||0
 const ribCol=d.colors[opts.ribMat||'Acero blanco']||'#f1f4f8'
 const struts=[]
 const lift=(p,n)=>ribOff?[p[0]+n[0]*ribOff,p[1]+n[1]*ribOff,p[2]+n[2]*ribOff]:p

 if(pat==='Costillas estructurales'||pat==='Rectángulo'){
  // Sweeping structural steel ribs along every U meridian!
  const vSteps=Math.max(8,vDiv)
  for(let i=0;i<uDiv;i++){
   const u=i/uDiv
   for(let j=0;j<vSteps;j++){
    const va=vMin+(vMax-vMin)*j/vSteps,vb=vMin+(vMax-vMin)*(j+1)/vSteps
    const n0=evalMassNormal(form,L,W,H,u,va),n1=evalMassNormal(form,L,W,H,u,vb)
    struts.push({p0:lift(evalMassPoint(form,L,W,H,u,va),n0),p1:lift(evalMassPoint(form,L,W,H,u,vb),n1),n0,n1,w:ribW,d:ribD})
   }
  }
  // Horizontal ring purlins / transoms
  if(pat==='Rectángulo'||opts.horizontalRings){
   const uSteps=Math.max(uDiv,28)
   for(let j=0;j<=vDiv;j++){
    const v=vMin+(vMax-vMin)*j/vDiv
    for(let i=0;i<uSteps;i++){
     const ua=i/uSteps,ub=(i+1)%uSteps/uSteps
     const n0=evalMassNormal(form,L,W,H,ua,v),n1=evalMassNormal(form,L,W,H,ub,v)
     struts.push({p0:lift(evalMassPoint(form,L,W,H,ua,v),n0),p1:lift(evalMassPoint(form,L,W,H,ub,v),n1),n0,n1,w:ribW*.75,d:ribD*.7})
    }
   }
  }
 }else if(pat==='Triángulo / Geodésico'||pat==='Romboide'){
  const isTri=pat.startsWith('Triángulo')
  for(let j=0;j<vDiv;j++){
   const va=vMin+(vMax-vMin)*j/vDiv,vb=vMin+(vMax-vMin)*(j+1)/vDiv
   const shift=(j%2)*.5/uDiv
   for(let i=0;i<uDiv;i++){
    const ua=(i/uDiv+shift)%1,ub=((i+1)/uDiv+shift)%1,um=((i+.5)/uDiv+shift)%1
    const pa=evalMassPoint(form,L,W,H,ua,va),pb=evalMassPoint(form,L,W,H,ub,va),pm=evalMassPoint(form,L,W,H,um,vb)
    const na=evalMassNormal(form,L,W,H,ua,va),nb=evalMassNormal(form,L,W,H,ub,va),nm=evalMassNormal(form,L,W,H,um,vb)
    struts.push({p0:pa,p1:pm,n0:na,n1:nm,w:ribW,d:ribD*.85})
    struts.push({p0:pb,p1:pm,n0:nb,n1:nm,w:ribW,d:ribD*.85})
    if(isTri)struts.push({p0:pa,p1:pb,n0:na,n1:nb,w:ribW*.9,d:ribD*.8})
   }
  }
 }
 if(struts.length){
  const geo=makeStrutGeometry(struts)
  addStyledMesh(grp,geo,ribCol,opts.ribMat||'Acero blanco',S,1,0,false)
 }
}

// Build Articulated Cantilevered Roof Louver Wings (Sculpted Curved Interlocking Brise-Soleil Combs!)
function buildLouverWings(grp,d,form,L,W,H,fins,S){
 if(!fins?.enabled)return
 const count=Math.max(6,Math.min(72,fins.count||54))
 const vA=Math.max(.2,Math.min(.9,fins.vAnchor??.54))
 const maxLen=Math.max(1,fins.length||20)
 const crossRad=((Number(fins.crossAngle)??30))*Math.PI/180
 const fw=fins.width||.30,fd=Math.max(.95,fins.depth||fw*4.2)
 const finCol=d.colors[fins.mat||'Blanco']||'#ffffff'
 const rotRad=(Number(form?.rotY)||0)*Math.PI/180
 const cR=Math.cos(rotRad),sR=Math.sin(rotRad)
 const rot=(x,y,z)=>[x*cR-z*sR,y,x*sR+z*cR]
 const struts=[]

 // Two symmetrical sweeping curved wing combs anchored along side A (u: 0.04..0.46) and side B (u: 0.54..0.96)!
 for(const side of [0,1]){
  const uStart=side===0?0.04:0.54
  const uEnd=side===0?0.46:0.96
  const leanSign=side===0?-1:1
  const tips=[]
  for(let i=0;i<count;i++){
   const t=i/(count-1)
   const u=uStart+(uEnd-uStart)*t
   // Dramatic soaring asymmetric-graceful wing crest (rises smoothly high across the arch!)
   const env=Math.pow(Math.sin(t*Math.PI),0.56)
   const finL=maxLen*(0.22+0.78*env)
   const pBase=evalMassPoint(form,L,W,H,u,vA)
   // 3 sculpted curved segments per blade curving gently inward like articulated steel wings!
   const segs=3
   let prev=pBase
   for(let s=0;s<segs;s++){
    const f0=s/segs,f1=(s+1)/segs
    const ang0=crossRad*(0.76+0.42*f0),ang1=crossRad*(0.76+0.42*f1)
    const angMid=(ang0+ang1)/2
    const [dx,dy,dz]=rot(0,Math.cos(angMid),leanSign*Math.sin(angMid))
    const segL=finL/segs
    const next=[prev[0]+dx*segL,prev[1]+dy*segL,prev[2]+dz*segL]
    const n0=rot(0,-leanSign*Math.sin(ang0),Math.cos(ang0))
    const n1=rot(0,-leanSign*Math.sin(ang1),Math.cos(ang1))
    const d0=fd*(1-0.55*f0),d1=fd*(1-0.55*f1)
    struts.push({p0:prev,p1:next,n0,n1,w:fw,d:d0,d1})
    prev=next
   }
   tips.push(prev)
  }
  // Curved structural hinge spine tying the wing bases + sleek upper crest rail unifying the sweeping silhouette!
  for(let i=0;i<count-1;i++){
   const ua=uStart+(uEnd-uStart)*(i/(count-1)),ub=uStart+(uEnd-uStart)*((i+1)/(count-1))
   struts.push({p0:evalMassPoint(form,L,W,H,ua,vA),p1:evalMassPoint(form,L,W,H,ub,vA),n0:[0,1,0],n1:[0,1,0],w:fw*1.9,d:fw*1.9})
   struts.push({p0:tips[i],p1:tips[i+1],n0:[0,1,0],n1:[0,1,0],w:fw*.95,d:fw*1.1})
  }
 }
 if(struts.length){
  const geo=makeStrutGeometry(struts)
  addStyledMesh(grp,geo,finCol,fins.mat||'Blanco',S,1,0,false)
 }
}

// 1. Build 3D Conceptual Mass (with Lofted Organic Surface + Divided Surface Grid + Adaptive Ribs + Louver Wings!)
export function buildConceptualMass3D(d,e,colorHex,S){
 const form=e.massForm
 if(!form||form.profile==='Prisma rectangular')return null
 const L=Math.abs(e.b[0]-e.a[0]),W=Math.abs(e.b[1]-e.a[1]),H=e.h
 const grp=new T.Group()
 const uSegs=form.uSegs||36,vSegs=form.vSegs||20
 const isDome=form.profile.includes('Cúpula')
 const isTwisted=form.profile.includes('Torre torsionada')
 const baseOp=isTwisted?.72:isDome?.26:.32

 if(!e.divided?.hideShell){
  const shellGeo=buildSurfaceBandGeometry(form,L,W,H,0,1,0,uSegs,vSegs)
  addStyledMesh(grp,shellGeo,colorHex,e.mat,S,baseOp,isTwisted?20:32,true)
 }

 // If Divided Surface is configured, build real 3D adaptive structural ribs / geodesic diagrid / cantilevered brise-soleil wings!
 if(e.divided){
  if(e.divided.pattern&&e.divided.pattern!=='Ninguno'){
   buildRibsAndGrid(grp,d,form,L,W,H,0,1,e.divided,S)
  }
  if(e.divided.fins?.enabled){
   buildLouverWings(grp,d,form,L,W,H,e.divided.fins,S)
  }
 }
 return grp
}

// 2. Build TRUE Double-Curved Model-by-Face Shell (Wall by Face / Curtain System by Face / Roof by Face!)
export function buildFaceShell3D(d,e,colorHex,S){
 const fs=e.faceShell
 if(!fs?.massForm)return null
 const L=Math.abs(e.b[0]-e.a[0]),W=Math.abs(e.b[1]-e.a[1]),H=fs.h||e.h
 const grp=new T.Group()
 const vMin=fs.vMin??0,vMax=fs.vMax??1
 const isGlass=e.k==='glass'
 const uSegs=Math.max(24,fs.massForm.uSegs||48)
 const vSegs=Math.max(6,Math.round((vMax-vMin)*(fs.massForm.vSegs||24)))
 const thick=isGlass?.04:(fs.thickness||e.w||.35)
 const opacity=isGlass?(e.mat==='Vidrio blanco'?.62:.54):1

 const geo=buildSurfaceBandGeometry(fs.massForm,L,W,H,vMin,vMax,thick,uSegs,vSegs)
 addStyledMesh(grp,geo,colorHex,e.mat,S,opacity,isGlass?0:36,true)

 // Curtain System mullions along U & V
 if(isGlass&&fs.mullions!==false){
  buildRibsAndGrid(grp,d,fs.massForm,L,W,H,vMin,vMax,{
   uDiv:fs.uGrid||36,vDiv:fs.vGrid||4,pattern:'Rectángulo',horizontalRings:true,
   ribW:.11,ribD:.16,ribMat:'Acero blanco'
  },S)
 }
 // Exterior Structural Ribs on Curved Shell Wall / Roof (offset proudly outside shell face!)
 if(fs.ribs){
  buildRibsAndGrid(grp,d,fs.massForm,L,W,H,vMin,vMax,{
   uDiv:fs.ribCount||40,vDiv:14,pattern:'Costillas estructurales',
   ribW:.32,ribD:.68,ribOff:thick*.46,ribMat:fs.ribMat||'Acero blanco'
  },S)
 }
 return grp
}
