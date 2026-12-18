import {reinforcement} from './reinforcement.js'
import {inPhase,stateOf} from './phases.js'
import {ifcPart,writeIFC} from './ifc-geometry.js'
import {equipmentGeometry,isEquipment,domain} from './services.js'
import {steelGeometry3D} from './steel.js'
import {precastGeometry3D} from './precast.js'
import {analyticalGeometry3D} from './analyze.js'
import {siteGeometry3D} from './site-insert.js'
import {buildPolygonSlab3D,buildPitchedRoof3D,buildAdvancedWall3D,buildMultiRunStair3D,buildTopoTerrain3D} from './sketch-roof-stair.js'
import {sectionCameraAndPlanes,sectionBoxPlanesAndHelper,initSectionBox} from './sections.js'
import {buildSteelMember3D,getPBRTexture,addTriplanarUVs} from './pbr-steel-cube.js'
import {diagramElement} from './ai-elevation.js'
import {buildSweptFitting3D} from './fem-mep.js'
import {perforatedWall} from './wall-apertures.js'
import {localMiterOffsets,computeLevelWallMiters} from './wall-joins.js'
import {buildConceptualMass3D,buildFaceShell3D} from './massing-3d.js'
import {getElementBRepMeta,clearBRepRegistry,buildBRepCurvedWall3D,buildBRepCompound3D,buildBRepSweptElement3D,buildBRepBooleanElement3D} from './brep-kernel.js'
import {expandNestedFamilies,solidVisibleAtDetail} from './family-solver.js'
import {applyPhysicalPBRStudio} from './collab-render.js'
import {buildComplexStair3D,isComplexCurtainWall,buildComplexCurtainWall3D} from './stairs-curtain.js'
import {isInstancingCandidate,buildInstancedBatches,perfTelemetry} from './perf-engine.js'
import * as T from 'three'
import {OBJExporter} from 'three/examples/jsm/exporters/OBJExporter.js'
import {STLExporter} from 'three/examples/jsm/exporters/STLExporter.js'
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js'
import {USDZExporter} from 'three/examples/jsm/exporters/USDZExporter.js'
import {get,height,len,angle,along,project,kinds,annotation,bounds,slabPieces} from './model.js'

const V=(...a)=>new T.Vector3(...a), boxG=new T.BoxGeometry(), boxE=new T.EdgesGeometry(boxG), ball=new T.IcosahedronGeometry(1,0), tube=new T.CylinderGeometry(1,1,1,9),ellipse=new T.CylinderGeometry(.5,.5,1,48)
const frame='#364048', steel='#61696c', pane='#668da1'
const quad=(a,b,c,d)=>[a,b,c,d]
function part(d,e,S,miters){
 if(e.k==='ifcRef')return ifcPart(e,S,height(d,e))
 if(e.k==='cloud'){
  const grp=new T.Group()
  grp.position.set(e.a[0],height(d,e),e.a[1]);grp.userData.id=e.id
  const pts=e.cloudPts||[],pos=[],cols=[]
  for(const p of pts){
   pos.push(p[0],p[1],p[2])
   const t=Math.max(0,Math.min(1,(p[1]+1)/7))
   const col=e.colorMode==='RGB real'&&p.length>=6?[p[3]/255,p[4]/255,p[5]/255]:e.colorMode==='Intensidad gris'?[0.3+t*0.6,0.3+t*0.6,0.3+t*0.6]:[t,0.75-Math.abs(t-0.5),1-t]
   cols.push(...col)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(cols,3))
  grp.add(new T.Points(geo,new T.PointsMaterial({size:Math.max(2,e.ptSize||3),sizeAttenuation:false,vertexColors:true})))
  return grp
 }
 const group=new T.Group(), k=e.k, rect=kinds[k][2]==='rect', h=e.h, w=rect?Math.abs(e.b[1]-e.a[1]):e.w, L=rect?Math.abs(e.b[0]-e.a[0]):len(e), c=d.colors[e.mat]||'#eeeeec', z=w/2,x=L/2
 let seed=e.id, rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 let flat=[],norm=[],col=[],edge=[],tint=[],glass=[],gn=[],gc=[]
 const mat=new T.Matrix4(),v=V(),rot=new T.Quaternion(),Y=V(0,1,0)
 const faded=(color,m)=>new T.Color(color).multiplyScalar(m)
 function solid(g,px,py,pz,dx,dy,dz,color,outline=true,q=null,alpha=false){
  if(dx<=0||dy<=0||dz<=0)return
  mat.compose(V(px,py,pz),q||rot,V(dx,dy,dz))
  let p=g.attributes.position,n=g.attributes.normal,ct=new T.Color(color)
  const dst=alpha?glass:flat,nd=alpha?gn:norm,cd=alpha?gc:col
  for(let i=0;i<(g.index?.count||p.count);i++){
   const j=g.index?g.index.array[i]:i
   v.fromBufferAttribute(p,j).applyMatrix4(mat);dst.push(v.x,v.y,v.z)
   v.fromBufferAttribute(n,j);if(g===ellipse)v.set(v.x/dx,v.y/dy,v.z/dz).normalize();if(q)v.applyQuaternion(q)
   nd.push(v.x,v.y,v.z);cd.push(ct.r,ct.g,ct.b)
  }
  if(outline&&g===boxG){
   let a=boxE.attributes.position
   for(let i=0;i<a.count;i++){v.fromBufferAttribute(a,i).applyMatrix4(mat);edge.push(v.x,v.y,v.z);tint.push(.013,.016,.018)}
  }
 }
 function box(...a){solid(boxG,...a)}
 const trim=(end,ref)=>{
  if(!ref)return 0
  const joint=d.items.find(i=>i.id===ref.id)
  return joint&&Math.hypot(joint.a[0]-end[0],joint.a[1]-end[1])<.001?Math.min(ref.depth,L*.45):0
 }
 function line(a,b,color='#434648'){edge.push(...a,...b);let u=new T.Color(color);tint.push(u.r,u.g,u.b,u.r,u.g,u.b)}
 function rod(a,b,r,color,square=false){
  let A=V(...a),B=V(...b),M=A.clone().lerp(B,.5),Q=new T.Quaternion().setFromUnitVectors(Y,B.sub(A).normalize())
  solid(square?boxG:tube,...M.toArray(),r,Math.hypot(...a.map((v,i)=>v-b[i])),r,color,square,Q)
 }
 function glazing(cx,base,width,H,material,post=.07){
  const n=Math.max(1,Math.min(150,e.panels||Math.round(width/1.26)));post=e.post||post
  for(let i=0;i<n;i++){
   let l=cx-width/2+i*width/n,m=l+width/n/2
   box(m,base+H/2,0,width/n-.02,H-.04,.022,faded(material,.89+rand()*.16),false,null,true)
   if(H>2.65&&!e.rows)box(m,base+H-.48,0,width/n,.048,.095,frame)
  }
  for(let i=0;i<=n;i++)box(cx-width/2+i*width/n,base+H/2,0,post,H,.115,frame)
  for(let j=1;j<Math.min(40,e.rows||1);j++)box(cx,base+j*H/e.rows,0,width,post,.115,frame)
  for(let y of [base+.04,base+H-.04])box(cx,y,0,width,.08,.113,frame)
 }
 function hedge(cx,y,z,r,ry=r){
  for(let i=0;i<36;i++){
   const a=rand()*6.28,rad=rand()**.5,rx=r*(.22+rand()*.24),dy=ry*(.16+rand()*.22)
   solid(ball,cx+Math.cos(a)*r*rad*.88,y+ry*(rand()-.5)*1.05,z+Math.sin(a)*r*rad*.52,rx,dy,rx*.58,faded(c,.59+rand()*.72),false)
  }
 }
 group.position.set(e.b?(e.a[0]+e.b[0])/2:e.a[0],height(d,e),e.b?(e.a[1]+e.b[1])/2:e.a[1])
 group.rotation.y=rect||e.faceShell?0:-angle(e)
 const makeBRepMat=(colHex,matName,opacity=1)=>{
  const ghost=S.style==='Rayos X',effOp=ghost?Math.min(opacity,.14):opacity
  if(S.style==='Línea oculta')return new T.MeshBasicMaterial({color:S.darkCanvas?0x222933:0xffffff,side:T.DoubleSide})
  const realistic=['Realista','Trazado de rayos'].includes(S.style)
  const isMetal=['Acero','Acero blanco','Aluminio','Cobre','Grafito'].includes(matName)
  const tex=realistic&&effOp===1?getPBRTexture(matName,colHex):null
  return realistic
   ?new T.MeshStandardMaterial({color:tex?0xffffff:colHex,map:tex||null,bumpMap:tex||null,bumpScale:tex?.025:0,roughness:isMetal?.32:effOp<1?.14:.65,metalness:isMetal?.6:.06,transparent:effOp<1,opacity:effOp,depthWrite:effOp===1,side:T.DoubleSide})
   :new T.MeshLambertMaterial({color:colHex,transparent:effOp<1,opacity:effOp,depthWrite:effOp===1,side:T.DoubleSide})
 }
 if(e.occt){
  getElementBRepMeta(d,e)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(e.occt.positions,3))
  geo.setIndex(e.occt.indices);geo.computeVertexNormals()
  const rgb=new T.Color(c),colors=new Float32Array(e.occt.positions.length)
  for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i)
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const mesh=new T.Mesh(geo,makeBRepMat(c,e.mat))
  mesh.castShadow=mesh.receiveShadow=true
  const edges=new T.EdgesGeometry(geo,15)
  edges.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(edges.attributes.position.count*3).fill(.07),3))
  group.add(mesh,new T.LineSegments(edges,new T.LineBasicMaterial({vertexColors:true})))
  group.userData.id=e.id
  if(d.phases)group.userData.phase=stateOf(d,e,S.phase)
  return group
 }
 if(e.faceShell){
  const sh=buildFaceShell3D(d,e,c,S)
  if(sh){
   sh.position.copy(group.position);sh.rotation.copy(group.rotation);sh.userData.id=e.id
   if(d.phases)sh.userData.phase=stateOf(d,e,S.phase)
   return sh
  }
 }
 // Phase IV B-Rep Kernel: True Curved Walls (Arc/NURBS) with Real 3D CSG Curved Openings!
 if(k==='wall'&&e.curve&&e.b){
  const cw=buildBRepCurvedWall3D(d,e,c,S,makeBRepMat)
  if(cw){
   cw.userData.id=e.id;if(d.phases)cw.userData.phase=stateOf(d,e,S.phase)
   return cw
  }
 }
 // Phase IV B-Rep Kernel: Free-Profile 3D Sweeps / Swept Blends / Pick-3D-Edge Reveals!
 if((k==='sweep'||k==='revealWall')&&e.sweepPath3D?.length>=2){
  const sw=buildBRepSweptElement3D(d,e,c,S,makeBRepMat)
  if(sw){
   sw.userData.id=e.id;if(d.phases)sw.userData.phase=stateOf(d,e,S.phase)
   return sw
  }
 }
 // Phase IV B-Rep Kernel: Universal Real 3D BVH-CSG Cut / Join / Switch Join / Wall Reveal!
 if(!['door','window','opening','ifcRef','cloud'].includes(k)){
  const bc=buildBRepBooleanElement3D(d,e,c,S,makeBRepMat)
  if(bc){
   bc.userData.id=e.id;if(d.phases)bc.userData.phase=stateOf(d,e,S.phase)
   return bc
  }
 }
 if(k==='compound'){
  const nestedExp=expandNestedFamilies(e,e.lookupTables)
  const allSolids=[...(e.solids||[]),...nestedExp.solids].filter(pt=>solidVisibleAtDetail(pt,S.detail))
  const eEff={...e,solids:allSolids}
  const bComp=buildBRepCompound3D(d,eEff,c,S,makeBRepMat)
  if(bComp){
   group.add(bComp)
  }else for(const part of allSolids){
   const {x,y,z,w,h,d:depth,form}=part,pCol=d.colors[part.mat]||c
   if(form==='Vacío'){
    solid(boxG,x,y+h/2,z,w,h,depth,'#f76707',true,null,true)
    continue
   }
   if(form==='Fundido'){
    const g=new T.CylinderGeometry(.32,.5,1,4)
    g.rotateY(Math.PI/4);g.scale(Math.SQRT2,1,Math.SQRT2)
    solid(g,x,y+h/2,z,w,h,depth,pCol,false)
    const m=new T.LineSegments(new T.EdgesGeometry(g),new T.LineBasicMaterial({color:0x22262a,transparent:true,opacity:.7}))
    m.scale.set(w,h,depth);m.position.set(x,y+h/2,z);group.add(m)
    continue
   }
   if(form==='Revolución'){
    const r=Math.max(.02,w/2)
    const pts=[new T.Vector2(r*.88,0),new T.Vector2(r,h*.12),new T.Vector2(r*.52,h*.38),new T.Vector2(r*.45,h*.62),new T.Vector2(r*.92,h*.88),new T.Vector2(r*.82,h),new T.Vector2(0,h)]
    const lathe=new T.LatheGeometry(pts,28)
    const matL=new T.MeshLambertMaterial({color:pCol})
    const m=new T.Mesh(lathe,matL);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;group.add(m)
    continue
   }
   if(form==='Barrido'){
    const curve=new T.CatmullRomCurve3([V(x-w/2,y,z),V(x-w/2,y+h*.78,z),V(x,y+h,z),V(x+w/2,y+h*.78,z),V(x+w/2,y,z)])
    const tubeGeo=new T.TubeGeometry(curve,24,Math.max(.02,Math.min(w,depth)*.16),12,false)
    const m=new T.Mesh(tubeGeo,new T.MeshLambertMaterial({color:pCol}));m.castShadow=true;m.receiveShadow=true;group.add(m)
    continue
   }
   solid(part.ellipse?ellipse:boxG,x,y+h/2,z,w,h,depth,pCol)
   if(part.ellipse){
    const at=(i,base)=>[x+w/2*Math.cos(i*Math.PI/24),base,z+depth/2*Math.sin(i*Math.PI/24)]
    for(const base of [y,y+h])for(let i=0;i<48;i++)line(at(i,base),at(i+1,base))
   }
  }
  if(S.preview||S.ports||S.ids?.includes(e.id))for(const cn of e.connectors||[]){
   const cCol=cn.domain==='Electricidad'?0xf59f00:cn.domain==='Fontanería'?0x1c7ed6:0x2f9e44
   const m=new T.Mesh(new T.ConeGeometry(.07,.16,10),new T.MeshBasicMaterial({color:cCol}))
   m.position.set(cn.x??0,cn.y??.5,cn.z??0);m.rotation.z=(cn.x<0?1:-1)*Math.PI/2;m.userData.baseColor=cCol;group.add(m)
  }
  if(S.preview){
   // Green Revit Reference Planes in Family Editor preview!
   const rpMat=new T.LineBasicMaterial({color:0x40a040,transparent:true,opacity:.65})
   const u=e.w*.65,v=e.depth*.65,y=e.h*1.12
   for(const p of e.refPlanes||[]){
    const a=p.pos
    const line=p.axis==='x'?[V(a,0,-v),V(a,0,v),V(a,0,0),V(a,y,0)]:p.axis==='z'?[V(-u,0,a),V(u,0,a),V(0,0,a),V(0,y,a)]:[V(-u,a,0),V(u,a,0),V(0,a,-v),V(0,a,v)]
    const material=p.strength==='Weak'?new T.LineDashedMaterial({color:0x709a76,dashSize:.045,gapSize:.025}):rpMat
    const obj=new T.LineSegments(new T.BufferGeometry().setFromPoints(line),material)
    obj.userData.baseColor=p.strength==='Weak'?0x709a76:0x40a040;obj.computeLineDistances();group.add(obj)
   }
  }
 }else if(k==='wall'){
  const advWall=buildAdvancedWall3D(d,e,c,S)
  if(advWall){
   advWall.position.copy(group.position);advWall.rotation.copy(group.rotation);advWall.userData.id=e.id
   if(d.phases)advWall.userData.phase=stateOf(d,e,S.phase)
   return advWall
  }
  let start=-x
  const miter3D=localMiterOffsets(e,[],miters?.get(e.l)?.get(e.id))
  const miterPrism=(xAL,xAR,xBL,xBR,z0,z1,y0,y1,colorHex,capStart,capEnd)=>{
   const ct=new T.Color(colorHex)
   const qFace=(p0,p1,p2,p3)=>{
    const e1=V(p1[0]-p0[0],p1[1]-p0[1],p1[2]-p0[2]),e2=V(p2[0]-p0[0],p2[1]-p0[1],p2[2]-p0[2])
    const nm=e1.cross(e2).normalize()
    for(const pt of [p0,p1,p2,p0,p2,p3]){flat.push(...pt);norm.push(nm.x,nm.y,nm.z);col.push(ct.r,ct.g,ct.b)}
   }
   const bAL=[xAL,y0,z1],bBL=[xBL,y0,z1],tBL=[xBL,y1,z1],tAL=[xAL,y1,z1]
   const bAR=[xAR,y0,z0],bBR=[xBR,y0,z0],tBR=[xBR,y1,z0],tAR=[xAR,y1,z0]
   qFace(bAL,bBL,tBL,tAL) // +Z (left) face
   qFace(bBR,bAR,tAR,tBR) // -Z (right) face
   qFace(tAL,tBL,tBR,tAR) // top face
   qFace(bAR,bBR,bBL,bAL) // bottom face
   qFace(bAR,bAL,tAL,tAR) // start miter face
   qFace(bBL,bBR,tBR,tBL) // end miter face
   line(bAL,bBL);line(tAL,tBL);line(bAR,bBR);line(tAR,tBR)
   if(capStart){line(bAL,tAL);line(bAR,tAR);line(tAL,tAR);line(bAL,bAR)}
   if(capEnd){line(bBL,tBL);line(bBR,tBR);line(tBL,tBR);line(bBL,bBR)}
  }
  const lerpZ=(zVal,xAtNeg,xAtPos)=>xAtNeg+(xAtPos-xAtNeg)*((zVal+w/2)/Math.max(1e-4,w))
  const reg=e.faceRegions?.[0]
  const drawStrip=(a,b,y,ht,colOverride)=>{
   if(b-a<=.002||ht<=.002)return
   const mc=colOverride||c
   const atStart=miter3D&&miter3D.joinedA&&Math.abs(a-(-x))<.005
   const atEnd=miter3D&&miter3D.joinedB&&Math.abs(b-x)<.005
   if(atStart||atEnd){
    const xAL0=atStart?miter3D.leftA[0]:a,xAR0=atStart?miter3D.rightA[0]:a
    const xBL0=atEnd?miter3D.leftB[0]:b,xBR0=atEnd?miter3D.rightB[0]:b
    if(e.layers&&S.detail!=='Bajo'&&!colOverride){
     let pos=-w/2
     for(const layer of e.layers){
      if(!layer.t)continue
      const z0=pos,z1=pos+layer.t
      miterPrism(lerpZ(z1,xAR0,xAL0),lerpZ(z0,xAR0,xAL0),lerpZ(z1,xBR0,xBL0),lerpZ(z0,xBR0,xBL0),z0,z1,y,y+ht,d.colors[layer.mat]||c,!atStart,!atEnd)
      pos+=layer.t
     }
     return
    }
    miterPrism(xAL0,xAR0,xBL0,xBR0,-w/2,w/2,y,y+ht,mc,!atStart,!atEnd)
    return
   }
   if(e.layers&&S.detail!=='Bajo'&&!colOverride){
    let pos=-w/2
    for(const layer of e.layers){
     if(!layer.t)continue
     box((a+b)/2,y+ht/2,pos+layer.t/2,b-a,ht,layer.t,d.colors[layer.mat]||c)
     pos+=layer.t
    }
    return
   }
   box((a+b)/2,y+ht/2,0,b-a,ht,w,mc)
  }
  const panel=(a,b,y,ht)=>{
   if(b-a<=.002||ht<=.002)return
   if(reg){
    const cA=d.colors[reg.matA]||c,cB=d.colors[reg.matB]||c
    if(reg.axis==='h'){
     const sy=reg.ratio*h
     if(y<sy&&y+ht>sy){
      drawStrip(a,b,y,sy-y,cA);drawStrip(a,b,sy,y+ht-sy,cB)
      for(const sd of [-1,1])line([a,sy,sd*(z+.004)],[b,sy,sd*(z+.004)],'#343a40')
      return
     }
     drawStrip(a,b,y,ht,y+ht<=sy?cA:cB);return
    }else{
     const sx=-x+reg.ratio*L
     if(a<sx&&b>sx){
      drawStrip(a,sx,y,ht,cA);drawStrip(sx,b,y,ht,cB)
      for(const sd of [-1,1])line([sx,y,sd*(z+.004)],[sx,y+ht,sd*(z+.004)],'#343a40')
      return
     }
     drawStrip(a,b,y,ht,b<=sx?cA:cB);return
    }
   }
   drawStrip(a,b,y,ht)
    if(S.detail==='Bajo')return
    if(e.mat==='Cedro'||e.mat==='Roble'){
     for(let i=a+.055;i<b-.03;i+=Math.max(.115,L/360)){
      for(let side of [-1,1])box(i,y+ht/2,side*(z+.014),.084,ht,.037,faded(c,.72+rand()*.58),false)
      line([i-.045,y,z+.035],[i-.045,y+ht,z+.035],'#694322')
     }
    }else if(['Piedra','Ladrillo'].includes(e.mat)){
     const dz=e.mat==='Piedra'?.29:.11
     for(let side of [-1,1])for(let t=y+dz,j=1;t<y+ht;t+=Math.max(dz,ht/80),j++){
      const v=side*(z+.003)
      line([a,t,v],[b,t,v],'#7a746c')
      for(let i=a+dz*(j%2+1);i<b;i+=Math.max(dz*2.7,L/70))line([i,t-dz,v],[i,t,v],'#847564')
     }
    }
   }
  const wallOpenings=d.items.filter(o=>o.host===e.id&&inPhase(d,S,o)).map(o=>({t:o.t,w:o.w,off:o.off,h:o.h}))
  // Host Wall on Wall (Revit 2027): auto-cut openings hosted on parent wall!
  if(e.wallHost&&e.autoCutOpenings!==false){
   const pw=get(d,e.wallHost)
   if(pw&&pw.b){
    for(const o of d.items.filter(i=>i.host===pw.id&&inPhase(d,S,i))){
     const pt=along(pw,o.t),tLocal=project(e,pt)
     if(tLocal>-o.w/2&&tLocal<L+o.w/2){
      const yOff=Math.max(0,(height(d,pw)+o.off)-height(d,e))
      wallOpenings.push({t:tLocal,w:o.w,off:yOff,h:o.h})
     }
    }
   }
  }
  // Boolean Cut Geometry (cutGeo): subtract cutting elements overlapping this wall!
  if(e.cutBy?.length){
   const wy0=height(d,e)
   for(const cid of e.cutBy){
    const cu=get(d,cid);if(!cu)continue
    const pts=cu.b?[cu.a,cu.b,[cu.a[0],cu.b[1]],[cu.b[0],cu.a[1]]]:[cu.a]
    const ts=pts.map(p=>project(e,p))
    const t0=Math.max(.02,Math.min(...ts)-(cu.b?0:cu.w/2)),t1=Math.min(L-.02,Math.max(...ts)+(cu.b?0:cu.w/2))
    const cy0=height(d,cu)-wy0,cy1=cy0+cu.h
    if(t1-t0>.04&&cy1>.01&&cy0<h-.01){
     const o0=Math.max(0,cy0),o1=Math.min(h,cy1)
     wallOpenings.push({t:(t0+t1)/2,w:t1-t0,off:o0,h:Math.max(.04,o1-o0)})
    }
   }
  }
  if(wallOpenings.length&&!reg){
   const layers=e.layers?.length&&S.detail!=='Bajo'?e.layers:[{t:w,mat:e.mat}]
   perforatedWall(e,wallOpenings,miter3D,layers,(geo,outline,layer)=>{
    const ct=new T.Color(d.colors[layer.mat]||c),p=geo.attributes.position,n=geo.attributes.normal
    for(let i=0;i<p.count;i++){
     flat.push(p.getX(i),p.getY(i),p.getZ(i))
     norm.push(n.getX(i),n.getY(i),n.getZ(i))
     col.push(ct.r,ct.g,ct.b)
    }
    const a=outline.attributes.position
    for(let i=0;i<a.count;i++){edge.push(a.getX(i),a.getY(i),a.getZ(i));tint.push(.013,.016,.018)}
   })
  }else{
  for(let o of wallOpenings.sort((a,b)=>a.t-b.t)){
   const a=Math.max(start,o.t-x-o.w/2),b=Math.min(x,o.t-x+o.w/2)
   if(b<=a)continue
   panel(start,a,0,h);if(o.off>0)panel(a,b,0,Math.min(h,o.off))
   if(h-o.h-o.off>.001)panel(a,b,o.off+o.h,h-o.h-o.off)
   start=Math.max(start,b)
  }
  panel(start,x,0,h)
  }
 }else if(k==='glass'){
  if(isComplexCurtainWall(e)){
   const cw=buildComplexCurtainWall3D(d,e,c,S)
   if(cw){
    if(!cw.userData.noLocalRotate){cw.position.copy(group.position);cw.rotation.copy(group.rotation)}
    cw.userData.id=e.id
    if(d.phases)cw.userData.phase=stateOf(d,e,S.phase)
    return cw
   }
  }
  glazing(0,0,L,h,c)
 }
 else if(k==='window'){
  glazing(0,0,w,h,c,.063)
  const hw=get(d,e.host)?.w||.2
  box(0,.01,0,w+.16,.055,hw+.12,steel)
  box(0,h+.025,0,w+.12,.05,hw+.06,frame)
  for(let s of [-1,1])box(s*(z+.03),h/2,0,.06,h+.06,hw+.05,frame)
 }else if(k==='door'){
  const hw=get(d,e.host)?.w||.2,openDeg=Number(e.openAngle)||0,openRad=openDeg*Math.PI/180
  const fHand=e.flip?-1:1,fFace=e.flipFace?-1:1
  for(let s of [-1,1])box(z*s,h/2,0,.075,h,hw+.06,frame)
  box(0,h-.03,0,w+.08,.07,hw+.06,frame)
  const hingeX=-fHand*(z-.035),leafCx=hingeX+fHand*(w/2-.035)*Math.cos(openRad),leafCz=fFace*(w/2-.035)*Math.sin(openRad)
  const qLeaf=openRad?new T.Quaternion().setFromAxisAngle(Y,-fHand*fFace*openRad):null
  box(leafCx,h/2,leafCz,w-.07,h-.06,.052,c,true,qLeaf)
  const hdlX=hingeX+fHand*(w-.16)*Math.cos(openRad),hdlZ=fFace*(w-.16)*Math.sin(openRad)
  for(let s of [-1,1])box(hdlX,1.02,hdlZ+s*.055,.11,.028,.045,'#c7cace',false,qLeaf)
  }else if(k==='floor'||k==='ceiling'||k==='mass'||k==='site'||k==='roof'){
  if(k==='mass'&&e.massForm&&e.massForm.profile!=='Prisma rectangular'){
   const cm=buildConceptualMass3D(d,e,c,S)
   if(cm){
    cm.position.copy(group.position);cm.rotation.copy(group.rotation);cm.userData.id=e.id
    if(d.phases)cm.userData.phase=stateOf(d,e,S.phase)
    return cm
   }
  }
  if((k==='site'||k==='floor')&&e.topoPoints?.length>=3){
   const topo=buildTopoTerrain3D(d,e,c,S)
   if(topo){
    topo.position.copy(group.position);topo.rotation.copy(group.rotation);topo.userData.id=e.id
    if(d.phases)topo.userData.phase=stateOf(d,e,S.phase)
    return topo
   }
  }
  const pitched=k==='roof'?buildPitchedRoof3D(d,e,c,S):null
  if(pitched){
   pitched.position.copy(group.position);pitched.rotation.copy(group.rotation);pitched.userData.id=e.id
   if(d.phases)pitched.userData.phase=stateOf(d,e,S.phase)
   return pitched
  }
  if(e.poly?.length>=3){
   const pg=buildPolygonSlab3D(d,e,c,S)
   pg.position.copy(group.position);pg.rotation.copy(group.rotation);pg.userData.id=e.id
   if(d.phases)pg.userData.phase=stateOf(d,e,S.phase)
   return pg
  }
  let pieces=['floor','roof','ceiling'].includes(k)?slabPieces(d,e):[[-x,-z,x,z]]
  if(e.cutBy?.length&&['floor','roof','ceiling','mass'].includes(k)){
   const cx0=(e.a[0]+e.b[0])/2,cz0=(e.a[1]+e.b[1])/2
   for(const cid of e.cutBy){
    const cu=get(d,cid);if(!cu)continue
    const pad=cu.b?0:cu.w/2
    const ha=Math.min(cu.a[0],cu.b?cu.b[0]:cu.a[0])-pad-cx0,hu=Math.max(cu.a[0],cu.b?cu.b[0]:cu.a[0])+pad-cx0
    const hb=Math.min(cu.a[1],cu.b?cu.b[1]:cu.a[1])-pad-cz0,hv=Math.max(cu.a[1],cu.b?cu.b[1]:cu.a[1])+pad-cz0
    const next=[]
    for(const [a,b,u,v] of pieces){
     const ia=Math.max(a,ha),iu=Math.min(u,hu),ib=Math.max(b,hb),iv=Math.min(v,hv)
     if(iu<=ia+.01||iv<=ib+.01){next.push([a,b,u,v]);continue}
     if(ia>a)next.push([a,b,ia,v])
     if(iu<u)next.push([iu,b,u,v])
     if(ib>b)next.push([ia,b,iu,ib])
     if(iv<v)next.push([ia,iv,iu,v])
    }
    pieces=next
   }
  }
  for(let [a,b,u,v] of pieces){
 if(e.layers&&S.detail!=='Bajo'){
 let pos=h
 for(const layer of e.layers){
 if(!layer.t)continue
 box((a+u)/2,pos-layer.t/2,(b+v)/2,u-a,layer.t,v-b,d.colors[layer.mat]||c,pieces.length===1)
 pos-=layer.t
 }
 }else box((a+u)/2,h/2,(b+v)/2,u-a,h,v-b,c,pieces.length===1)
 }
  if(pieces.length!==1){
   const ys=k==='roof'&&h>.16?[0]:[0,h]
   for(let y of ys)for(let s of [-1,1]){
    line([-x,y,s*z],[x,y,s*z]);line([s*x,y,-z],[s*x,y,z])
   }
  }
  if(k==='roof'&&h>.16){
   for(let [a,b,u,v] of pieces){
    a=Math.max(a,-x+.12);u=Math.min(u,x-.12);b=Math.max(b,-z+.12);v=Math.min(v,z-.12)
    box((a+u)/2,h+.016,(b+v)/2,u-a,.032,v-b,'#aaa9a4',false)
   }
   const miterFrame=(ox,oz,ix,iz,y0,y1,hex,drawBottomOuter=true)=>{
    const ct=new T.Color(hex)
    const qf=(p0,p1,p2,p3)=>{
     const e1=V(p1[0]-p0[0],p1[1]-p0[1],p1[2]-p0[2]),e2=V(p2[0]-p0[0],p2[1]-p0[1],p2[2]-p0[2])
     const nm=e1.cross(e2).normalize()
     for(const pt of [p0,p1,p2,p0,p2,p3]){flat.push(...pt);norm.push(nm.x,nm.y,nm.z);col.push(ct.r,ct.g,ct.b)}
    }
    const O=[[-ox,-oz],[ox,-oz],[ox,oz],[-ox,oz]]
    const I=[[-ix,-iz],[ix,-iz],[ix,iz],[-ix,iz]]
    for(let i=0;i<4;i++){
     const j=(i+1)%4
     const ob0=[O[i][0],y0,O[i][1]],ob1=[O[j][0],y0,O[j][1]],ot0=[O[i][0],y1,O[i][1]],ot1=[O[j][0],y1,O[j][1]]
     const ib0=[I[i][0],y0,I[i][1]],ib1=[I[j][0],y0,I[j][1]],it0=[I[i][0],y1,I[i][1]],it1=[I[j][0],y1,I[j][1]]
     qf(ob0,ot0,ot1,ob1) // outer wall
     qf(ib1,it1,it0,ib0) // inner wall
     qf(ot0,it0,it1,ot1) // top mitered face
     qf(ib0,ob0,ob1,ib1) // bottom mitered face
     if(drawBottomOuter)line(ob0,ob1)
     line(ot0,ot1);line(ob0,ot0)
     line(ib0,ib1);line(it0,it1);line(ib0,it0)
    }
   }
   // Continuous 45-degree mitered parapet wall (seamless flush join with fascia below) + overhanging metal coping!
   const parW=.134,copW=.158,copOver=.012
   miterFrame(x,z,Math.max(.05,x-parW),Math.max(.05,z-parW),h,h+.19,c,false)
   miterFrame(x+copOver,z+copOver,Math.max(.05,x+copOver-copW),Math.max(.05,z+copOver-copW),h+.19,h+.212,steel,true)
   for(let i=-x+.92;i<x-.14;i+=Math.max(.93,L/64))for(let [a,b,u,v] of pieces)if(i>=a&&i<u)line([i,h+.035,Math.max(-z+.14,b)],[i,h+.035,Math.min(z-.14,v)],'#969793')
  }
  if(k==='floor'&&e.mat==='Arena'){
   for(let i=-x+.86;i<x;i+=Math.max(.86,L/120))for(let [a,b,u,v] of pieces)if(i>=a&&i<u)line([i,h+.002,b],[i,h+.002,v],'#aaa295')
   for(let i=-z+.86;i<z;i+=Math.max(.86,w/120))for(let [a,b,u,v] of pieces)if(i>=b&&i<v)line([a,h+.002,i],[u,h+.002,i],'#aaa295')
  }
  if(k==='site')box(0,h*.36,0,L+.006,h*.72,w+.006,'#aa9d89')
 }else if(k==='pool'){
  if(e.poly?.length>=3){
   const pg=buildPolygonSlab3D(d,e,c,S)
   pg.position.copy(group.position);pg.rotation.copy(group.rotation);pg.userData.id=e.id
   if(d.phases)pg.userData.phase=stateOf(d,e,S.phase)
   return pg
  }
  box(0,h/2,0,L,h,w,c)
  for(let s of [-1,1]){
   box(0,h,s*(z-.075),L,.09,.15,'#faf6e9')
   box(s*(x-.075),h,0,.15,.09,w-.3,'#faf6e9')
  }
  for(let i=0;i<140;i++){let px=(rand()-.5)*(L-.75),pz=(rand()-.5)*(w-.32);line([px,h+.002,pz],[px+rand()*.23,h+.002,pz+.03],'#92dfdf')}
 }else if(k==='rail'){
  const railT=.05,postH=Math.max(.1,h-railT),glassH=Math.max(.1,h-railT-.08)
  box(0,h-railT/2,0,L,railT,.058,c)
  let n=Math.min(120,Math.ceil(L/1.24))
  for(let i=0;i<=n;i++){
   box(-x+L*i/n,postH/2,0,w,postH,w,c)
   if(i<n)box(-x+L*(i+.5)/n,.04+glassH/2,0,Math.max(.02,L/n-w-.02),glassH,.018,'#add5db',true,null,true)
  }
 }else if(k==='stairs'||k==='ramp'){
  if(k==='stairs'&&buildComplexStair3D(e,{box,rod,c,h,w,L,x,z,frame})){
   // Complex parametric stair (Recta / En L / En U / Caracol + Zancas + Balaustres) built cleanly above
  }else{
   if(k==='stairs'){
    let n=Math.min(120,Math.ceil(h/.18))
    for(let i=1;i<=n;i++)box(-x+(i-.5)*L/n,h*(i-.5)/n-.08,0,L/n,h/n+.16,w,c)
   }else solid(boxG,0,h/2-.08,0,Math.hypot(L,h),.16,w,c,true,new T.Quaternion().setFromAxisAngle(V(0,0,1),Math.atan2(h,L)))
   for(let s of [-1,1]){
    rod([-x,.94,s*z],[x,h+.94,s*z],.029,frame)
    let n=Math.min(120,Math.ceil(L/.8))
    for(let i=0;i<=n;i++)box(-x+i*L/n,h*i/n+.48,s*z,.034,.96,.034,frame,false)
   }
  }
 }else if(k==='tree'){
  const brown='#75644d'
  if(e.treeStyle==='Ciprés / Conífera'){
   rod([0,0,0],[0,h*.28,0],z*.18,brown)
   const tiers=10
   for(let i=0;i<tiers;i++){
    const f=i/tiers,r=z*(.92*(1-f*.86)),y=h*(.16+f*.80)
    const segs=7
    for(let s=0;s<segs;s++){
     const a=s/segs*6.28+i*.4,off=r*.38
     solid(ball,Math.cos(a)*off,y,Math.sin(a)*off,r*.65,h*.11,r*.65,faded('#2f5228',.75+rand()*.35+f*.18),false)
    }
   }
   solid(ball,0,h*.97,0,z*.16,h*.08,z*.16,'#34592c',false)
  }else if(e.treeStyle==='Arbusto'){
   for(let i=0;i<22;i++){
    const a=rand()*6.28,rad=rand()**.5*z*.85,r=z*(.22+rand()*.2)
    solid(ball,Math.cos(a)*rad,h*(.28+rand()*.48),Math.sin(a)*rad,r,r*.8,r,faded('#587639',.65+rand()*.5),false)
   }
  }else{
   rod([0,0,0],[.02,h*.73,0],h*.017,brown)
   for(let i=0;i<25;i++){
    const a=rand()*6.28,j=i/25,rad=(.26+rand()*.54)*(1-.67*j**3)*z,dx=Math.cos(a)*rad,dz=Math.sin(a)*rad,y=h*(.45+.46*j)
    rod([0,h*(.21+j*.45),0],[dx,y,dz],h*.007,brown)
    for(let m=0;m<38;m++){
     const u=rand()*6.28,f=rand()**.45*z*.42,r=z*(.06+rand()*.115),v=(rand()-.5)*.51*z
     solid(ball,dx+Math.cos(u)*f,y+v,dz+Math.sin(u)*f,r,r*(.66+rand()*.5),r*.95,faded(c,.59+rand()*.55+j*.34+v*.5),false)
    }
   }
  }
 }else if(k==='plant'){
  box(0,h*.32,0,L,h*.64,w,'#dad8cd')
  let n=Math.min(140,Math.ceil(L/w*1.65))
  for(let i=0;i<n;i++)hedge(-x+(i+.5)*L/n,h*.78,0,w*.42,h*.42)
 }else if(k==='sofa'||k==='table'){
  const lx=Math.max(.08,z-.12)
  if(k==='sofa'){
   const legH=Math.max(.05,Math.min(.14,h*.16)),seatH=Math.max(.12,(h-legH)*.45)
   const backH=Math.max(.2,h-legH),armH=Math.max(.18,(h-legH)*.74),armW=Math.min(.18,w*.18),innerW=Math.max(.2,w-armW*2)
   for(let s of [-1,1])for(let t of [-1,1])box(s*lx,legH/2,t*.33,.06,legH,.06,frame)
   box(0,legH+seatH/2,.08,innerW,seatH,.70,c)
   box(0,legH+backH/2,-.34,innerW,backH,.18,c)
   for(let s of [-1,1])box(s*(z-armW/2),legH+armH/2,0,armW,armH,.86,c)
  }else{
   const topT=Math.min(.08,h*.22),legH=Math.max(.04,h-topT)
   for(let s of [-1,1])for(let t of [-1,1])box(s*lx,legH/2,t*.33,.06,legH,.06,frame)
   box(0,h-topT/2,0,w,topT,.9,c)
  }
 }else if(k==='truss'){
  let n=Math.min(120,e.bays||Math.ceil(L/1.35)),step=L/n
  for(let y of [0,h])box(0,y,0,L,w,w,c)
  for(let i=0;i<=n;i++){
   let px=-x+i*step
   box(px,h/2,0,w*.72,h,w*.72,c)
   if(i<n)rod([px,(i%2)*h,0],[px+step,((i+1)%2)*h,0],w*.65,c,true)
  }
 }else if(k==='fitduct'&&e.transition){
  const geo=new T.BoxGeometry(1,1,1),p=geo.attributes.position
  for(let i=0;i<p.count;i++){
   const [width,depth]=e.transition[Number(p.getX(i)>0)]
   p.setXYZ(i,p.getX(i)*w*1.35,p.getY(i)*depth,p.getZ(i)*width)
  }
  geo.computeVertexNormals()
  solid(geo,0,h/2,0,1,1,1,c,false);geo.dispose()
  e.transition.forEach(([width,depth],i)=>box((i?1:-1)*w*.675,h/2,0,.032,depth+.036,width+.036,steel))
 }else if(['fitting','conduitFitting'].includes(k)&&e.reduction){
  const [a,b]=e.reduction
  const g=new T.CylinderGeometry(b*.54,a*.54,w*1.35,32)
  solid(g,0,h/2,0,1,1,1,c,false,new T.Quaternion().setFromAxisAngle(V(0,0,1),-Math.PI/2))
  g.dispose()
  for(const [s,r] of [[-1,a],[1,b]])rod([s*w*.61,h/2,0],[s*w*.71,h/2,0],r*.59,steel)
 }else if(['trayFitting','fitduct','conduitFitting','fitting'].includes(k)&&buildSweptFitting3D(e,{box,rod,c,h,w,steel})){
 // Smooth 3D swept elbows & collared tees built via fem-mep.js
 }else if(isEquipment(k))equipmentGeometry(e,{box,rod,line,c,h,w,frame,steel})
 else if(k==='pipePlace'||k==='placeholder'){
 for(let u=-x;u<x;u+=Math.max(.35,L/140))rod([u,h/2,0],[Math.min(x,u+Math.max(.23,L/210)),h/2,0],.022,c)
 }else if(['pipe','cable','conduit','flex','flexPipe'].includes(k)){
 const dySlope=(k==='pipe'||k==='flexPipe')&&e.slopePct?-(L*(Number(e.slopePct)||0)/100):0
 const trimA=trim(e.a,e.restrictA),trimB=trim(e.b,e.restrictB)
 rod([-x+trimA,h/2+dySlope*trimA/L,0],[x-trimB,h/2+dySlope*(1-trimB/L),0],w/2,c)
 if(!trimA)solid(ball,-x,h/2,0,w*.565,w*.565,w*.565,c,false)
 if(!trimB)solid(ball,x,h/2+dySlope,0,w*.565,w*.565,w*.565,c,false)
 if(k==='flex'||k==='flexPipe')for(let t=-x;t<x;t+=Math.max(.09,L/80))rod([t,h/2+dySlope*((t+x)/Math.max(.01,L)),0],[t+.014,h/2+dySlope*((t+x)/Math.max(.01,L)),0],w*.54,steel)
 }else if(k==='tray'){
 box(0,.006,0,L,.012,w,c)
 for(let s of [-1,1])box(0,h/2,s*(z-.005),L,h,.01,c)
 }else if(['duct','fabrication'].includes(k)){
 const trimA=trim(e.a,e.restrictA),trimB=trim(e.b,e.restrictB)
 box((trimA-trimB)/2,h/2,0,L-trimA-trimB,h,w,c)
 for(let t=-x+.02+trimA;t<x-trimB;t+=Math.max(1.25,L/60))box(t,h/2,0,.038,h+.032,w+.032,steel)
 }else if(['joint','bolts','anchor','holes','shear','weld','steelCut'].includes(k)){
 steelGeometry3D(e,{box,rod,line,c,h,w,L,x,z,frame,steel})
 }else if(['rebarPath','rebarMorph','mesh','meshSheet','preMount'].includes(k)){
 precastGeometry3D(e,{box,rod,line,h,w,L,x,z})
 }else if(['member','anaPanel','anaLink','boundary','loads','pathTravel','riser','sanitary'].includes(k)){
 analyticalGeometry3D(e,{box,rod,line,h,w,L,x,z})
 }else if(['parking','subdivide','propertyLine','decal','scope','brace','dormer','roofExtrude'].includes(k)){
 siteGeometry3D(e,{box,rod,line,h,w,L,x,z})
 }else if(k==='gutter'){
 box(0,h*.2,0,L,h*.25,w,c);box(0,h*.6,-z+w*.1,L,h*.8,w*.18,c);box(0,h*.6,z-w*.1,L,h*.8,w*.18,c)
 }else if(k==='sweep'){
 box(0,h*.2,0,L,h*.4,w,c);box(0,h*.55,w*.1,L,h*.3,w*.8,c);box(0,h*.85,w*.2,L,h*.3,w*.55,c)
 }else if(k==='revealWall'){
 box(0,h/2,0,L,h,w,'#3a3f45');for(const sy of [0,h])line([-x,sy,z+.005],[x,sy,z+.005],'#111')
 }else if(k==='basewall'){
 box(0,h*.32,0,L,h*.64,w,c);box(0,h*.82,0,L,h*.36,w*.55,c)
 }else if(k==='slabEdge'){
 box(0,h*.75,0,L,h*.5,w,c);box(0,h*.25,-w*.12,L,h*.5,w*.74,c)
 }else if(k==='soffit'){
 box(0,h/2,0,L,h,w,c)
 for(let i=-x+.25;i<x;i+=Math.max(.25,L/60))line([i,0,-z],[i,0,z],'#868e96')
 }else if(k==='fascia'){
 box(0,h/2,0,L,h,w,c);box(0,h-.015,w*.3,L,.03,w*1.6,steel)
 }else if(k==='part'){
 box(0,h/2,0,L-.012,h-.012,w*.94,c)
 }else if(k==='beam'||k==='column'){
 const defCut=(d.structuralSettings?.cutback||0)/1000
 const sCut=k==='beam'?(e.startCut??defCut):0
 const eCut=k==='beam'?(e.endCut??defCut):0
 const lEff=k==='beam'&&L>sCut+eCut+.08?L-sCut-eCut:L
 const xOff=k==='beam'&&lEff<L?(sCut-eCut)/2:0
 const shiftedBox=(px,py,pz,dx,dy,dz,col,out,q,al)=>box(px+xOff,py,pz,dx,dy,dz,col,out,q,al)
 const shiftedRod=(a,b,r,col,sq)=>rod([a[0]+xOff,a[1],a[2]],[b[0]+xOff,b[1],b[2]],r,col,sq)
 if(!buildSteelMember3D(e,{box:shiftedBox,rod:shiftedRod,c,h,w,L:lEff}))shiftedBox(0,h/2,0,lEff,h,w,c)
 }else if(k!=='opening'&&k!=='byface')box(0,h/2,0,L,h,w,c)
 function buffer(a,n,c){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(a,3));if(n)geo.setAttribute('normal',new T.Float32BufferAttribute(n,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(c,3));return geo
 }
 function finish(a,n,c,opacity=1,rebar=false){
  if(!a.length)return
  const ghost=S.style==='Rayos X'&&!domain(k)&&!rebar&&!['riser','member','anaPanel','anaLink','boundary','loads','rebarPath','rebarMorph','mesh','meshSheet'].includes(k)
  if(ghost)opacity=k==='tree'?.025:.095
  const matMeta=d.materialMeta?.[e.mat]
  if(opacity===1&&matMeta?.transparency>0&&S.style!=='Línea oculta')opacity=Math.max(.15,1-matMeta.transparency/100)
  if(d.worksharing?.enabled&&d.worksharing.grayInactive&&e.workset&&e.workset!==d.worksharing.active)opacity=Math.min(opacity,.38)
  if(d.designOptions?.active&&d.designOptions.active!=='Modelo principal'&&(e.designOption||'Modelo principal')!==d.designOptions.active)opacity=Math.min(opacity,.38)
  const realistic=['Realista','Trazado de rayos'].includes(S.style)
  const geo=buffer(a,n,c)
  let opt={vertexColors:true,transparent:opacity<1,opacity,depthWrite:opacity===1,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1}
  let m
  if(S.style==='Línea oculta')m=new T.MeshBasicMaterial({...opt,vertexColors:false,color:S.darkCanvas?0x222933:0xffffff})
  else if(realistic){
   const isMetal=matMeta?.shader==='Metal'||['Acero','Acero blanco','Aluminio','Cobre','Grafito'].includes(e.mat)
   const isWater=k==='pool'||e.mat==='Agua'
   const isGlassMat=opacity<1&&(k==='glass'||e.mat?.includes('Vidrio'))
   const tex=!rebar&&opacity===1&&!isWater?getPBRTexture(e.mat,d.colors[e.mat]||'#cccccc'):null
   if(tex)addTriplanarUVs(geo)
   m=(isWater||isGlassMat)
    ?new T.MeshPhysicalMaterial({...opt,vertexColors:true,roughness:isWater?.08:.10,metalness:isWater?.22:.08,clearcoat:1.0,clearcoatRoughness:.06,reflectivity:.95,envMapIntensity:isWater?1.85:1.45})
    :new T.MeshStandardMaterial({...opt,vertexColors:!tex,map:tex||null,bumpMap:tex||null,bumpScale:tex?.025:0,roughness:(matMeta?.roughness??(isMetal?30:68))/100,metalness:isMetal?.68:.05,envMapIntensity:isMetal?1.4:.85})
  }else m=new T.MeshLambertMaterial(opt)
  const mesh=new T.Mesh(geo,m);mesh.visible=S.style!=='Estructura alámbrica'||k==='tree'
  mesh.userData.bars=rebar;mesh.castShadow=opacity===1;mesh.receiveShadow=true;group.add(mesh)
 }
 finish(flat,norm,col);finish(glass,gn,gc,k==='rail'?.34:.69)
 if(e.bars){
 const {bars,rad}=reinforcement(d,e)
 flat=[];norm=[];col=[]
 for(const bar of bars){
 const paint=bar.axis?'#a44729':'#145284'
 rod(bar.a,bar.b,rad,paint)
 if(S.style==='Estructura alámbrica')line(bar.a,bar.b,paint)
 }
 finish(flat,norm,col,1,true)
 }
 if(edge.length&&S.style!=='Sombreado'){
  const opacity=S.style==='Rayos X'&&!domain(k)&&k!=='riser'?.145:S.thin?.48:.76
  group.add(new T.LineSegments(buffer(edge,null,tint),new T.LineBasicMaterial({vertexColors:!S.darkCanvas,transparent:true,opacity,depthWrite:false})))
 }
 group.userData.id=e.id
 if(d.phases)group.userData.phase=stateOf(d,e,S.phase)
 return group
}

// Offscreen drawing geometry uses the same family, openings, material and OCCT paths as 3D.
export function documentationWorld(d,state={}){
 const group=new T.Group()
 const s={detail:'Alto',phase:'Nueva construcción',...state,ids:[],ports:false,preview:false,style:'Línea oculta'}
 for(const e of d.items){
  if(annotation(e.k)||e.k==='shaft'||s.hidden?.includes(e.id)||s.isolate?.length&&!s.isolate.includes(e.id)||s.cats?.includes(e.k))continue
  if(s.visible&&!s.visible(e))continue
  const obj=part(d,e,s)
  obj.userData.id=e.id
  group.add(obj)
 }
 return group
}

export function viewport(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true,alpha:false})
 renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.setPixelRatio(Math.min(2,Math.max(1.35,devicePixelRatio)))
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,1000),perspCamera=new T.PerspectiveCamera(42,1,.1,1000),world=new T.Group(),sun=new T.DirectionalLight(0xfffaf1,2.14),sky=new T.HemisphereLight(0xf6faff,0xded7cd,1.93)
 let activeCam=camera
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
 sun.shadow.bias=-.00015;sun.shadow.normalBias=.023
 scene.add(world,sky,sun,sun.target)
 let width,height,scale=1,center=V(),S,doc
 const ray=new T.Raycaster()
 let snapItems=[],pickMeshes=[],snapMiters=new Map()
 function resize(){
  width=canvas.clientWidth;height=canvas.clientHeight
  if(width&&height)renderer.setSize(width,height,false)
 }
 function rebuild(d,s,opts={}){
  const t0=performance.now()
  S=s;doc=d
  clearBRepRegistry()
  world.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});world.clear()
  const source=s.view==='mep'&&d.survey?.network?d.items.map(diagramElement):d.items
  const visItems=source.filter(e=>!annotation(e.k)&&e.k!=='shaft'&&s.visible(e))
  snapItems=visItems
  const groups=new Map()
  for(const w of visItems)if(w.k==='wall'&&w.b&&!w.curve&&!w.faceShell){
   if(!groups.has(w.l))groups.set(w.l,[])
   groups.get(w.l).push(w)
  }
  snapMiters=new Map([...groups].map(([l,w])=>[l,computeLevelWallMiters(w)]))
  const useInst=!s.femHeatmap&&!opts.noInstancing&&(s.instancing===true||(s.instancing!==false&&visItems.length>=250))
  const hostedWallIds=useInst?new Set(d.items.filter(e=>e.host).map(e=>e.host)):new Set()
  const instCandidates=[],regularItems=[]
  for(const e of visItems){
   if(useInst&&isInstancingCandidate(d,e,s,hostedWallIds))instCandidates.push(e)
   else regularItems.push(e)
  }
  for(const e of regularItems){
   const object=part(d,e,s,snapMiters);object.userData.override=s.visual?.(e);world.add(object)
  }
  const batches=instCandidates.length?buildInstancedBatches(d,instCandidates,s):[]
  for(const b of batches)world.add(b)
  perfTelemetry.elementCount=d.items.length
  perfTelemetry.instancedElements=instCandidates.length
  perfTelemetry.rawGroups=regularItems.length
  perfTelemetry.instancedDrawCalls=batches.length
  perfTelemetry.buildMs=+(performance.now()-t0).toFixed(1)
  perfTelemetry.active=batches.length>0
  if(s.zones){
 for(let e of d.items.filter(e=>e.k==='room')){
 const grp=part(d,{...e,k:'mass',mat:['Azul','Rojo','Roble','Vegetación'][e.id%4]},{...s,style:'Colores coherentes'})
 for(let o of grp.children)if(o.isMesh){o.material.transparent=true;o.material.depthWrite=false;o.material.opacity=.62}
 world.add(grp)
 }}
 renderer.shadowMap.enabled=S.shadows&&!['Línea oculta','Estructura alámbrica','Rayos X'].includes(S.style)
 applyPhysicalPBRStudio(renderer,scene,S)
  sky.intensity=S.ambientShadows===false?1.45:['Realista','Trazado de rayos'].includes(S.style)?2.25:1.93
  if(S.bgMode==='Cielo'||S.bgMode==='Degradado'){
   const bg=document.createElement('canvas');bg.width=S.bgMode==='Cielo'?512:2;bg.height=256
   const g=bg.getContext('2d'),grad=g.createLinearGradient(0,0,0,256)
   if(S.bgMode==='Cielo'){
    grad.addColorStop(0,'#2764a6');grad.addColorStop(.26,'#4d8cc9');grad.addColorStop(.54,'#b9dcf2');grad.addColorStop(.58,'#d4e6ee');grad.addColorStop(.60,'#c6cfc2');grad.addColorStop(1,'#9aa392')
    g.fillStyle=grad;g.fillRect(0,0,512,256)
    // Soft procedural sunlit Mediterranean cumulus clouds
    const puffs=[[75,46,68,20,.26],[115,38,52,18,.32],[380,36,88,26,.42],[438,52,66,22,.36],[332,58,56,16,.28],[230,72,72,18,.22],[465,86,62,15,.26],[45,94,54,14,.22],[165,108,48,11,.18],[355,112,60,12,.22]]
    for(const [cx,cy,rx,ry,al] of puffs){
     const cg=g.createRadialGradient(cx,cy-ry*.25,rx*.08,cx,cy,rx)
     cg.addColorStop(0,`rgba(255,255,255,${al*1.55})`);cg.addColorStop(.55,`rgba(242,248,255,${al})`);cg.addColorStop(1,'rgba(220,235,248,0)')
     g.save();g.scale(1,ry/rx);g.fillStyle=cg;g.beginPath();g.arc(cx,cy*(rx/ry),rx,0,Math.PI*2);g.fill();g.restore()
    }
   }else{
    grad.addColorStop(0,'#9abde0');grad.addColorStop(.55,'#eef4fa');grad.addColorStop(1,'#d4d9de')
    g.fillStyle=grad;g.fillRect(0,0,2,256)
   }
   scene.background=new T.CanvasTexture(bg)
  }else scene.background=new T.Color(S.darkCanvas?'#222933':'#ffffff')
  const {a,b}=bounds(d)
  const mid=V(...a).lerp(V(...b),.5)
  const extent=Math.max(b[0]-a[0],b[2]-a[2],b[1]-a[1],5)
  sun.target.position.copy(mid)
  const az=(d.location?.azimuth??142)*Math.PI/180,alt=(d.location?.altitude??52)*Math.PI/180
  sun.position.copy(mid).add(V(Math.sin(az)*Math.cos(alt),Math.sin(alt),Math.cos(az)*Math.cos(alt)).multiplyScalar(extent*1.4))
  Object.assign(sun.shadow.camera,{left:-extent,right:extent,bottom:-extent,top:extent,far:extent*4})
  sun.shadow.camera.updateProjectionMatrix()
  const vBase=d.views?.[s.view]?.base||s.view
  if(vBase==='section'){
   const sec=sectionCameraAndPlanes(d,s)
   renderer.clippingPlanes=sec.planes
  }else if(s.section){
   s.sectionBox??=initSectionBox(d,s.cutY)
   const {planes,helper}=sectionBoxPlanesAndHelper(s.sectionBox)
   renderer.clippingPlanes=planes
   if(helper)world.add(helper)
  }else renderer.clippingPlanes=[]
  if(s.showIssuePins!==false&&d.issues?.length){
   for(const is of d.issues){
    const pin=new T.Mesh(new T.SphereGeometry(.26,12,12),new T.MeshBasicMaterial({color:is.status==='Cerrada'?0x2f9e44:is.status==='En curso'?0x1c7ed6:0xf08c00}))
    pin.position.set(is.p?.[0]||0,(d.levels[is.l||0]?.y||0)+2.6,is.p?.[1]||0)
    world.add(pin)
   }
  }
  // Never raycast display edges, annotations or section helpers.
  pickMeshes=[]
  world.traverseVisible(o=>{if(o.isMesh)pickMeshes.push(o)})
 }
 function render(){
  if(!width||!height||!S)return
  const {yaw,tilt,zoom,pan}=S.cam,A=Math.cos(yaw),B=Math.sin(yaw),C=Math.cos(tilt),D=Math.sin(tilt)
  const {a,b}=bounds(doc)
  let dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
  center=V(...a).lerp(V(...b),.5)
  if(!S.cam.base){
   // Fit actual model extents in camera space rather than its enclosing cuboid
   const dir=V(B*C,D,A*C),right=V(A,0,-B),up=dir.clone().cross(right)
   let f=Infinity,g=-Infinity,j=Infinity,k=-Infinity
   world.updateMatrixWorld()
   world.traverse(o=>{
    if(!o.geometry)return
    let p=V()
    if(o.isInstancedMesh){
     const m4=new T.Matrix4()
     for(let i=0;i<o.count;i++){
      o.getMatrixAt(i,m4);p.setFromMatrixPosition(m4).applyMatrix4(o.matrixWorld)
      let X=p.dot(right),Y=p.dot(up)
      f=Math.min(f,X);g=Math.max(g,X);j=Math.min(j,Y);k=Math.max(k,Y)
     }
     return
    }
    let pos=o.geometry.attributes.position
    for(let i=0;i<pos.count;i++){
     p.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld)
     let X=p.dot(right),Y=p.dot(up)
     f=Math.min(f,X);g=Math.max(g,X);j=Math.min(j,Y);k=Math.max(k,Y)
    }
   })
   if(isFinite(f)){
    center.addScaledVector(right,(f+g)/2-center.dot(right));center.addScaledVector(up,(j+k)/2-center.dot(up))
   }
   S.cam.base={center:center.toArray(),w:isFinite(f)?Math.max(g-f,S.preview?.1:4):dx,h:isFinite(f)?Math.max(k-j,S.preview?.1:4):dy+dz*.4}
  }
  const base=S.cam.base;center=V(...base.center)
  scale=Math.min(width*.895/base.w,height*.87/base.h)*zoom
  camera.position.copy(center).add(V(B*C,D,A*C).multiplyScalar(260));camera.lookAt(center)
  camera.left=(-width/2-pan[0])/scale;camera.right=(width/2-pan[0])/scale
  camera.top=(height/2+pan[1])/scale;camera.bottom=(-height/2+pan[1])/scale;camera.updateProjectionMatrix();camera.updateMatrixWorld()
  if(S.perspective&&!S.preview){
   const distCam=Math.max(6,Math.max(base.w,base.h)*1.35/Math.max(.15,zoom))
   const pDir=V(B*C,D,A*C),pRight=V(A,0,-B),pUp=pDir.clone().cross(pRight)
   const pTarget=center.clone().addScaledVector(pRight,-pan[0]/scale).addScaledVector(pUp,-pan[1]/scale)
   perspCamera.aspect=width/height
   perspCamera.position.copy(pTarget).addScaledVector(pDir,distCam)
   perspCamera.lookAt(pTarget);perspCamera.updateProjectionMatrix();perspCamera.updateMatrixWorld()
   activeCam=perspCamera
  }else activeCam=camera
  for(let group of world.children){
   if(!group.userData.id)continue
   let sel=S.ids.includes(group.userData.id),hover=S.hover===group.userData.id
   const kids=[];group.traverse(o=>{if((o.isMesh||o.isLine)&&!o.isPoints)kids.push(o)})
   for(let o of kids){
    const removed=['removed','temporary'].includes(group.userData.phase)
    const highlighted=(o.isLine&&(sel||hover))||(!o.isLine&&sel)
    const hasVC=!!o.geometry?.attributes?.color
    const baseCol=o.userData?.baseColor??(o.isLine&&S.darkCanvas?0xdddddd:S.style==='Línea oculta'&&S.darkCanvas?0x222933:0xffffff)
    o.material.color.set(highlighted?o.isLine?sel?0x0038e2:0x1682ff:0x67a2f9:removed?(o.isLine?0xa00000:0xff9a81):baseCol)
    if(S.femHeatmap){
     const femRec=S.femHeatmap.get(group.userData.id)
     o.material.vertexColors=false
     if(femRec){
      o.material.color.set(sel?0x2669e4:femRec.color)
      o.material.opacity=1;o.material.transparent=false;o.material.depthWrite=true
     }else{
      o.material.color.set(o.isLine?0x9aa2aa:0xd8dde2)
      o.material.opacity=o.isLine?.18:.12;o.material.transparent=true;o.material.depthWrite=false
     }
     continue
    }
    if(S.changeColors){
     const paint=S.changeColors.get(group.userData.id)
     o.material.vertexColors=false
     o.material.color.set(sel?0x2669e4:paint||(o.isLine?0x8c9398:0xbac0c3))
     o.material.opacity=paint?o.isLine?.82:1:o.isLine?.16:.13
     o.material.transparent=o.material.opacity<1
     o.material.depthWrite=!o.material.transparent
     continue
    }
    const ov=group.userData.override
    const ovColor=typeof ov==='object'?ov?.color:ov
    const override=ovColor&&!removed&&!highlighted
    if(override)o.material.color.set(ovColor)
    const htOp=Math.max(.1,Math.min(.9,(doc.extraSettings?.halftone?.brightness??45)/100))
    if(typeof ov==='object'&&ov?.halftone&&!highlighted){o.material.transparent=true;o.material.opacity=Math.min(o.material.opacity,htOp)}
    if(typeof ov==='object'&&ov?.transparency>0&&!highlighted){o.material.transparent=true;o.material.opacity=Math.max(.12,1-ov.transparency/100)}
    const vc=hasVC&&!override&&!removed&&!highlighted&&(o.isLine?!S.darkCanvas:(S.style!=='Línea oculta'&&!o.material.map))
    if(o.material.vertexColors!==vc){o.material.vertexColors=vc;o.material.needsUpdate=true}
   }
  }
  renderer.render(scene,activeCam)
  perfTelemetry.totalDrawCalls=renderer.info.render.calls
  perfTelemetry.triangles=renderer.info.render.triangles
 }
 function screen(p,y=0){let a=V(p[0],y,p[1]).project(activeCam);return [(a.x+1)*width/2,(1-a.y)*height/2]}
 function clipped(p,y){
  const v=V(p[0],y,p[1])
  return renderer.clippingPlanes.some(plane=>plane.distanceToPoint(v)<-1e-5)||Math.abs(v.project(activeCam).z)>1.00001
 }
 function parameter3D(a,y,b,y2,t){
  if(!activeCam.isPerspectiveCamera)return t
  const depth=(q,h)=>-V(q[0],h,q[1]).applyMatrix4(activeCam.matrixWorldInverse).z
  const u=depth(a,y)*t,v=depth(b,y2)*(1-t)
  return u/(u+v)
 }
 function owner(t){
  if(t.object.userData?.isInstancedBatch)return t.object.userData.instanceIds?.[t.instanceId]
  for(let o=t.object;o&&o!==world;o=o.parent)if(o.userData?.id)return o.userData.id
 }
 function pick(x,y,level){
  ray.setFromCamera({x:x/width*2-1,y:1-y/height*2},activeCam)
  const v=ray.ray.intersectPlane(new T.Plane(V(0,1,0),-level),V())
  const hits=ray.intersectObjects(pickMeshes,false).filter(t=>renderer.clippingPlanes.every(p=>p.distanceToPoint(t.point)>=0)&&owner(t))
  const ids=[...new Set(hits.map(owner))]
  const vertices=[],hit=hits[0]
  if(hit?.face){
   const mesh=hit.object,matrix=mesh.matrixWorld.clone()
   if(mesh.isInstancedMesh){
    const instance=new T.Matrix4()
    mesh.getMatrixAt(hit.instanceId,instance)
    matrix.multiply(instance)
   }
   for(const i of [hit.face.a,hit.face.b,hit.face.c]){
    const q=V().fromBufferAttribute(mesh.geometry.attributes.position,i).applyMatrix4(matrix)
    vertices.push({id:ids[0],p:[q.x,q.z],y:q.y})
   }
  }
  const p=v||hit?.point
  return {p:p?[p.x,p.z]:[0,0],outsidePlane:!p,ids,vertices,hit:hit?.point,hitId:ids[0]}
 }
 return {
  resize,rebuild,render,pick,screen,clipped,parameter3D,get snapItems(){return snapItems},get snapMiters(){return snapMiters},
  dispose(){world.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});renderer.dispose();renderer.forceContextLoss()},
  export:fmt=>{
   if((fmt==='ifcOut'||fmt==='ifc43')&&perfTelemetry.instancedElements>0){
    rebuild(doc,S,{noInstancing:true})
    const out=fmt==='ifc43'?writeIFC(doc,world,'IFC4X3_ADD2'):writeIFC(doc,world)
    rebuild(doc,S)
    return out
   }
   return fmt==='ifc43'?writeIFC(doc,world,'IFC4X3_ADD2'):fmt==='ifcOut'?writeIFC(doc,world):fmt==='obj'?new OBJExporter().parse(world):new STLExporter().parse(world,{binary:true})
  },
  exportGLB:()=>new Promise((res,rej)=>new GLTFExporter().parse(world,buf=>res(buf),err=>rej(err),{binary:true})),
  exportUSDZ:async()=>new USDZExporter().parseAsync(world),
  getWorld:()=>world,
  get scale(){return scale}
 }
}
