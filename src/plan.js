import {layerReturns} from './wall-apertures.js'
import {linePens} from './pen-table.js'
import {stateOf} from './phases.js'
import {kinds,len,bounds,angle,get,annotation} from './model.js'
import {renderAnnotation2D} from './annotate.js'
import {polyArea,svgHatchDefs,hatchUrlForMat,renderRoofPlan2D,renderStairPlan2D} from './sketch-roof-stair.js'
import {rcpDefs,renderRCPElement,renderPlanViewMarkers} from './sections.js'
import {renderViewCube26} from './pbr-steel-cube.js'
import {propagateMEP} from './fem-mep.js'
import {renderTopoContours2D} from './site-insert.js'
import {computeLevelWallMiters} from './wall-joins.js'
import {solveCompoundWallLayerPolygons,effectivePriority,isCoreLayer} from './layer-joins.js'
import {sampleWallCurve} from './nurbs-math.js'
import {renderMassOrShellPlan2D} from './massing.js'
import {renderFamilySymbolic2D,solidVisibleAtDetail} from './family-solver.js'
import {patToSVGPatternDef,renderRepeatingDetail2D} from './docs-executive.js'
import {renderComplexStairPlan2D,renderComplexCurtainPlan2D,isComplexCurtainWall} from './stairs-curtain.js'
import {SpatialIndex2D,perfTelemetry} from './perf-engine.js'
export const esc=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
export const num=(n,p=2)=>Number(n).toFixed(p).replace('.',',')
export const areaOf=e=>e?.poly?.length>=3?polyArea(e.poly):Math.abs((e.b[0]-e.a[0])*(e.b[1]-e.a[1]))
export function mapper(d,W,H,cam){
 const {a,b}=bounds(d)
 if(!cam.base&&d.survey){
  for(const e of d.items.filter(e=>e.proposedKind||e.k==='dim'||e.surveyMark))for(const p of [e.a,e.b||e.a]){
   a[0]=Math.min(a[0],p[0]-.22);a[2]=Math.min(a[2],p[1]-.22);b[0]=Math.max(b[0],p[0]+.22);b[2]=Math.max(b[2],p[1]+.22)
  }
 }
 if(!cam.base)cam.base={x:(a[0]+b[0])/2,z:(a[2]+b[2])/2,w:Math.max(4,b[0]-a[0]),h:Math.max(4,b[2]-a[2])}
 const m=cam.base,scale=Math.min((W-35)/m.w,(H-36)/m.h)*cam.zoom,X=W/2+cam.pan[0]-m.x*scale,Y=H/2+cam.pan[1]-m.z*scale
 return {scale,W,H,screen:([x,z])=>[X+x*scale,Y+z*scale],point:(x,y)=>[(x-X)/scale,(y-Y)/scale]}
}
export function dimension(a,b,label,edit=false,dy=-23,color='#1263dc',arrowStyle='Diagonal 3mm'){
 const L=Math.hypot(a[0]-b[0],a[1]-b[1]),r=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI
 let tick=`<path d="M-4 ${dy+4}l8-8M${L-4} ${dy+4}l8-8"/>`
 if(arrowStyle==='Flecha rellena 30°')tick=`<polygon points="0,${dy} 8,${dy-3} 8,${dy+3}" fill="${color}"/><polygon points="${L},${dy} ${L-8},${dy-3} ${L-8},${dy+3}" fill="${color}"/>`
 else if(arrowStyle==='Punto relleno')tick=`<circle cx="0" cy="${dy}" r="2.6" fill="${color}"/><circle cx="${L}" cy="${dy}" r="2.6" fill="${color}"/>`
 else if(arrowStyle==='Caja')tick=`<rect x="-2.5" y="${dy-2.5}" width="5" height="5" fill="${color}"/><rect x="${L-2.5}" y="${dy-2.5}" width="5" height="5" fill="${color}"/>`
 return `<g transform="translate(${a})rotate(${r})" stroke="${color}" fill="none" stroke-width=".92"><path d="M0 ${dy-7}V${dy===0?8:4}M${L} ${dy-7}V${dy===0?8:4}M-4 ${dy}h${L+8}"/>${tick}<g transform="translate(${L/2} ${dy-8}) rotate(${Math.abs(r)>90?180:0})" stroke="none" ${edit?'data-length="1"':''}><rect x="${-label.length*3.4}" y="-8" width="${label.length*6.8}" height="15" fill="var(--paper)"/><text y="4" text-anchor="middle" fill="${color}">${esc(label)}</text></g></g>`
}
import {reinforcement} from './reinforcement.js'
export function plan(d,S,map,l){
 const {screen,scale:s}=map
 const vBase=d.views?.[S.view]?.base||S.view||''
 const isRCP=vBase.startsWith('c')
 const vr=S.viewRange
 let arr=d.items.filter(e=>{
  const vis=isRCP&&['light','air','sprinkler','duct','beam','ceiling'].includes(e.k)?true:S.visible(e)
  if(!vis)return false
  if(!S.printingSet&&!(e.l===l||e.k==='grid'||(e.k==='stairs'&&e.l===l-1)))return false
  if(!isRCP&&vr&&!annotation(e.k)&&e.k!=='grid'&&!['site','pool','floor','shaft','beam','truss'].includes(e.k)){
   if(e.off>vr.top+.01||e.off+e.h<vr.depth-.01)return false
  }
  return true
 })
 if(arr.length>100&&map.point&&map.W&&map.H){
  const qt=new SpatialIndex2D(arr)
  const p0=map.point(-40,-40),p1=map.point(map.W+40,map.H+40)
  const inView=new Set(qt.queryRect(p0[0],p0[1],p1[0],p1[1]).map(e=>e.id))
  const before=arr.length
  arr=arr.filter(e=>inView.has(e.id)||e.k==='grid'||S.ids.includes(e.id))
  perfTelemetry.quadTreeNodes=qt.nodeCount
  perfTelemetry.culled2D=before-arr.length
 }else{
  perfTelemetry.quadTreeNodes=0;perfTelemetry.culled2D=0
 }
 const priority={site:1,floor:2,pool:2,roof:2,ceiling:2,room:isRCP?3:11,grid:5,wall:6,glass:6,door:8,window:8,opening:8,beam:9,duct:9,light:10,air:10,sprinkler:10,dim:10,text:10}
 const order=e=>e.surveyColour?14:priority[e.k]||5
 arr.sort((a,b)=>order(a)-order(b))
 const levelWalls=arr.filter(e=>e.k==='wall'&&e.b&&!e.faceShell&&!e.curve)
 const wallMiters=computeLevelWallMiters(levelWalls)
 map.snapItems=arr;map.snapMiters=new Map([[l,wallMiters]])
 const wallClips=[]
 const mepMap=(S.colorScheme?.mode==='Conductos'||S.colorScheme?.mode==='Tuberías')?propagateMEP(d):null
 const htAlpha=Math.max(.12,Math.min(.9,(d.extraSettings?.halftone?.brightness??40)/100))
 const arrowStyle=d.extraSettings?.arrowheads?.style||'Diagonal 3mm'
 const customLWs=d.extraSettings?.lineStyles?.items||[]
 const patDash=pat=>pat==='Discontinua'?'6 3':pat==='Trazo-punto'?'12 4 2 4':pat==='Oculta'?'4 3':pat==='Punteada'?'2 3':''
 const pens=linePens(d,S.scale)
 const lwPx=idx=>{const mm=pens?.[Math.max(0,(Number(idx)||1)-1)];return mm?Math.max(.55,Math.min(3.5,mm*2.8)):1}
 const tags=[],ground=[]
 const result=arr.map(e=>{
 const k=e.k,rect=kinds[k][2]==='rect',a=screen(e.a),b=screen(e.b||e.a),x=(a[0]+b[0])/2,y=(a[1]+b[1])/2,r=angle(e)*180/Math.PI
 const w=rect?Math.abs(b[1]-a[1]):e.w*s,L=rect?Math.abs(b[0]-a[0]):len(e)*s,t=L/2,h=w/2,selected=S.ids.includes(e.id)
 const visOv=S.visual?.(e),ovCol=typeof visOv==='object'?visOv?.color:visOv
 const objSt=d.objectStyles?.[k]
 const lw=e.linework?.[S.view]
 const customSt=lw?customLWs.find(cs=>cs.name===lw):null
 let schemeCol=null
 if(mepMap&&((S.colorScheme?.mode==='Conductos'&&['duct','flex','placeholder','fabrication'].includes(k))||(S.colorScheme?.mode==='Tuberías'&&['pipe','flexPipe','pipePlace'].includes(k)))){
  const pm=mepMap.get(e.id),vel=pm?.velocity||0
  schemeCol=vel>6?'#e03131':vel>3?'#f08c00':vel>1?'#2f9e44':'#1c7ed6'
 }
 const color=selected?'#164bd5':S.hover===e.id?'#118cef':d.phases&&['removed','temporary'].includes(stateOf(d,e,S.phase))?'#c32924':customSt?.color||schemeCol||ovCol||objSt?.color||'currentColor'
 const ink=selected?'#87b6fc':'var(--paper)',f=selected?'#aaceff':'#bcbec0'
 const rectEl=(x,y,w,h,fill=ink)=>`<rect x="${x}" y="${y}" width="${Math.abs(w)}" height="${Math.abs(h)}" fill="${fill}"/>`
 const path=p=>`<path d="${p}"/>`
 const text=(x,y,t,size=11)=>`<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" stroke="var(--paper)" stroke-width="3" paint-order="stroke" fill="${color}">${esc(t)}</text>`
 const isCutCat=['wall','column','door','window','structwall'].includes(k)
 let stroke=S.thin?.7:customSt?lwPx(customSt.weight):objSt?lwPx(isCutCat?objSt.cut:objSt.proj):1
 let content='',transform=`translate(${x} ${y})rotate(${rect?0:r})`
 let extraStyle=''
 const objDash=objSt?.pat?patDash(objSt.pat):''
 if(lw==='Líneas invisibles')extraStyle=' opacity="0.06"'
 else if(lw==='Líneas ocultas')extraStyle=' stroke-dasharray="5 3"'
 else if(lw==='Líneas anchas')stroke=S.thin?.7:2.4
 else if(lw==='Líneas medias')stroke=S.thin?.7:1.5
 else if(lw==='Líneas finas')stroke=.65
 else if(lw==='Eje')extraStyle=' stroke-dasharray="12 4 2 4"'
 else if(customSt?.pat&&patDash(customSt.pat))extraStyle=` stroke-dasharray="${patDash(customSt.pat)}"`
 else if(objDash)extraStyle=` stroke-dasharray="${objDash}"`
 if(S.isolateAnnotations&&!annotation(k))extraStyle+=' opacity="0.22"'
 else if(typeof visOv==='object'&&visOv?.halftone)extraStyle+=` opacity="${htAlpha}"`
 else if(d.worksharing?.enabled&&d.worksharing.grayInactive&&e.workset&&e.workset!==d.worksharing.active)extraStyle+=` opacity="${htAlpha}"`
 else if(d.designOptions?.active&&d.designOptions.active!=='Modelo principal'&&(e.designOption||'Modelo principal')!==d.designOptions.active)extraStyle+=` opacity="${htAlpha}"`
 const rcpSvg=isRCP?renderRCPElement(e,t,h,L,w,s,color,selected,ink):null
 if(rcpSvg==='')return ''
 const annoSvg=rcpSvg!=null?rcpSvg:renderAnnotation2D(e,d,S,s,{a,b,x,y,L,w,t,h,color,ink,selected,text})
 const organicSvg=(e.massForm&&e.massForm.profile!=='Prisma rectangular')||e.faceShell?renderMassOrShellPlan2D(e,screen,color,selected,ink):null
 if(e.surveyMark){
  const n=e.markLength*s
  content=`<rect x="${-n/2}" y="${-w/2}" width="${n}" height="${w}" stroke="${selected?color:'#475767'}" fill="#e1e9ee" stroke-width="1"/>`
  if(e.surveyMark==='box')content+=path(`M${-n/2} ${-w/2}L${n/2} ${w/2}M${-n/2} ${w/2}L${n/2} ${-w/2}`)
  else for(let j=3;j<n;j+=4)content+=path(`M${j-n/2} ${-w/2}v${w}`)
 }
 else if((k==='fitting'||e.proposedKind==='fitting')&&e.routePorts?.length){
  const r=Math.max(w*.6,2.1)
  content=e.routePorts.map(p=>`<path d="M0 0 L${p.axis[0]*p.arm*s} ${p.axis[1]*p.arm*s}" stroke="${selected?color:'#354655'}" stroke-width="${r*2.15}" fill="none"/>`).join('')+`<circle cx="0" cy="0" r="${r}" fill="${selected?ink:esc(d.colors[e.mat]||'#fff')}" stroke="#273847" stroke-width=".8"/>`
 }
 else if((k==='pipe'||e.proposedKind==='pipe')&&e.surveyColour){
  const c=({red:'#e2121c',yellow:'#eed800',blue:'#394dcc',green:'#26a887'})[e.surveyColour]||'#777'
  const width=Math.max(2.2,w)
  content=`<path d="M${-t} 0H${t}" stroke="${selected?color:'#475767'}" stroke-width="${width+1.1}"/><path d="M${-t} 0H${t}" stroke="${selected?ink:c}" stroke-width="${width}"/><path d="M${-t} 0H${t}" opacity=".58" stroke="#fff" stroke-dasharray="10 3 2 3" stroke-width=".7"/>`
 }
 else if(organicSvg!=null){transform='';content=organicSvg}
 else if(annoSvg!=null)content=annoSvg
 else if(k==='ifcRef')content=`<polygon stroke="${selected?color:'#627485'}" points="${e.outline.map(([x,z])=>x*s+','+z*s).join(' ')}" fill="${selected?ink:'none'}"/>`
 else if(k==='pathTravel'){
  transform=''
  const pts=(e.pathPts||[e.a,e.b]).map(p=>screen(p))
  const mid=pts[Math.floor(pts.length/2)]||a
  content=`<polyline points="${pts.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${selected?color:'#2f9e44'}" stroke-width="2.2" stroke-dasharray="8 4"/><circle cx="${pts[0][0]}" cy="${pts[0][1]}" r="4" fill="#2f9e44"/><circle cx="${pts.at(-1)[0]}" cy="${pts.at(-1)[1]}" r="4" fill="#e03131"/>${text(mid[0],mid[1]-8,e.label||num(e.pathDistance||len(e),1)+' m',10)}`
 }else if(k==='parking'){
  content=rectEl(-t,-2.5*s,L,5*s,selected?ink:'#f1f3f5')+path(`M${-t} ${-2.5*s}H${t}M${-t} ${-2.5*s}V${2.5*s}M${t} ${-2.5*s}V${2.5*s}`)+(e.accessible?text(0,4,'♿',13):text(0,4,'P',11))
 }else if(k==='propertyLine'){
  content=`<path d="M${-t} 0H${t}" stroke="${selected?color:'#c92a2a'}" stroke-width="1.6" stroke-dasharray="14 4 3 4 3 4"/>${text(0,-6,e.label||num(len(e),2)+' m',9.5)}`
 }else if(k==='brace'){
  content=`<path d="M${-t} 0H${t}" stroke="${selected?color:'#3b82d6'}" stroke-width="2" stroke-dasharray="8 3"/>`
 }else if(['joint','bolts','anchor','holes','preMount'].includes(k)){
  content=`<circle r="${Math.max(5,Math.min(14,w*s/2))}" fill="${selected?ink:'#d0ebff'}" stroke="${selected?color:'#1971c2'}" stroke-width="1.2"/><path d="M-4 -4L4 4M4 -4L-4 4" stroke="#1971c2"/>`
 }else if(['shear','weld'].includes(k)){
  content=`<path d="M${-t} 0H${t}" stroke="${selected?color:k==='weld'?'#d9480f':'#495057'}" stroke-width="2" stroke-dasharray="3 3"/>`
 }else if(['rebarPath','rebarMorph'].includes(k)){
  content=`<path d="M${-t} 0H${t}" stroke="${selected?color:'#c92b6c'}" stroke-width="1.8"/><path d="M${-t} -5V5M0 -5V5M${t} -5V5" stroke="#145284"/>`
 }else if(['mesh','meshSheet'].includes(k)){
  let lines='';const step=Math.max(8,Math.min(20,Math.min(L,w)/4))
  for(let px=-t;px<=t;px+=step)lines+=`M${px} ${-h}V${h}`
  for(let py=-h;py<=h;py+=step)lines+=`M${-t} ${py}H${t}`
  content=`<rect x="${-t}" y="${-h}" width="${L}" height="${w}" fill="none" stroke="#1c7ed6" stroke-width="1"/><path d="${lines}" stroke="#1c7ed6" stroke-width=".55" opacity=".7"/>`
 }else if(['member','anaLink','loads'].includes(k)){
  content=`<path d="M${-t} 0H${t}" stroke="${selected?color:k==='member'?'#1971c2':'#e03131'}" stroke-width="2"/><circle cx="${-t}" cy="0" r="3.5" fill="#22c55e"/><circle cx="${t}" cy="0" r="3.5" fill="#22c55e"/>`
 }else if(k==='anaPanel'){
  content=`<rect x="${-t}" y="${-h}" width="${L}" height="${w}" fill="#339af024" stroke="${selected?color:'#1971c2'}" stroke-dasharray="6 3"/>`
 }else if(k==='boundary'){
  content=`<polygon points="0,-7 8,7 -8,7" fill="#ffc9c9" stroke="#e03131" stroke-width="1.3"/>`
 }else if(k==='scope'){
  content=`<rect x="${-t}" y="${-h}" width="${L}" height="${w}" fill="none" stroke="${selected?color:'#2f9e44'}" stroke-width="1.2" stroke-dasharray="8 4"/>${text(0,-h-5,e.label||'Caja ref.',9.5)}`
 }else if(k==='cloud'){
  content=`<circle r="${Math.max(12,w*s/4)}" fill="#74c0fc20" stroke="#1c7ed6" stroke-dasharray="2 3"/>${text(0,4,'LiDAR ('+(e.cloudPts?.length||0)+')',9.5)}`
 }else if(k==='riser'){
  content=`<circle r="${Math.max(5,w*s/2)}" fill="#d0ebff" stroke="${color}" stroke-width="1.3"/><path d="M-4 -4L4 4M4 -4L-4 4" stroke="${color}"/>`
 }else if(k==='sanitary'){
  content=rectEl(-t*.8,-h,L*.8,w*1.1,'#ffffff')+`<ellipse cx="0" cy="${h*.35}" rx="${t*.55}" ry="${h*.55}" fill="#e7f5ff" stroke="${color}"/>`
 }else if(k==='compound'){
  const sym=renderFamilySymbolic2D(e,s,color,ink,S.detail)
  content=sym||(e.solids||[]).filter(p=>p.form!=='Vacío'&&solidVisibleAtDetail(p,S.detail)).map(p=>p.ellipse?`<ellipse cx="${p.x*s}" cy="${p.z*s}" rx="${p.w*s/2}" ry="${p.d*s/2}" fill="${ink}"/>`:rectEl((p.x-p.w/2)*s,(p.z-p.d/2)*s,p.w*s,p.d*s)).join('')
 }
 else if(k==='grid'){
 content=`<path d="M${-t} 0H${t}" stroke-dasharray="14 5 2 5" stroke="${selected?color:'#6e7c86'}"/><g transform="translate(${-t-10} 0)rotate(${-r})"><circle r="10" fill="${ink}"/>${text(0,4,e.label)}</g>`
 }else if(k==='dim'){transform='';content=dimension(a,b,S.format(len(e)),false,0,color,arrowStyle)}
 else if(k==='room'){
  const cs=S.colorScheme?.mode==='Habitaciones'
  const fill=cs?S.colorScheme.palette[e.id%S.colorScheme.palette.length]+'44':'none'
  if(e.poly?.length>=3){
   transform=''
   const pts=e.poly.map(p=>screen(p)),cx=pts.reduce((u,p)=>u+p[0],0)/pts.length,cy=pts.reduce((u,p)=>u+p[1],0)/pts.length
   content=(cs?`<polygon points="${pts.map(p=>p.join(',')).join(' ')}" fill="${fill}" stroke="none"/>`:'')+(e.tags?.[S.view]?'':`<g transform="translate(${cx} ${cy})" style="paint-order:stroke;stroke-width:3px">${text(0,-3,e.label,12)}${text(0,12,num(areaOf(e))+' m²',10)}</g>`)
  }else content=(cs?`<rect x="${-t}" y="${-h}" width="${L}" height="${w}" fill="${fill}" stroke="none"/>`:'')+(e.tags?.[S.view]?'':`<g transform="translate(0 ${h*.59})" style="paint-order:stroke;stroke-width:3px">${text(0,-3,e.label,12)}${text(0,12,num(areaOf(e))+' m²',10)}</g>`)
 }
 else if(k==='text')content=text(0,0,e.label,13)
 else if(rect){
  const pitched=k==='roof'?renderRoofPlan2D(e,t,h,L,w,s,color,selected,ink):null
  if(e.occt?.recipe?.op==='pitch'){
   const paths=pts=>'M'+pts.map(([x,z])=>[x*s,z*s].join(' ')).join('L')+'Z'
   const masks=e.occt.recipe.holes.map(paths).join('')
   const outline=paths(e.occt.recipe.ring)+masks
   content=`<defs><clipPath id="pitch-${e.id}"><path d="${outline}" clip-rule="evenodd"/></clipPath></defs><path d="${outline}" fill="${selected?ink:'transparent'}" fill-rule="evenodd"/><g clip-path="url(#pitch-${e.id})">${e.occt.facets.map(f=>'<path d="'+paths(f.top)+'"/>').join('')}</g>`
  }
  else if(pitched)content=pitched
  else if(k==='mass'){
   content=rectEl(-t,-h,L,w,selected?ink:'#339af022')+`<path d="M${-t} ${-h}L${t} ${h}M${t} ${-h}L${-t} ${h}" stroke="#1971c2" stroke-dasharray="5 3" stroke-width=".8"/>`
  }else if(k==='subdivide'){
   content=rectEl(-t,-h,L,w,selected?ink:'#f1e9d244')+`<rect x="${-t}" y="${-h}" width="${L}" height="${w}" fill="none" stroke="${color}" stroke-dasharray="6 3"/>`
  }else if(k==='decal'){
   content=rectEl(-t,-h,L,w,selected?ink:'#fff3bf88')+`<path d="M${-t} ${-h}L${t} ${h}M${t} ${-h}L${-t} ${h}" stroke="#e67700" stroke-width=".8"/>${text(0,4,e.label||'IMG',9.5)}`
  }else if(e.poly?.length>=3){
   transform=''
   const pts=e.poly.map(p=>screen(p).join(',')).join(' ')
   const fill=selected?'#164bd522':k==='pool'?'#dceff5':(S.detail==='Alto'&&k==='floor'?hatchUrlForMat(e.mat)||'transparent':'transparent')
   content=`<polygon points="${pts}" fill="${fill}"/>`
  }else content=rectEl(-t,-h,L,w,selected?'#164bd522':k==='pool'?'#dceff5':'transparent')
  if(!selected&&S.hover!==e.id)stroke=.5
 }else if(k==='wall'&&e.curve&&e.b){
  transform=''
  const {samples}=sampleWallCurve(e,Math.max(16,e.curve.segs||28)),hw=e.w/2
  const outer=samples.map(sp=>screen([sp.pt[0]+sp.normal[0]*hw,sp.pt[1]+sp.normal[1]*hw]))
  const inner=samples.slice().reverse().map(sp=>screen([sp.pt[0]-sp.normal[0]*hw,sp.pt[1]-sp.normal[1]*hw]))
  const pts=[...outer,...inner].map(p=>p.map(v=>v.toFixed(1)).join(',')).join(' ')
  const wallFill=selected?'#164bd538':(S.detail!=='Bajo'?hatchUrlForMat(e.mat)||'#d3d6d9':'#d3d6d9')
  let bands=''
  if(e.layers?.length&&S.detail!=='Bajo'){
   let zc=-hw
   for(const layer of e.layers){
    if(!layer.t)continue
    const oL=samples.map(sp=>screen([sp.pt[0]+sp.normal[0]*(zc+layer.t),sp.pt[1]+sp.normal[1]*(zc+layer.t)]))
    const iL=samples.slice().reverse().map(sp=>screen([sp.pt[0]+sp.normal[0]*zc,sp.pt[1]+sp.normal[1]*zc]))
    bands+=`<polygon points="${[...oL,...iL].map(p=>p.map(v=>v.toFixed(1)).join(',')).join(' ')}" fill="${selected?'#164bd530':hatchUrlForMat(layer.mat)||esc(d.colors[layer.mat]||'#d3d6d9')}" stroke="#5a6066" stroke-width=".45"/>`
    zc+=layer.t
   }
  }
  const strokeW=S.thin?.9:1.6
  content=`<polygon points="${pts}" fill="${wallFill}" stroke="none"/>${bands}<polygon points="${pts}" fill="none" stroke="${selected?'#164bd5':color}" stroke-width="${selected?2.1:strokeW}" stroke-linejoin="round"/>`
  stroke=0
 }else if(k==='wall'){
  const m=wallMiters.get(e.id)
  const uncleaned=!m||m.uncleaned
  const inChain=!!S.hoverChain?.includes(e.id)
  if(uncleaned){
   const wallFill=selected?f:(S.detail!=='Bajo'?hatchUrlForMat(e.mat)||f:f)
   content=rectEl(-t,-h,L,w,wallFill)
   if(e.layers&&S.detail!=='Bajo'){
    let pos=-h
    for(const layer of e.layers){if(!layer.t)continue;content+=rectEl(-t,pos,L,layer.t*s,selected?ink:hatchUrlForMat(layer.mat)||esc(d.colors[layer.mat]||f));pos+=layer.t*s}
   }else if(S.detail==='Alto')content+=path(`M${-t} ${-h*.56}h${L}M${-t} ${h*.56}h${L}`)
   if(!objSt&&!customSt)stroke=S.thin?.9:1.55
  }else{
   transform=''
   const polyPts=[m.leftA,m.leftB,m.rightB,m.rightA].map(p=>screen(p).map(v=>v.toFixed(1)).join(',')).join(' ')
   const hi=selected||S.hover===e.id||inChain
   // Visual highlight uses full mitered polygon; pointer hit-area stays inside [a..b] inset slightly at T-ends so T-joining walls never steal clicks from the continuous host wall!
   const trimA=m.joinedA&&!m.isLA?Math.min(len(e)*.2,e.w*.8):0
   const trimB=m.joinedB&&!m.isLB?Math.min(len(e)*.2,e.w*.8):0
   const hA=screen([e.a[0]+m.u[0]*trimA,e.a[1]+m.u[1]*trimA]),hB=screen([e.b[0]-m.u[0]*trimB,e.b[1]-m.u[1]*trimB])
   content=`<polygon points="${polyPts}" fill="${selected?'#164bd538':hi?'#118cef26':'transparent'}" stroke="${selected?'#164bd5':hi?'#118cef':'none'}" stroke-width="${selected?2.1:hi?1.8:0}" stroke-linejoin="miter" pointer-events="none"/><line x1="${hA[0].toFixed(1)}" y1="${hA[1].toFixed(1)}" x2="${hB[0].toFixed(1)}" y2="${hB[1].toFixed(1)}" stroke="transparent" stroke-width="${Math.max(8,e.w*s).toFixed(1)}"/>`
   stroke=0
  }
 }else if(k==='glass'){
  if(isComplexCurtainWall(e)){
   const res=renderComplexCurtainPlan2D(e,screen,s,t,h,L,w,color,ink)
   if(res.worldSpace){transform='';stroke=0}
   content=res.svg
  }else{
   content=rectEl(-t,-h,L,w,ink)+path(`M${-t} 0H${t}`)
   let n=Math.max(1,Math.min(180,e.panels||Math.round(len(e)/1.26)))
   for(let i=0;i<=n;i++)content+=rectEl(-t+L*i/n-1.6,-h-.5,3.2,w+1,'#646b70')
  }
 }else if(e.host){
 const parentW=get(d,e.host)
 const extraHosted=d.items.filter(wl=>wl.wallHost===e.host&&wl.autoCutOpenings!==false).reduce((mx,wl)=>Math.max(mx,wl.w),0)
 let j=((parentW?.w||.2)/2+extraHosted)*s+2.2
 content=`<rect x="${-t}" y="${-j}" width="${L}" height="${2*j}" fill="var(--paper)" stroke="none"/>`+path(`M${-t} ${-j}v${2*j}M${t} ${-j}v${2*j}`)
 if(k==='door'){
  const leafT=Math.max(2.6,Math.min(4.5,L*.055))
  content+=`<g transform="scale(${e.flip?-1:1} ${e.flipFace?-1:1})"><path d="M${-t} ${-j}V${-L-j}A${L} ${L} 0 0 1 ${t} ${-j}Z" fill="transparent" stroke="none"/>${rectEl(-t,-j-1.5,3,3,'#495057')}${rectEl(t-3,-j-1.5,3,3,'#495057')}${rectEl(-t,-L-j,leafT,L,selected?ink:'#ffffff')}<path d="M${t} ${-j}A${L} ${L} 0 0 0 ${-t+leafT} ${-L-j}" stroke-width=".8" opacity=".82"/></g>`
 }
 if(k==='window'){
  const fCol=selected?color:'#495057'
  content+=`<g transform="scale(1 ${e.flipFace?-1:1})"><rect x="${-t}" y="${-j*.82}" width="${L}" height="${j*1.64}" fill="var(--paper)" stroke="${fCol}" stroke-width=".7"/>${rectEl(-t,-j*.35,L,j*.7,'#e7f5ff')}<path d="M${-t} 0H${t}M${-t+3} ${-j*.35}v${j*.7}M${t-3} ${-j*.35}v${j*.7}M0 ${-j*.35}v${j*.7}" stroke="${color}" stroke-width=".85"/>${e.flipFace?`<path d="M${-t} ${j*.9}H${t}" stroke-dasharray="3 2" stroke-width=".7"/>`:''}</g>`
 }
 }else if(k==='footing'){
 content=`<rect x="${-h}" y="${-h}" width="${w}" height="${w}" fill="${selected?ink:'none'}" stroke-dasharray="5 3"/><path d="M${-h} ${-h}L${h} ${h}M${h} ${-h}L${-h} ${h}" opacity=".45"/>`+rectEl(-h*.38,-h*.38,w*.38,w*.38,'#868e96')
 }else if(k==='basewall'){
 content=`<rect x="${-t}" y="${-h}" width="${L}" height="${w}" fill="none" stroke-dasharray="5 3"/>`+rectEl(-t,-h*.45,L,w*.45,selected?ink:'#ced4da')
 }else if(k==='slabEdge'){
 content=rectEl(-t,-h,L,w,selected?ink:'none')+`<path d="M${-t} ${h*.4}H${t}" stroke-dasharray="5 3"/>`
 }else if(k==='ramp'){
 const pct=Math.round((e.h/Math.max(.1,len(e)))*100)
 content=rectEl(-t,-h,L,w,selected?ink:'var(--paper)')+`<path d="M${-t*.75} 0H${t*.75}M${t*.75-7} -5L${t*.75} 0L${t*.75-7} 5" stroke="${color}" stroke-width="1.2"/>${text(0,-5,'SUBE '+pct+'%',9.5)}`
 }else if(k==='gutter'){
 content=rectEl(-t,-h,L,w,selected?ink:'#e9ecef')+path(`M${-t} 0H${t}`)
 }else if(k==='tray'){
 let rungs='';const step=Math.max(8,Math.min(18,L/6))
 for(let px=-t+step/2;px<t;px+=step)rungs+=`M${px} ${-h}V${h}`
 content=rectEl(-t,-h,L,w,selected?ink:'none')+`<path d="${rungs}" stroke-width=".85"/>`
 }else if(k==='steelCut'){
 content=`<path d="M-8 -8L8 8M8 -8L-8 8" stroke="#e03131" stroke-width="2"/><circle r="7" fill="none" stroke="#e03131" stroke-dasharray="3 2"/>`
 }else if(['sweep','revealWall','fascia','soffit','part'].includes(k)){
 if((k==='sweep'||k==='revealWall')&&e.sweepPath3D?.length>=2){
  transform=''
  const pts=e.sweepPath3D.map(p=>screen([p[0],p[2]]).map(v=>v.toFixed(1)).join(',')).join(' ')
  content=`<polyline points="${pts}" fill="none" stroke="${selected?'#164bd5':k==='revealWall'?'#e8590c':'#495057'}" stroke-width="${Math.max(2,Math.min(7,(e.w||.2)*s*.5)).toFixed(1)}" ${k==='revealWall'?'stroke-dasharray="5 3"':''}/>`
  stroke=0
 }else content=rectEl(-t,-h,L,w,selected?ink:k==='revealWall'?'#495057':'#e9ecef')+(k==='soffit'?`<path d="M${-t} 0H${t}" stroke-dasharray="4 3"/>`:'')
 }else if(k==='tree')content=`<circle r="${t}" stroke-dasharray="2 2"/><circle r="3"/>`+Array.from({length:11},(_,i)=>`<ellipse rx="${t*.5}" ry="${t*.24}" cx="${t*.48}" transform="rotate(${i*32.72})" opacity=".45"/>`).join('')
 else if(k==='pipePlace'||k==='placeholder')content=`<path d="M${-t} 0H${t}" stroke="${selected?color:'#3275a4'}" stroke-width="2" stroke-dasharray="10 3"/><path d="M${-t} 0H${t}" stroke="transparent" stroke-width="8"/>`
 else if(['line','detail','ref','cable'].includes(k)){
  const rep=k==='detail'&&e.repeatDetail?renderRepeatingDetail2D(e,s,color):null
  content=rep||`<path d="M${-t} 0h${L}" stroke="${k==='ref'?'#379867':color}" stroke-dasharray="${k==='ref'?'14 4':'none'}"/>`
 }
 else if(k==='sofa'||k==='table'){
 content=rectEl(-t,-.45*s,L,.9*s)
 if(k==='sofa')content+=rectEl(-t,-.45*s,L,.2*s)+path(`M0 ${-.25*s}v${.7*s}`)
 }else{
 content=k==='stairs'?renderComplexStairPlan2D(e,t,h,L,w,s,color,ink):rectEl(-t,-h,L,w,k==='column'?'#65696a':ink)
 }
 const tag=e.tags?.[S.view]
 if(tag){
 const label=k==='room'?e.label+'  ·  '+num(areaOf(e))+' m²':tag.mode==='materialTag'?e.mat:tag.mode==='multiTag'?e.type:e.mark||String(e.id)
 const tx=tag.leader?(tag.customPos?s*tag.dx:Math.max(28,s*tag.dx)):0,ty=tag.leader?(tag.customPos?s*tag.dz:Math.min(-24,s*tag.dz)):0
 const width=Math.max(26,String(label).length*6.2+12)
 const elbowX=tx+(tx>=0?-width/2-8:width/2+8)
 const leaderPath=tag.leader?`<path d="M0 0L${elbowX} ${ty}L${tx} ${ty}"/><circle r="1.7" fill="${color}"/>`:''
 tags.push(`<g data-id="${e.id}" data-tagdrag="${e.id}" style="cursor:move" transform="translate(${x} ${y})" stroke="${color}" fill="none">${leaderPath}<rect x="${tx-width/2}" y="${ty-10}" width="${width}" height="20" rx="4" fill="${ink}"/>${text(tx,ty+4,label)}</g>`)
 }
 if(e.bars&&(S.style==='Rayos X'||S.view.startsWith('s')||selected)){
 const {bars,rad}=reinforcement(d,e)
 content+=bars.map(({a,b,axis})=>{
 const style=`stroke="${axis?'#a44729':'#145284'}" stroke-width="${Math.max(.7,rad*2*s)}"`
 return a[0]===b[0]&&a[2]===b[2]?`<circle cx="${a[0]*s}" cy="${a[2]*s}" r="${Math.max(.6,rad*s)}" ${style}/>`:`<path d="M${a[0]*s} ${a[2]*s}L${b[0]*s} ${b[2]*s}" ${style}/>`
 }).join('')
 }
 const rendered=`<g data-id="${e.id}" transform="${transform}" fill="none" stroke="${color}" stroke-width="${selected?1.8:stroke}"${extraStyle}>${content}${!rect&&e.b&&k!=='dim'&&k!=='pathTravel'&&k!=='wall'?`<path d="M${-t} 0h${L}" stroke="transparent" stroke-width="8"/>`:''}</g>`
 if(k==='floor'||k==='site'){ground.push(rendered);return ''}
 return rendered
 }).join('')
 let wires=''
 for(const c of d.circuits||[]){
 if(![c.panel,...c.ids].some(id=>S.ids.includes(id)))continue
 const points=[c.panel,...c.ids].map(id=>arr.find(e=>e.id===id)).filter(Boolean)
 if(points.length>=2)wires+=`<polyline data-circuit="${c.id}" fill="none" stroke="#1a75a9" stroke-dasharray="6 4" stroke-width="1.4" points="${points.map(e=>screen(e.a).join(',')).join(' ')}" pointer-events="none"/>`
 }
 if(S.showIssuePins!==false&&d.issues?.length){
  for(const is of d.issues)if((is.l??0)===l){
   const [ix,iy]=screen(is.p||[0,0]),col=is.status==='Cerrada'?'#2f9e44':is.status==='En curso'?'#1c7ed6':'#f08c00'
   wires+=`<g transform="translate(${ix} ${iy})" pointer-events="none"><circle r="8" fill="${col}" stroke="white" stroke-width="1.5"/><text y="3.5" font-size="9" font-weight="700" text-anchor="middle" fill="white">${is.id}</text></g>`
  }
 }
 // Underlay level halftone pass (Revit Underlay)
 let underlayPass=''
 const ulDash=patDash(d.extraSettings?.halftone?.underlayPat||'Discontinua')||'4 3'
 if(S.underlay!=null&&S.underlay!==l&&d.levels[S.underlay]){
  for(const e of d.items){
   if(e.l!==S.underlay||!['wall','glass','column'].includes(e.k)||!e.b)continue
   const a=screen(e.a),b=screen(e.b),x=(a[0]+b[0])/2,y=(a[1]+b[1])/2,r=angle(e)*180/Math.PI,L=len(e)*s,w=e.w*s
   underlayPass+=`<rect data-id="${e.id}" transform="translate(${x} ${y})rotate(${r})" x="${-L/2}" y="${-w/2}" width="${L}" height="${w}" fill="none" stroke="#868e96" stroke-width=".9" stroke-dasharray="${ulDash}" opacity="${htAlpha}"/>`
  }
 }
 // Revit-style 2-Pass Exact Miter Wall Union:
 // Pass 1 draws double-width outer perimeter strokes around every mitered wall polygon;
 // Pass 2 paints opaque mitered wall fills + clipped compound layers right ON TOP,
 // automatically erasing ALL crossing interior corner/T-junction/X-crossing seams with zero artifacts!
 let wallOutlinePass='',wallFillPass='',wallLayerPass=''
 const priorityLayerQueue=[]
 for(const e of levelWalls){
  const m=wallMiters.get(e.id)
  if(!m||m.uncleaned)continue
  const polyPts=[m.leftA,m.leftB,m.rightB,m.rightA].map(p=>screen(p).map(v=>v.toFixed(1)).join(',')).join(' ')
  const objSt=d.objectStyles?.wall
  const visOv=S.visual?.(e),ovCol=typeof visOv==='object'?visOv?.color:visOv
  const phaseRemoved=d.phases&&['removed','temporary'].includes(stateOf(d,e,S.phase))
  const lw=e.linework?.[S.view]
  const customSt=lw?customLWs.find(cs=>cs.name===lw):null
  const col=phaseRemoved?'#c32924':customSt?.color||ovCol||objSt?.color||'currentColor'
  const baseW=S.thin?.9:customSt?lwPx(customSt.weight):objSt?lwPx(objSt.cut):1.55
  let opAttr=''
  if(lw==='Líneas invisibles')opAttr=' opacity="0.06"'
  else if(S.isolateAnnotations)opAttr=' opacity="0.22"'
  else if(typeof visOv==='object'&&visOv?.halftone)opAttr=` opacity="${htAlpha}"`
  else if(d.worksharing?.enabled&&d.worksharing.grayInactive&&e.workset&&e.workset!==d.worksharing.active)opAttr=` opacity="${htAlpha}"`
  else if(d.designOptions?.active&&d.designOptions.active!=='Modelo principal'&&(e.designOption||'Modelo principal')!==d.designOptions.active)opAttr=` opacity="${htAlpha}"`
  wallOutlinePass+=`<polygon points="${polyPts}" fill="none" stroke="${col}" stroke-width="${(baseW*2.05).toFixed(2)}" stroke-linejoin="miter" stroke-miterlimit="4" pointer-events="none"${opAttr}/>`
  const fill=phaseRemoved?'#ffd8d4':(S.detail!=='Bajo'?hatchUrlForMat(e.mat)||'#d3d6d9':'#d3d6d9')
  wallFillPass+=`<polygon points="${polyPts}" fill="${fill}" stroke="none" pointer-events="none"${opAttr}/>`
  if((e.layers&&S.detail!=='Bajo')||S.detail==='Alto'){
   if(e.layers&&S.detail!=='Bajo'){
    // Phase IV Revit 2026/2027 Layer Priority (1-5) + Core Boundary T/L Cleanup!
    const solved=solveCompoundWallLayerPolygons(e,levelWalls,m)
    if(solved){
     for(const r of layerReturns(e,arr.filter(o=>o.host===e.id),m)){
      const path=r.poly.map(p=>screen(p).map(n=>n.toFixed(2)).join(',')).join(' ')
      const fill=hatchUrlForMat(r.layer.mat)||esc(d.colors[r.layer.mat]||'#e5e5e5')
      priorityLayerQueue.push({zOrder:999,svg:`<polygon data-wrap="${e.id}" points="${path}" pointer-events="none" fill="${fill}" stroke="#5a6066" stroke-width=".45"/>`})
     }
     for(const sl of solved){
      const lPts=sl.poly.map(p=>screen(p).map(v=>v.toFixed(1)).join(',')).join(' ')
      const prio=effectivePriority(sl.layer),core=isCoreLayer(sl.layer)
      // Sort key: higher priority (lower number 1..5) and Core layers draw LAST (on top), cutting through lower-priority layers cleanly!
      const zOrder=(core?100:0)+(10-prio)
      const lFill=hatchUrlForMat(sl.layer.mat)||esc(d.colors[sl.layer.mat]||'#d3d6d9')
      const [pA0,pB0,pB1,pA1]=sl.poly.map(screen)
      const sideLines=`<line x1="${pA0[0].toFixed(1)}" y1="${pA0[1].toFixed(1)}" x2="${pB0[0].toFixed(1)}" y2="${pB0[1].toFixed(1)}" stroke="#5a6066" stroke-width=".45"/><line x1="${pA1[0].toFixed(1)}" y1="${pA1[1].toFixed(1)}" x2="${pB1[0].toFixed(1)}" y2="${pB1[1].toFixed(1)}" stroke="#5a6066" stroke-width=".45"/>`
      const endSeamA=sl.hideSeamA?'':`<line x1="${pA0[0].toFixed(1)}" y1="${pA0[1].toFixed(1)}" x2="${pA1[0].toFixed(1)}" y2="${pA1[1].toFixed(1)}" stroke="#5a6066" stroke-width=".45"/>`
      const endSeamB=sl.hideSeamB?'':`<line x1="${pB0[0].toFixed(1)}" y1="${pB0[1].toFixed(1)}" x2="${pB1[0].toFixed(1)}" y2="${pB1[1].toFixed(1)}" stroke="#5a6066" stroke-width=".45"/>`
      priorityLayerQueue.push({zOrder,svg:`<g pointer-events="none"${opAttr}><polygon points="${lPts}" fill="${lFill}" stroke="none"/>${sideLines}${endSeamA}${endSeamB}</g>`})
     }
    }
   }else if(S.detail==='Alto'){
    const cid='wc_'+e.id
    wallClips.push(`<clipPath id="${cid}"><polygon points="${polyPts}"/></clipPath>`)
    const a=screen(e.a),b=screen(e.b),x=(a[0]+b[0])/2,y=(a[1]+b[1])/2,r=angle(e)*180/Math.PI,L=len(e)*s,w=e.w*s,h=w/2
    const x0=m.joinedA?-L/2+w*.45:-L/2,x1=m.joinedB?L/2-w*.45:L/2
    if(x1>x0+2)wallLayerPass+=`<g clip-path="url(#${cid})" pointer-events="none"${opAttr}><g transform="translate(${x} ${y})rotate(${r})"><path d="M${x0} ${-h*.56}H${x1}M${x0} ${h*.56}H${x1}" stroke="#6c757d" stroke-width=".5" fill="none" opacity=".7"/></g></g>`
   }
  }
 }
 priorityLayerQueue.sort((a,b)=>a.zOrder-b.zOrder)
 wallLayerPass=priorityLayerQueue.map(x=>x.svg).join('')+wallLayerPass
 const markers=!S.printingSet&&!d.views?.[S.view]?.drafting&&!d.views?.[S.view]?.legend?renderPlanViewMarkers(d,S,map):''
 const topoPass=arr.filter(e=>(e.k==='site'||e.k==='floor')&&e.topoPoints?.length>=3).map(e=>renderTopoContours2D(e,screen,s,'#6b4e2e')).join('')
 const customPatDefs=(d.customPatterns||[]).map(cp=>patToSVGPatternDef(cp).svg).join('')
 return svgHatchDefs().replace('</defs>',customPatDefs+rcpDefs()+wallClips.join('')+'</defs>')+underlayPass+ground.join('')+wallOutlinePass+wallFillPass+wallLayerPass+result+topoPass+wires+markers+tags.join('')
}
export function cube(yaw,tilt){return renderViewCube26(yaw,tilt)}
