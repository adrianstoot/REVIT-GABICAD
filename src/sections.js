// Milestone C: Arbitrary-Angle Sections, 4 Building Elevation Markers, View Range (VR),
// Underlay, Reflected Ceiling Plans (RCP) & Interactive 6-Face 3D Section Box.
import * as T from 'three'
import {bounds} from './model.js'
import {esc,num} from './plan.js'

export function defaultViewRange(isRCP=false){
 return isRCP
  ? {top:3.3,cut:2.3,bottom:1.2,depth:3.3}
  : {top:2.3,cut:1.2,bottom:0,depth:0}
}

export function initSectionBox(d,cutY){
 const {a,b}=bounds(d),pad=.6
 return {
  minX:+(a[0]-pad).toFixed(2),maxX:+(b[0]+pad).toFixed(2),
  minY:+(a[1]-.2).toFixed(2),maxY:Number.isFinite(cutY)?+cutY.toFixed(2):+(b[1]+pad).toFixed(2),
  minZ:+(a[2]-pad).toFixed(2),maxZ:+(b[2]+pad).toFixed(2)
 }
}

// Compute camera orientation + exact clipping planes for an arbitrary-angle Section View
export function sectionCameraAndPlanes(d,S){
 const v=d.views[S.view]
 if(v?.cutA&&v?.cutB){
  const [x1,z1]=v.cutA,[x2,z2]=v.cutB
  const dx=x2-x1,dz=z2-z1,L=Math.hypot(dx,dz)||1
  const tx=dx/L,tz=dz/L
  const sign=v.flip?-1:1
  // View direction (looking into the model from the section line)
  const vx=-tz*sign,vz=tx*sign
  const yaw=Math.atan2(-vx,-vz)
  // Clip plane retains points on the viewing side: dot((x,z)-(x1,z1), (vx,vz)) >= 0
  const pCut=new T.Plane(new T.Vector3(vx,0,vz),-(vx*x1+vz*z1))
  const far=Math.max(1,Number(v.farClip)||14)
  const fx=x1+vx*far,fz=z1+vz*far
  const pFar=new T.Plane(new T.Vector3(-vx,0,-vz),(vx*fx+vz*fz))
  return {yaw,tilt:0,planes:[pCut,pFar]}
 }
 // Default Sección 1 (cutting along Z = S.cut)
 return {yaw:0,tilt:0,planes:[new T.Plane(new T.Vector3(0,0,-1),S.cut||0)]}
}

// Build 6-face Three.js clipping planes + visual wireframe Section Box + 6 colored drag handles
export function sectionBoxPlanesAndHelper(sb){
 if(!sb)return {planes:[],helper:null}
 const planes=[
  new T.Plane(new T.Vector3(1,0,0),-sb.minX),
  new T.Plane(new T.Vector3(-1,0,0),sb.maxX),
  new T.Plane(new T.Vector3(0,1,0),-sb.minY),
  new T.Plane(new T.Vector3(0,-1,0),sb.maxY),
  new T.Plane(new T.Vector3(0,0,1),-sb.minZ),
  new T.Plane(new T.Vector3(0,0,-1),sb.maxZ)
 ]
 const helper=new T.Group()
 helper.userData.isSectionBox=true
 const dx=Math.max(.1,sb.maxX-sb.minX),dy=Math.max(.1,sb.maxY-sb.minY),dz=Math.max(.1,sb.maxZ-sb.minZ)
 const cx=(sb.minX+sb.maxX)/2,cy=(sb.minY+sb.maxY)/2,cz=(sb.minZ+sb.maxZ)/2
 const wire=new T.LineSegments(
  new T.EdgesGeometry(new T.BoxGeometry(dx,dy,dz)),
  new T.LineBasicMaterial({color:0x1971c2,transparent:true,opacity:.85})
 )
 wire.position.set(cx,cy,cz)
 helper.add(wire)
 // 6 interactive Revit Section Box face handle arrows (blue cones on each face center)
 const handles=[
  ['minX',[sb.minX,cy,cz]],['maxX',[sb.maxX,cy,cz]],
  ['minY',[cx,sb.minY,cz]],['maxY',[cx,sb.maxY,cz]],
  ['minZ',[cx,cy,sb.minZ]],['maxZ',[cx,cy,sb.maxZ]]
 ]
 helper.userData.handles=handles
 return {planes,helper}
}

// Render 6-Face Section Box interactive arrow overlays in 3D screen space
export function renderSectionBoxHandles2D(sb,screen){
 if(!sb)return ''
 const cx=(sb.minX+sb.maxX)/2,cy=(sb.minY+sb.maxY)/2,cz=(sb.minZ+sb.maxZ)/2
 const faces=[
  ['minX','−X',sb.minX,cy,cz,'#e03131'],
  ['maxX','+X',sb.maxX,cy,cz,'#e03131'],
  ['minY','−Y',cx,sb.minY,cz,'#2f9e44'],
  ['maxY','+Y',cx,sb.maxY,cz,'#2f9e44'],
  ['minZ','−Z',cx,cy,sb.minZ,'#1971c2'],
  ['maxZ','+Z',cx,cy,sb.maxZ,'#1971c2']
 ]
 return faces.map(([axis,lbl,x,y,z,col])=>{
  const [sx,sy]=screen([x,z],y)
  return `<g data-sbface="${axis}" pointer-events="all" cursor="ew-resize" transform="translate(${sx} ${sy})">
   <title>Arrastrar cara ${lbl} de Caja de sección</title>
   <polygon points="-9,0 0,-6 9,0 0,6" fill="${col}" stroke="#fff" stroke-width="1.3"/>
   <text y="-9" font-size="9.5" font-weight="700" text-anchor="middle" stroke="var(--paper)" stroke-width="2.5" paint-order="stroke" fill="${col}">${lbl}</text>
  </g>`
 }).join('')
}

// Render Revit Building Elevation Markers (Norte, Sur, Este, Oeste) & Arbitrary Section Lines on Floor Plans
export function renderPlanViewMarkers(d,S,map){
 const screen=map.screen,s=map.scale
 let out=''
 // 1. 4 Building Elevation Markers around project bounds
 const elCfg=typeof d.extraSettings?.elevTag==='object'?d.extraSettings.elevTag:{}
 const elCol=elCfg.color||'#1971c2',elR=Number(elCfg.radius)||9,elSq=elCfg.shape==='Cuadrado'
 if(S.showElevMarkers!==false&&d.items.length){
  const {a,b}=bounds(d)
  const cx=(a[0]+b[0])/2,cz=(a[2]+b[2])/2,pad=0.95
  const markers=[
   ['north','Norte',[cx,a[2]-pad],180],
   ['south','Sur',[cx,b[2]+pad],0],
   ['west','Oeste',[a[0]-pad,cz],90],
   ['east','Este',[b[0]+pad,cz],-90]
  ]
  for(const [vk,lbl,pt,rot] of markers){
   const raw=screen(pt)
   const sx=Math.max(28,Math.min((map.W||1200)-28,raw[0])),sy=Math.max(28,Math.min((map.H||750)-36,raw[1]))
   out+=`<g data-openview="${vk}" pointer-events="all" cursor="pointer" transform="translate(${sx} ${sy})">
    <title>Doble clic para abrir Alzado ${lbl}</title>
    <g transform="rotate(${rot})"><polygon points="-8,-7 8,-7 0,-18" fill="${elCol}" stroke="${elCol}" stroke-width="1"/></g>
    ${elSq?`<rect x="${-elR}" y="${-elR}" width="${elR*2}" height="${elR*2}" fill="var(--paper)" stroke="${elCol}" stroke-width="1.3"/>`:`<circle r="${elR}" fill="var(--paper)" stroke="${elCol}" stroke-width="1.3"/>`}
    <line x1="${-elR+1}" y1="0" x2="${elR-1}" y2="0" stroke="${elCol}" stroke-width=".9"/>
    <text y="3" font-size="7.5" font-weight="700" text-anchor="middle" fill="${elCol}">${lbl[0]}</text>
    <text y="${elR+11}" font-size="9.5" font-weight="600" text-anchor="middle" stroke="var(--paper)" stroke-width="2.5" paint-order="stroke" fill="${elCol}">${lbl}</text>
   </g>`
  }
 }
 // 2. Arbitrary-Angle Custom Sections (stored in d.views with cutA & cutB)
 const scCfg=typeof d.extraSettings?.secTag==='object'?d.extraSettings.secTag:{}
 const scCol=scCfg.color||'#1971c2',scR=Number(scCfg.radius)||9.5,scSq=scCfg.shape==='Cuadrado'
 let secIdx=1
 for(const [vk,v] of Object.entries(d.views||{})){
  if(!v?.cutA||!v?.cutB)continue
  secIdx++
  const [ax,ay]=screen(v.cutA),[bx,by]=screen(v.cutB)
  const dx=bx-ax,dy=by-ay,L=Math.hypot(dx,dy)||1
  const r=Math.atan2(dy,dx)*180/Math.PI
  const sign=v.flip?-1:1
  const farPx=Math.max(24,(v.farClip||12)*s)
  const nx=-dy/L*sign,ny=dx/L*sign
  const fa=[ax+nx*farPx,ay+ny*farPx],fb=[bx+nx*farPx,by+ny*farPx]
  out+=`<g>
   <polyline points="${ax},${ay} ${fa[0]},${fa[1]} ${fb[0]},${fb[1]} ${bx},${by}" fill="none" stroke="${scCol}" stroke-width=".9" stroke-dasharray="6 4" opacity=".65" pointer-events="none"/>
   <line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="${scCol}" stroke-width="1.8" stroke-dasharray="16 5 3 5" pointer-events="none"/>
   <g data-openview="${esc(vk)}" class="secHead" pointer-events="all" cursor="pointer" transform="translate(${ax} ${ay})rotate(${r})">
    <title>Doble clic para abrir ${esc(v.name)}</title>
    <polygon points="0,0 -11,${11*sign} 11,${11*sign}" fill="${scCol}"/>
    ${scSq?`<rect x="${-scR}" y="${12*sign-scR}" width="${scR*2}" height="${scR*2}" fill="var(--paper)" stroke="${scCol}" stroke-width="1.4"/>`:`<circle cy="${12*sign}" r="${scR}" fill="var(--paper)" stroke="${scCol}" stroke-width="1.4"/>`}
    <text y="${12*sign+3.5}" font-size="9" font-weight="700" text-anchor="middle" fill="${scCol}">${secIdx}</text>
   </g>
   <g data-openview="${esc(vk)}" pointer-events="all" cursor="pointer" transform="translate(${bx} ${by})rotate(${r})">
    <rect x="-4" y="${sign>0?0:-14}" width="8" height="14" fill="${scCol}"/>
   </g>
  </g>`
 }
 return out
}

// View Range (VR) Dialog
export function openViewRangeDialog(D,S,{dialog,input,refresh,toast},isRCP){
 const vr=S.viewRange||defaultViewRange(isRCP)
 dialog('Rango de vista (View Range · VR)',
  `<div class="band">Rango principal (${isRCP?'Plano de techo reflejado (RCP) · Mirando hacia arriba':'Plano de planta · Mirando hacia abajo'})</div>`+
  input('Parte superior (desfase m)','top',num(vr.top,2))+
  input('Plano de corte (desfase m)','cut',num(vr.cut,2))+
  input('Parte inferior (desfase m)','bottom',num(vr.bottom,2))+
  '<div class="band">Profundidad de vista</div>'+
  input('Nivel de profundidad de vista (desfase m)','depth',num(vr.depth,2))+
  '<p class="muted">En Planos de techo reflejados (RCP) la cámara mira hacia arriba desde el plano de corte para mostrar luminarias, difusores, rejilla de falso techo y vigas.</p>',
  v=>{
   const p=x=>Number(String(x).replace(',','.'))
   const top=p(v.top),cut=p(v.cut),bottom=p(v.bottom),depth=p(v.depth)
   if(![top,cut,bottom,depth].every(Number.isFinite)||top<cut||cut<bottom)throw Error('Debe cumplirse: Superior ≥ Plano de corte ≥ Inferior.')
   S.viewRange={top,cut,bottom,depth}
   refresh();toast('Rango de vista actualizado.')
  },'Aceptar',490)
}

// Render SVG Ceiling Grid Pattern & RCP symbols
export function rcpDefs(){
 return `<pattern id="rcp-grid" width="24" height="24" patternUnits="userSpaceOnUse">
  <rect width="24" height="24" fill="#fafbfc"/>
  <path d="M24 0H0V24" fill="none" stroke="#c5ccd3" stroke-width=".75"/>
 </pattern>`
}

export function renderRCPElement(e,t,h,L,w,s,color,selected,ink){
 const k=e.k
 if(['sofa','table','pool','site','tree','plant','parking','sanitary','plumbing'].includes(k))return ''
 if(k==='ceiling'||k==='room'){
  return `<rect x="${-t}" y="${-h}" width="${L}" height="${w}" fill="url(#rcp-grid)" stroke="${color}" stroke-width=".6" opacity=".85"/>`
 }
 if(k==='light'){
  const rw=Math.max(10,L),rh=Math.max(10,w)
  return `<rect x="${-rw/2}" y="${-rh/2}" width="${rw}" height="${rh}" fill="#fff9db" stroke="#e67700" stroke-width="1.4"/><line x1="${-rw/2}" y1="${-rh/2}" x2="${rw/2}" y2="${rh/2}" stroke="#e67700" stroke-width=".8"/><line x1="${rw/2}" y1="${-rh/2}" x2="${-rw/2}" y2="${rh/2}" stroke="#e67700" stroke-width=".8"/>`
 }
 if(k==='air'){
  const rw=Math.max(12,L),rh=Math.max(12,w)
  return `<rect x="${-rw/2}" y="${-rh/2}" width="${rw}" height="${rh}" fill="#e7f5ff" stroke="#1971c2" stroke-width="1.3"/><path d="M${-rw/2} ${-rh/2}L${rw/2} ${rh/2}M${rw/2} ${-rh/2}L${-rw/2} ${rh/2}" stroke="#1971c2" stroke-width=".9"/><path d="M0 ${-rh/2-6}v4M0 ${rh/2+6}v-4M${-rw/2-6} 0h4M${rw/2+6} 0h-4" stroke="#1971c2" stroke-width="1.1"/>`
 }
 if(k==='sprinkler'){
  return `<circle r="6" fill="#fff5f5" stroke="#e03131" stroke-width="1.3"/><circle r="2.2" fill="#e03131"/>`
 }
 if(k==='beam'||k==='truss'){
  return `<rect x="${-t}" y="${-h}" width="${L}" height="${w}" fill="none" stroke="${selected?color:'#495057'}" stroke-dasharray="6 3" stroke-width="1.2"/>`
 }
 if(k==='door'){
  // In Reflected Ceiling Plan, doors show wall header lines, not floor swing arc!
  return `<rect x="${-t}" y="${-h}" width="${L}" height="${w}" fill="var(--paper)" stroke="${color}" stroke-dasharray="4 2" stroke-width=".9"/>`
 }
 return null
}
