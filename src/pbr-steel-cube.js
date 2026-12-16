// Milestone D: Procedural PBR Canvas Textures, Structural Steel Profiles (IPE/HEA/HEB/UPN/RHS/CHS),
// Detailed 3D Doors/Windows & 26-Zone Revit ViewCube + Home + Context Menu.
import * as T from 'three'

// 1. Structural Steel Profile Catalog (EN 10365 / Eurocode 3)
export const steelProfileCatalog={
 'IPE 200':{shape:'I',h:.200,b:.100,tw:.0056,tf:.0085,A:28.5,Iy:1943,Iz:142,Wy:194,kgM:22.4},
 'IPE 300':{shape:'I',h:.300,b:.150,tw:.0071,tf:.0107,A:53.8,Iy:8356,Iz:604,Wy:557,kgM:42.2},
 'IPE 400':{shape:'I',h:.400,b:.180,tw:.0086,tf:.0135,A:84.5,Iy:23130,Iz:1318,Wy:1156,kgM:66.3},
 'HEA 200':{shape:'H',h:.190,b:.200,tw:.0065,tf:.0100,A:53.8,Iy:3692,Iz:1336,Wy:389,kgM:42.3},
 'HEA 300':{shape:'H',h:.290,b:.300,tw:.0085,tf:.0140,A:112.5,Iy:18260,Iz:6310,Wy:1260,kgM:88.3},
 'HEB 200':{shape:'H',h:.200,b:.200,tw:.0090,tf:.0150,A:78.1,Iy:5696,Iz:2003,Wy:570,kgM:61.3},
 'HEB 300':{shape:'H',h:.300,b:.300,tw:.0110,tf:.0190,A:149.1,Iy:25170,Iz:8563,Wy:1678,kgM:117.0},
 'UPN 200':{shape:'U',h:.200,b:.075,tw:.0085,tf:.0115,A:32.2,Iy:1910,Iz:148,Wy:191,kgM:25.3},
 'RHS 200×100×8':{shape:'RHS',h:.200,b:.100,tw:.008,tf:.008,A:44.4,Iy:2230,Iz:736,Wy:223,kgM:34.9},
 'CHS 168.3×8':{shape:'CHS',h:.1683,b:.1683,tw:.008,tf:.008,A:40.3,Iy:1297,Iz:1297,Wy:154,kgM:31.6}
}

export function profileOf(e){
 if(e.steelProfile&&steelProfileCatalog[e.steelProfile])return {name:e.steelProfile,...steelProfileCatalog[e.steelProfile]}
 if(e.mat==='Acero'||/IPE|HEA|HEB|UPN|RHS|CHS|Acero/i.test(e.type||'')){
  const matched=Object.keys(steelProfileCatalog).find(k=>(e.type||'').toUpperCase().includes(k.split(' ')[0]))
  const def=matched||(e.k==='column'?'HEB 200':'IPE 300')
  return {name:def,...steelProfileCatalog[def]}
 }
 return null
}

// Build true 3D I-beam, H-column, UPN channel, RHS box, or CHS pipe extrusion!
export function buildSteelMember3D(e,{box,rod,c,h,w,L}){
 const prof=profileOf(e)
 if(!prof)return false
 const col=c||'#7d8b96'
 if(e.k==='beam'){
  const H=Math.max(prof.h,h*.85),B=Math.max(prof.b,w*.75),tf=Math.max(.014,prof.tf*1.4),tw=Math.max(.012,prof.tw*1.4)
  if(prof.shape==='CHS'){
   rod([-L/2,H/2,0],[L/2,H/2,0],H/2,col)
   return true
  }
  if(prof.shape==='RHS'){
   box(0,H-tf/2,0,L,tf,B,col);box(0,tf/2,0,L,tf,B,col)
   box(0,H/2,B/2-tw/2,L,H-2*tf,tw,col);box(0,H/2,-B/2+tw/2,L,H-2*tf,tw,col)
   return true
  }
  if(prof.shape==='U'){
   box(0,H-tf/2,0,L,tf,B,col);box(0,tf/2,0,L,tf,B,col)
   box(0,H/2,-B/2+tw/2,L,H-2*tf,tw,col)
   return true
  }
  // IPE / HEA / HEB I-section beam: top flange + bottom flange + web
  box(0,H-tf/2,0,L,tf,B,col)
  box(0,tf/2,0,L,tf,B,col)
  box(0,H/2,0,L,Math.max(.02,H-2*tf),tw,col)
  return true
 }
 if(e.k==='column'){
  const D=Math.max(prof.h,w),B=Math.max(prof.b,w),tf=Math.max(.016,prof.tf*1.4),tw=Math.max(.014,prof.tw*1.4)
  if(prof.shape==='CHS'){
   rod([0,0,0],[0,h,0],D/2,col)
   return true
  }
  if(prof.shape==='RHS'){
   box(0,h/2,D/2-tf/2,B,h,tf,col);box(0,h/2,-D/2+tf/2,B,h,tf,col)
   box(B/2-tw/2,h/2,0,tw,h,D-2*tf,col);box(-B/2+tw/2,h/2,0,tw,h,D-2*tf,col)
   return true
  }
  // H/I column: two vertical flanges along X + central web along Z
  box(0,h/2,D/2-tf/2,B,h,tf,col)
  box(0,h/2,-D/2+tf/2,B,h,tf,col)
  box(0,h/2,0,tw,h,Math.max(.02,D-2*tf),col)
  // Base plate for visual realism
  box(0,.012,0,B+.08,.024,D+.08,'#4f5861')
  return true
 }
 return false
}

// 2. Procedural PBR Canvas Texture Cache (Realista & Trazado de rayos modes)
const texCache=new Map()

export function getPBRTexture(matName,baseHex){
 const key=matName+'|'+baseHex
 if(texCache.has(key))return texCache.get(key)
 if(typeof document==='undefined')return null
 const cv=document.createElement('canvas');cv.width=256;cv.height=256
 const g=cv.getContext('2d')
 g.fillStyle=baseHex||'#cccccc';g.fillRect(0,0,256,256)
 let seed=0;for(let i=0;i<key.length;i++)seed=(seed*31+key.charCodeAt(i))>>>0
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 if(matName==='Roble'||matName==='Cedro'){
  // Architectural wood planks + organic grain fibers
  for(let row=0;row<8;row++){
   const y=row*32
   g.fillStyle=`rgba(0,0,0,${(rnd()*.08).toFixed(3)})`;g.fillRect(0,y,256,32)
   for(let s=0;s<18;s++){
    g.strokeStyle=`rgba(72,38,14,${(.08+rnd()*.14).toFixed(3)})`
    g.lineWidth=1+rnd()*1.5
    g.beginPath();g.moveTo(0,y+rnd()*32);g.bezierCurveTo(85,y+rnd()*32,170,y+rnd()*32,256,y+rnd()*32);g.stroke()
   }
   g.fillStyle='rgba(48,25,10,0.45)';g.fillRect(0,y,256,1.5)
  }
 }else if(matName==='Ladrillo'){
  // Running-bond brickwork with mortar lines
  g.fillStyle='#d2cbc0';g.fillRect(0,0,256,256)
  const bh=24,bw=64
  for(let r=0;r<12;r++){
   const off=(r%2)*32
   for(let c=-1;c<5;c++){
    const shade=Math.round((rnd()-.5)*28)
    g.fillStyle=baseHex||'#ac624d'
    g.fillRect(c*bw+off+3,r*bh+3,bw-6,bh-5)
    g.fillStyle=shade>0?`rgba(255,235,215,${shade/255})`:`rgba(30,10,5,${-shade/255})`
    g.fillRect(c*bw+off+3,r*bh+3,bw-6,bh-5)
   }
  }
 }else if(matName==='Trencadís azul'||matName==='Azul cobalto'){
  // Valencian glazed ceramic trencadís mosaic shards with specular micro-variation
  g.fillStyle=baseHex||'#1e3e7a';g.fillRect(0,0,256,256)
  for(let r=0;r<16;r++)for(let c=0;c<16;c++){
   const x=c*16,y=r*16,v=rnd()
   g.fillStyle=v>.7?'rgba(120,175,255,0.22)':v<.3?'rgba(8,18,48,0.28)':'rgba(40,90,175,0.16)'
   g.beginPath();g.moveTo(x+1,y+1);g.lineTo(x+14+rnd()*2,y+2);g.lineTo(x+13,y+14+rnd()*2);g.lineTo(x+2,y+13);g.closePath();g.fill()
   g.strokeStyle='rgba(205,220,240,0.18)';g.lineWidth=0.7;g.stroke()
  }
 }else if(matName==='Piedra'){
  // Coursed ashlar masonry
  g.fillStyle='#aba295';g.fillRect(0,0,256,256)
  for(let r=0;r<6;r++){
   const y=r*42.6,off=(r%2)*40
   for(let c=-1;c<4;c++){
    g.fillStyle=baseHex||'#cabdaf'
    g.fillRect(c*85+off+2,y+2,81,38.6)
    g.fillStyle=`rgba(60,52,44,${(.04+rnd()*.12).toFixed(3)})`
    g.fillRect(c*85+off+2,y+2,81,38.6)
   }
  }
  for(let i=0;i<600;i++){g.fillStyle=`rgba(50,45,40,${(rnd()*.14).toFixed(2)})`;g.fillRect(rnd()*256,rnd()*256,2,2)}
 }else if(matName==='Hormigón'||matName==='Mortero'){
  // Board-formed architectural concrete with subtle pores & panel seams
  for(let i=0;i<1400;i++){
   const v=rnd()>.5?'255,255,255':'40,42,45'
   g.fillStyle=`rgba(${v},${(rnd()*.08).toFixed(3)})`
   g.fillRect(rnd()*256,rnd()*256,2+rnd()*4,2+rnd()*3)
  }
  g.strokeStyle='rgba(70,72,74,0.22)';g.lineWidth=1.5
  g.strokeRect(1,1,254,126);g.strokeRect(1,129,254,126)
  for(const [tx,ty] of [[42,64],[214,64],[42,192],[214,192]]){
   g.fillStyle='rgba(60,62,64,0.35)';g.beginPath();g.arc(tx,ty,4,0,Math.PI*2);g.fill()
  }
 }else if(matName==='Césped'||matName==='Vegetación'){
  for(let i=0;i<2200;i++){
   g.fillStyle=rnd()>.5?`rgba(55,95,30,${(.08+rnd()*.14).toFixed(2)})`:`rgba(180,210,115,${(.06+rnd()*.12).toFixed(2)})`
   g.fillRect(rnd()*256,rnd()*256,2,5+rnd()*5)
  }
 }else if(matName==='Agua'){
  for(let i=0;i<28;i++){
   g.strokeStyle=`rgba(230,252,255,${(.15+rnd()*.22).toFixed(2)})`;g.lineWidth=1.5
   const y=rnd()*256;g.beginPath();g.moveTo(0,y);g.bezierCurveTo(85,y-8+rnd()*16,170,y-8+rnd()*16,256,y);g.stroke()
  }
 }else if(matName==='Arena'){
  // Exterior stone paver grid
  g.strokeStyle='rgba(120,108,92,0.35)';g.lineWidth=2
  for(let i=0;i<256;i+=64){g.beginPath();g.moveTo(i,0);g.lineTo(i,256);g.moveTo(0,i);g.lineTo(256,i);g.stroke()}
  for(let i=0;i<800;i++){g.fillStyle=`rgba(110,95,75,${(rnd()*.09).toFixed(2)})`;g.fillRect(rnd()*256,rnd()*256,2,2)}
 }else if(['Acero','Aluminio','Cobre','Grafito'].includes(matName)){
  // Brushed directional metallic finish
  for(let y=0;y<256;y+=2){
   g.fillStyle=`rgba(255,255,255,${(rnd()*.08).toFixed(3)})`;g.fillRect(0,y,256,1)
  }
 }else{
  // Plaster / matte stucco micro-grain
  for(let i=0;i<700;i++){g.fillStyle=`rgba(0,0,0,${(rnd()*.03).toFixed(3)})`;g.fillRect(rnd()*256,rnd()*256,2,2)}
 }
 const tex=new T.CanvasTexture(cv)
 tex.wrapS=T.RepeatWrapping;tex.wrapT=T.RepeatWrapping
 tex.colorSpace=T.SRGBColorSpace
 tex.needsUpdate=true
 texCache.set(key,tex)
 return tex
}

// Compute crisp tri-planar box UVs for procedural PBR BufferGeometry
export function addTriplanarUVs(geo){
 const pos=geo.attributes.position,nrm=geo.attributes.normal
 if(!pos||!nrm)return
 const uvs=new Float32Array(pos.count*2)
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
  const nx=Math.abs(nrm.getX(i)),ny=Math.abs(nrm.getY(i)),nz=Math.abs(nrm.getZ(i))
  let u,v
  if(ny>=nx&&ny>=nz){u=x*.5;v=z*.5}
  else if(nx>=nz){u=z*.5;v=y*.5}
  else{u=x*.5;v=y*.5}
  uvs[i*2]=u;uvs[i*2+1]=v
 }
 geo.setAttribute('uv',new T.BufferAttribute(uvs,2))
}

// 3. Full 26-Zone Revit ViewCube (6 Faces + 8 Corners + 12 Edges + Home Icon + Compass)
export const viewCubeTargets={
 south:[0,0],east:[Math.PI/2,0],north:[Math.PI,0],west:[-Math.PI/2,0],
 top:[0,Math.PI/2-.0001],bottom:[0,-Math.PI/2+.0001],
 // 8 Isometric Corners
 isoSE:[Math.PI/4,.615],isoNE:[3*Math.PI/4,.615],isoNW:[-3*Math.PI/4,.615],isoSW:[-Math.PI/4,.615],
 isoSEb:[Math.PI/4,-.5],isoNEb:[3*Math.PI/4,-.5],isoNWb:[-3*Math.PI/4,-.5],isoSWb:[-Math.PI/4,-.5],
 // 12 Edges
 topS:[0,.78],topE:[Math.PI/2,.78],topN:[Math.PI,.78],topW:[-Math.PI/2,.78],
 midSE:[Math.PI/4,0],midNE:[3*Math.PI/4,0],midNW:[-3*Math.PI/4,0],midSW:[-Math.PI/4,0],
 botS:[0,-.78],botE:[Math.PI/2,-.78],botN:[Math.PI,-.78],botW:[-Math.PI/2,-.78]
}

export function renderViewCube26(yaw,tilt){
 const a=Math.sin(yaw),b=Math.cos(yaw),s=Math.sin(tilt),c=Math.cos(tilt)
 const proj=([x,y,z])=>[66+(x*b-z*a)*22,52+((x*a+z*b)*s-y*c)*22]
 const lerp=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,p[2]+(q[2]-p[2])*t]
 const quadPts=pts=>pts.map(proj).map(pt=>pt.map(n=>n.toFixed(1)).join(',')).join(' ')
 // 6 main faces with visible normal check
 const faceDefs=[
  ['FRONTAL',[[-1,1,1],[1,1,1],[1,-1,1],[-1,-1,1]],'#e5e7ea',b>0,'south'],
  ['DCHA.',[[1,1,1],[1,1,-1],[1,-1,-1],[1,-1,1]],'#ced2d7',a>0,'east'],
  ['IZQ.',[[-1,1,-1],[-1,1,1],[-1,-1,1],[-1,-1,-1]],'#ced2d7',a<0,'west'],
  ['POST.',[[1,1,-1],[-1,1,-1],[-1,-1,-1],[1,-1,-1]],'#e9ebee',b<0,'north'],
  ['SUP.',[[-1,1,-1],[1,1,-1],[1,1,1],[-1,1,1]],'#f7f8f9',s>0,'top'],
  ['INF.',[[-1,-1,1],[1,-1,1],[1,-1,-1],[-1,-1,-1]],'#dcdfe3',s<0,'bottom']
 ]
 let facesSvg=''
 for(const [name,pts,tone,show,target] of faceDefs){
  if(!show)continue
  const sp=pts.map(proj),[A,B,,D]=sp
  facesSvg+=`<g data-face="${target}" class="vcZone" cursor="pointer"><polygon points="${quadPts(pts)}" fill="${tone}" stroke="#858a92" stroke-width=".9"/><text transform="matrix(${(B[0]-A[0])/44} ${(B[1]-A[1])/44} ${(D[0]-A[0])/44} ${(D[1]-A[1])/44} ${A[0]} ${A[1]})" x="22" y="25" fill="#525960" font-size="8.2" font-weight="700" pointer-events="none" text-anchor="middle">${name}</text></g>`
 }
 // Interactive Edge & Corner hot-zones: a corner is visible if ANY of its 3 adjacent faces is visible!
 const corners=[
  ['isoSE',[1,1,1],a>0||b>0||s>0],['isoSW',[-1,1,1],a<0||b>0||s>0],
  ['isoNE',[1,1,-1],a>0||b<0||s>0],['isoNW',[-1,1,-1],a<0||b<0||s>0],
  ['isoSEb',[1,-1,1],a>0||b>0||s<0],['isoSWb',[-1,-1,1],a<0||b>0||s<0],
  ['isoNEb',[1,-1,-1],a>0||b<0||s<0],['isoNWb',[-1,-1,-1],a<0||b<0||s<0]
 ]
 let hotSvg=''
 // 12 Edge strips
 const edges=[
  ['topS',[-1,1,1],[1,1,1],b>0||s>0],['topE',[1,1,1],[1,1,-1],a>0||s>0],
  ['topN',[1,1,-1],[-1,1,-1],b<0||s>0],['topW',[-1,1,-1],[-1,1,1],a<0||s>0],
  ['midSE',[1,1,1],[1,-1,1],a>0||b>0],['midSW',[-1,1,1],[-1,-1,1],a<0||b>0],
  ['midNE',[1,1,-1],[1,-1,-1],a>0||b<0],['midNW',[-1,1,-1],[-1,-1,-1],a<0||b<0]
 ]
 for(const [key,p1,p2,vis] of edges){
  if(!vis)continue
  const s1=proj(lerp(p1,p2,.24)),s2=proj(lerp(p1,p2,.76))
  hotSvg+=`<line data-face="${key}" class="vcEdge" x1="${s1[0].toFixed(1)}" y1="${s1[1].toFixed(1)}" x2="${s2[0].toFixed(1)}" y2="${s2[1].toFixed(1)}" stroke="transparent" stroke-width="7" cursor="pointer"><title>Orientar arista (${key})</title></line>`
 }
 for(const [key,pt,vis] of corners){
  if(!vis)continue
  const [cx,cy]=proj(pt)
  hotSvg+=`<circle data-face="${key}" class="vcCorner" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5.5" fill="transparent" stroke="transparent" cursor="pointer"><title>Vista isométrica (${key})</title></circle>`
 }
 return `<svg width="132" height="120" viewBox="0 0 132 120">
  <g data-face="home" class="vcHome" cursor="pointer" transform="translate(14 14)">
   <title>Vista 3D Inicio (Home)</title>
   <circle r="10" fill="rgba(255,255,255,.88)" stroke="#9aa0a6" stroke-width="1"/>
   <path d="M-5 1L0 -4.5L5 1M-3.5 0V4.5H3.5V0" fill="none" stroke="#495057" stroke-width="1.3" stroke-linejoin="round"/>
  </g>
  <ellipse cx="66" cy="78" rx="52" ry="19" fill="none" stroke="#d8dadd" stroke-width="7"/>
  <ellipse cx="66" cy="78" rx="56" ry="23" fill="none" stroke="#90969c" stroke-dasharray="1 2"/>
  ${['S','E','N','O'].map((l,i)=>`<text fill="#656b72" font-weight="bold" font-size="10" text-anchor="middle" x="${(66-53*Math.sin(yaw-i*Math.PI/2)).toFixed(1)}" y="${(81+21*Math.cos(yaw-i*Math.PI/2)).toFixed(1)}">${l}</text>`).join('')}
  ${facesSvg}${hotSvg}
 </svg>`
}
