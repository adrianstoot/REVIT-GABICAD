// Phase VI: Executive Construction Documentation Engine — Official Revit Keynote (.txt) Database & Legend,
// Real AutoCAD/Revit .pat Hatch Pattern Parser -> Vector SVG Patterns, Repeating Detail Components,
// Plan Regions with Independent View Range, Titleblock Auto-Revision Schedule & Pure 1:1 Vector PDF 1.4 Exporter!
import {drawingProjection,projectedBase} from './paper-projection.js'
import {denominator,linePens} from './pen-table.js'
import {esc,num} from './plan.js'
import {len,angle,bounds,annotation,height,kinds} from './model.js'
import {papers,dimensions,sheetKeys} from './sheet-data.js'
import {planPanels,doorPlan,layerReturns} from './wall-apertures.js'
import {computeLevelWallMiters} from './wall-joins.js'
import {solveCompoundWallLayerPolygons,isCoreLayer} from './layer-joins.js'
import {stepCount,stairPolygon} from './stair-layout.js'
import {paperTable,issuedPlan,marksPDF} from './paper-marks.js'
import {along} from './model.js'

// ============================================================================
// 1. OFFICIAL AUTODESK REVIT KEYNOTE (.txt) DATABASE (TAB-DELIMITED CSI / CTE)
// ============================================================================
export const DEFAULT_KEYNOTES_TXT=`03 00 00\tHORMIGÓN\t
03 30 00\tHormigón armado HA-25/B/20/IIa in situ\t03 00 00
03 41 00\tForjado prefabricado alveolar pretensado\t03 00 00
04 00 00\tFÁBRICA Y ALBAÑILERÍA\t
04 21 13\tFábrica de ladrillo cerámico cara vista 11,5 cm\t04 00 00
04 22 00\tBloque de hormigón acústico 19 cm\t04 00 00
05 00 00\tESTRUCTURA METÁLICA\t
05 12 00\tAcero laminado S275JR perfiles IPE/HEB\t05 00 00
07 00 00\tAISLAMIENTO E IMPERMEABILIZACIÓN\t
07 21 00\tAislamiento térmico lana mineral 80 mm (λ=0,035)\t07 00 00
07 54 00\tLámina impermeabilizante TPO 1,5 mm\t07 00 00
08 00 00\tCARPINTERÍA Y VIDRIO\t
08 44 13\tMuro cortina de aluminio RPT doble acristalamiento\t08 00 00
08 80 00\tVidrio laminar de seguridad 6+6/16/4+4 bajo emisivo\t08 00 00
09 00 00\tACABADOS\t
09 29 00\tTrasdosado placa de yeso laminado 15 mm\t09 00 00
09 30 13\tRevestimiento cerámico Trencadís azul cobalto\t09 00 00
22 00 00\tFONTANERÍA Y SANEAMIENTO\t
22 11 16\tTubería de cobre calorifugada ACS/AFS\t22 00 00
23 00 00\tCLIMATIZACIÓN HVAC\t
23 31 13\tConducto rectangular de chapa galvanizada aislado\t23 00 00
26 00 00\tELECTRICIDAD E ILUMINACIÓN\t
26 51 00\tLuminaria LED arquitectónica 4000K CRI>90\t26 00 00`

export function parseRevitKeynotesTxt(raw){
 const rows=[]
 for(const line of String(raw||'').split(/\r?\n/)){
  const t=line.trim()
  if(!t||t.startsWith('#')||t.startsWith('//'))continue
  const cols=t.split('\t').map(s=>s.trim())
  if(cols.length>=2&&cols[0])rows.push({code:cols[0],text:cols[1],parent:cols[2]||''})
 }
 return rows
}

export function exportRevitKeynotesTxt(rows){
 return (rows||[]).map(r=>`${r.code}\t${r.text}\t${r.parent||''}`).join('\r\n')
}

export function keynoteLegendRows(d){
 const db=d.keynotesDB?.length?d.keynotesDB:parseRevitKeynotesTxt(DEFAULT_KEYNOTES_TXT)
 const byCode=new Map(db.map(r=>[r.code,r]))
 const used=new Map()
 for(const e of d.items){
  const code=e.keynoteCode||(e.k==='keynote'&&e.label?String(e.label).split(' ')[0]:null)
  if(code&&!used.has(code)){
   const rec=byCode.get(code)
   used.set(code,{code,text:rec?.text||e.label||code,count:1})
  }else if(code)used.get(code).count++
 }
 return [...used.values()].sort((a,b)=>a.code.localeCompare(b.code))
}

// ============================================================================
// 2. REAL AUTOCAD / AUTODESK REVIT .PAT HATCH PATTERN PARSER -> VECTOR SVG!
// ============================================================================
export const SAMPLE_PAT_FILE=`*AR-B816C, Bloque hormigón 200x400 con junta
0, 0,0, 0,0.20
90, 0,0, 0.20,0.40, 0.20,-0.20
*ANSI31_CUSTOM, Rayado diagonal normativo 45°
45, 0,0, 0,0.125
*CROSS_ISO, Cuadrícula ortogonal 45°/-45°
45, 0,0, 0,0.18
135, 0,0, 0,0.18`

export function parsePATFile(rawText){
 const patterns=[]
 let cur=null
 for(const rawLine of String(rawText||'').split(/\r?\n/)){
  const line=rawLine.split(';')[0].trim()
  if(!line)continue
  if(line.startsWith('*')){
   const comma=line.indexOf(',')
   const name=(comma>0?line.slice(1,comma):line.slice(1)).trim()
   const desc=comma>0?line.slice(comma+1).trim():''
   cur={name,desc,lines:[]}
   patterns.push(cur)
  }else if(cur){
   const nums=line.split(',').map(s=>Number(s.trim())).filter(Number.isFinite)
   if(nums.length>=5){
    cur.lines.push({angle:nums[0],x0:nums[1],y0:nums[2],dx:nums[3],dy:nums[4],dashes:nums.slice(5)})
   }
  }
 }
 return patterns.filter(p=>p.lines.length>0)
}

export function patToSVGPatternDef(pat,color='#495057'){
 const id='pat_'+pat.name.replace(/[^a-zA-Z0-9_-]/g,'_')
 const size=24
 let inner=''
 for(const l of pat.lines){
  const dy=Math.max(4,Math.min(20,Math.abs(l.dy)*40||8))
  const dash=l.dashes?.length?` stroke-dasharray="${l.dashes.map(d=>Math.max(1,Math.abs(d)*30).toFixed(1)).join(' ')}"`:''
  inner+=`<g transform="rotate(${-l.angle} ${size/2} ${size/2})">`
  for(let y=-size;y<=size*2;y+=dy){
   inner+=`<line x1="${-size}" y1="${y.toFixed(1)}" x2="${size*2}" y2="${y.toFixed(1)}" stroke="${color}" stroke-width=".75"${dash}/>`
  }
  inner+=`</g>`
 }
 return {id,svg:`<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse">${inner}</pattern>`}
}

// ============================================================================
// 3. REPEATING DETAIL COMPONENTS & TITLEBLOCK REVISION TABLE
// ============================================================================
export const REPEATING_DETAILS={
 'Ladrillo en sección':{pitch:.075,w:.115,h:.055,fill:'#c97a63'},
 'Bloque hormigón':{pitch:.21,w:.19,h:.19,fill:'#adb5bd'},
 'Vigueta metálica IPE':{pitch:.60,w:.14,h:.18,fill:'#495057'},
 'Aislamiento rígido':{pitch:.25,w:.08,h:.22,fill:'#f5e08e'},
 'Adoquín pavimento':{pitch:.12,w:.10,h:.08,fill:'#ced4da'}
}

export function renderRepeatingDetail2D(e,s,color){
 const cfg=REPEATING_DETAILS[e.repeatDetail]
 if(!cfg||!e.b)return null
 const L=len(e)*s,pitch=Math.max(5,cfg.pitch*s),bw=Math.max(4,cfg.w*s),bh=Math.max(3,cfg.h*s)
 const count=Math.min(180,Math.max(1,Math.floor(L/pitch)))
 let out=''
 for(let i=0;i<count;i++){
  const x=-L/2+(i+.5)*pitch
  out+=`<rect x="${(x-bh*.45).toFixed(1)}" y="${(-bw/2).toFixed(1)}" width="${(bh*.9).toFixed(1)}" height="${bw.toFixed(1)}" fill="${cfg.fill}" stroke="${color}" stroke-width=".75"/>`
  if(e.repeatDetail.includes('Ladrillo')||e.repeatDetail.includes('Bloque')){
   out+=`<line x1="${(x-bh*.45).toFixed(1)}" y1="${(-bw/2).toFixed(1)}" x2="${(x+bh*.45).toFixed(1)}" y2="${(bw/2).toFixed(1)}" stroke="${color}" stroke-width=".45" opacity=".6"/>`
  }
 }
 return out
}

// Render synced Autodesk Revit Titleblock Revision Table (A1/A2/A3 Sheet!)
export function renderTitleblockRevisionTable(d,x,y,w){
 const revs=(d.revisions||[]).slice(-5)
 const rowH=13
 const rows=revs.length?revs:[{seq:1,date:new Date().toISOString().slice(0,10),desc:'Emisión inicial de proyecto',issued:false}]
 let out=`<g class="titleblockRevs"><rect x="${x}" y="${y}" width="${w}" height="${rowH*(rows.length+1)}" fill="#ffffff" stroke="#1c2329" stroke-width=".8"/>`
 out+=`<rect x="${x}" y="${y}" width="${w}" height="${rowH}" fill="#eef2f6" stroke="#1c2329" stroke-width=".6"/>`
 out+=`<text x="${x+4}" y="${y+9.5}" font-size="7.5" font-weight="700" fill="#1c2329">REV.</text><text x="${x+28}" y="${y+9.5}" font-size="7.5" font-weight="700" fill="#1c2329">FECHA</text><text x="${x+82}" y="${y+9.5}" font-size="7.5" font-weight="700" fill="#1c2329">DESCRIPCIÓN DE REVISIÓN</text>`
 rows.forEach((r,i)=>{
  const ry=y+rowH*(i+1)
  out+=`<line x1="${x}" y1="${ry}" x2="${x+w}" y2="${ry}" stroke="#adb5bd" stroke-width=".5"/>`
  out+=`<text x="${x+6}" y="${ry+9.5}" font-size="7.5" fill="#1c2329">${esc(r.seq??i+1)}</text>`
  out+=`<text x="${x+28}" y="${ry+9.5}" font-size="7.5" fill="#1c2329">${esc(r.date||'')}</text>`
  out+=`<text x="${x+82}" y="${ry+9.5}" font-size="7.5" fill="#1c2329">${esc(String(r.desc||'').slice(0,36))}</text>`
 })
 return out+'</g>'
}

// ============================================================================
// 4. TRUE 1:1 PURE VECTOR MULTI-PAGE SHEET SET PDF 1.4 EXPORTER (ISO A0-A4!)
// ============================================================================
const MM2PT=72/25.4
function pdfEsc(s){
 const codes={'€':128,'–':150,'—':151,'…':133,'’':146,'“':147,'”':148}
 return String(s??'').replace(/[()\\]|[^\x20-\x7e]/g,c=>{
  if('()\\'.includes(c))return '\\'+c
  const n=codes[c]??c.charCodeAt(0)
  return n>=32&&n<=255?'\\'+n.toString(8).padStart(3,'0'):'?'
 })
}

function pdfPrimitives(cmds){
 const rgb=(r,g,b)=>`${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)}`
 const line=(x1,y1,x2,y2,lw=.7,col=[.1,.12,.15],dash='')=>{
  cmds.push(`${dash?`[${dash}] 0 d `:'[] 0 d '}${lw.toFixed(2)} w ${rgb(...col)} RG ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`)
 }
 const rect=(x,y,w,h,lw=.7,strokeCol=[.1,.12,.15],fillCol=null)=>{
  if(fillCol)cmds.push(`${rgb(...fillCol)} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`)
  cmds.push(`[] 0 d ${lw.toFixed(2)} w ${rgb(...strokeCol)} RG ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`)
 }
 const poly=(pts,lw=.9,strokeCol=[.1,.12,.15],fillCol=null)=>{
  if(!pts.length)return
  const path=pts.map((p,i)=>`${p[0].toFixed(2)} ${p[1].toFixed(2)} ${i?'l':'m'}`).join(' ')
  if(fillCol)cmds.push(`[] 0 d ${rgb(...fillCol)} rg ${lw.toFixed(2)} w ${rgb(...strokeCol)} RG ${path} h B`)
  else cmds.push(`[] 0 d ${lw.toFixed(2)} w ${rgb(...strokeCol)} RG ${path} h S`)
 }
 const circle=(cx,cy,r,lw=.6,col=[.1,.12,.15])=>{
  const k=r*0.55228475
  cmds.push(`[] 0 d ${lw.toFixed(2)} w ${rgb(...col)} RG ${(cx+r).toFixed(2)} ${cy.toFixed(2)} m ${(cx+r).toFixed(2)} ${(cy+k).toFixed(2)} ${(cx+k).toFixed(2)} ${(cy+r).toFixed(2)} ${cx.toFixed(2)} ${(cy+r).toFixed(2)} c ${(cx-k).toFixed(2)} ${(cy+r).toFixed(2)} ${(cx-r).toFixed(2)} ${(cy+k).toFixed(2)} ${(cx-r).toFixed(2)} ${cy.toFixed(2)} c ${(cx-r).toFixed(2)} ${(cy-k).toFixed(2)} ${(cx-k).toFixed(2)} ${(cy-r).toFixed(2)} ${cx.toFixed(2)} ${(cy-r).toFixed(2)} c ${(cx+k).toFixed(2)} ${(cy-r).toFixed(2)} ${(cx+r).toFixed(2)} ${(cy-k).toFixed(2)} ${(cx+r).toFixed(2)} ${cy.toFixed(2)} c S`)
 }
 const text=(x,y,str,size=9,col=[.1,.12,.15],bold=false)=>{
  cmds.push(`BT /${bold?'F2':'F1'} ${size} Tf ${rgb(...col)} rg ${x.toFixed(2)} ${y.toFixed(2)} Td (${pdfEsc(str)}) Tj ET`)
 }
 return {line,rect,poly,circle,text}
}

function drawPlanViewportPDF(d,cmds,box,lvl){
 const {line,rect,poly,circle,text}=pdfPrimitives(cmds)
 const items=box.g?.items.slice()||d.items.filter(e=>e.l===lvl||e.k==='grid'||(e.k==='stairs'&&e.l===lvl-1))
 const {a,b}=bounds({...d,items})
 const priority={site:1,floor:2,roof:3,room:4,grid:5,wall:6,door:8,window:8,dim:10,text:11}
 items.sort((a,b)=>(priority[a.k]||7)-(priority[b.k]||7))
 const walls=items.filter(e=>e.k==='wall'&&!e.curve),miters=computeLevelWallMiters(walls)
 const pens=linePens(d,box.den||100),weight=pens[4]*MM2PT
 const spanX=Math.max(4,b[0]-a[0]),spanZ=Math.max(4,b[2]-a[2])
 const sc=box.fac||Math.min((box.w-16)/spanX,(box.h-20)/spanZ)*.9
 const cx=box.g?.cx??(a[0]+b[0])/2,cz=box.g?.cz??(a[2]+b[2])/2
 const ox=box.x+box.w/2,oy=box.y+box.h/2
 const toP=([x,z])=>[ox+(x-cx)*sc,oy-(z-cz)*sc]

 if(box.g){
  const [x,y,w,h]=box.g.clip
  cmds.push('q '+[x,-y-h,w,h].map(n=>(n*MM2PT).toFixed(3)).join(' ')+' re W n')
 }else cmds.push(`q ${box.x.toFixed(2)} ${box.y.toFixed(2)} ${box.w.toFixed(2)} ${box.h.toFixed(2)} re W n`)
 for(const e of items){
  if(!e.a)continue
  if(e.k==='grid'&&e.b){
   const p1=toP(e.a),p2=toP(e.b)
   line(p1[0],p1[1],p2[0],p2[1],.3,[.45,.52,.6],'6 3 1.5 3')
   const label=e.label||''
   if(label.length<5)circle(p1[0],p1[1],6.5,.45,[.2,.35,.55])
   text(p1[0]+(label.length<5?-2.8:4),p1[1]-2.2,label,7,[.2,.35,.55],true)
   continue
  }
  if(e.k==='wall'&&e.b){
   const holes=items.filter(o=>o.host===e.id&&['door','window','opening'].includes(o.k))
   const m=miters.get(e.id)
   const panels=planPanels(e,holes,m).map(p=>p.map(toP))
   for(const panel of panels)poly(panel,weight,[.08,.1,.12],[.86,.88,.90])
   const layers=solveCompoundWallLayerPolygons(e,walls,m)
   if(layers&&panels.length){
    cmds.push('q')
    for(const panel of panels)cmds.push(panel.map(([x,y],i)=>x.toFixed(3)+' '+y.toFixed(3)+(i?' l':' m')).join(' ')+' h')
    cmds.push('W n')
    for(const {layer,poly:p} of layers){
     const core=isCoreLayer(layer),points=p.map(toP)
     poly(points,pens[1]*MM2PT,[.22,.25,.29],core?[.84,.87,.90]:[.97,.97,.94])
     if(core&&box.den<=25){
      const xs=points.map(a=>a[0]),ys=points.map(a=>a[1])
      const low=Math.min(...ys),high=Math.max(...ys)
      cmds.push('q '+points.map(([x,y],i)=>x.toFixed(3)+' '+y.toFixed(3)+(i?' l':' m')).join(' ')+' h W n')
      for(let x=Math.min(...xs)-(high-low);x<=Math.max(...xs);x+=4.5)line(x,low,x+high-low,high,.23,[.38,.42,.49])
      cmds.push('Q')
     }
    }
    cmds.push('Q')
   }
   for(const patch of layerReturns(e,holes,m))poly(patch.poly.map(toP),.4,[.17,.23,.27],[.98,.97,.94])
  }else if(e.k==='dim'&&e.b){
   const [x,y]=toP(e.a),[u,v]=toP(e.b),L=Math.hypot(u-x,v-y)||1
   const nx=(y-v)/L,ny=(u-x)/L
   line(x,y,u,v,.43)
   for(const [a,b] of [[x,y],[u,v]]){
    line(a-nx*4,b-ny*4,a+nx*4,b+ny*4,.43)
    line(a-2.8,b-2.8,a+2.8,b+2.8,.85)
   }
   const label=(e.label||len(e).toFixed(2).replace('.',',')+' m')
   text((x+u)/2-label.length*1.95,(y+v)/2+4,label,8)
  }else if(e.k==='text'||e.k==='tag'){
   const [x,y]=toP(e.a)
   text(x,y,e.label||e.text||'',8)
  }else if(e.k==='glass'&&e.b){
   const p1=toP(e.a),p2=toP(e.b)
   line(p1[0],p1[1],p2[0],p2[1],1.2,[.1,.45,.72])
   const n=Math.max(2,Math.min(60,e.panels||Math.round(len(e)/1.25)))
   for(let i=0;i<=n;i++){
    const t=i/n,mx=p1[0]+(p2[0]-p1[0])*t,my=p1[1]+(p2[1]-p1[1])*t
    rect(mx-1.2,my-1.2,2.4,2.4,.35,[.2,.25,.3],[.35,.4,.45])
   }
  }else if(e.k==='stairs'&&e.b){
   const c1=toP(e.a),c2=toP(e.b)
   const shape=e.stairShape||'Recta'
   if(['En U','En L'].includes(shape)){
    const L=len(e),w=e.w,run=L-w,n=stepCount(e),a=Math.floor(n/2)
    const sign=e.stairTurn==='Izquierda'?-1:1,pt=(x,y)=>toP(along(e,x,y*sign))
    poly(stairPolygon(e).map(toP),.7,[.18,.22,.28],[.96,.97,.98])
    for(let i=0;i<=a;i++)line(...pt(run*i/a,-w/2),...pt(run*i/a,w/2),.4)
    for(let i=0;i<=n-a;i++){
     if(shape==='En U')line(...pt(run*(1-i/(n-a)),w/2+.2),...pt(run*(1-i/(n-a)),w*1.5+.2),.4,[.23,.25,.27],'2 1.5')
     else line(...pt(run,w/2+run*i/a),...pt(L,w/2+run*i/a),.4,[.23,.25,.27],'2 1.5')
    }
    if(shape==='En U')poly([pt(0,w/2),pt(run,w/2),pt(run,w/2+.2),pt(0,w/2+.2)],.5,[.2,.26,.33],[1,1,1])
    line(...pt(0,0),...pt(run+w/2,0),.5,[.2,.4,.6])
   }else if(shape==='Caracol'){
    const r=Math.max(.75,e.w)*sc
    const mc=[(c1[0]+c2[0])/2,(c1[1]+c2[1])/2]
    circle(mc[0],mc[1],r,.8,[.15,.2,.25])
    circle(mc[0],mc[1],Math.max(2,.11*sc),.6,[.15,.2,.25])
    const n=Math.max(8,Math.min(28,Math.ceil(e.h/.175)))
    for(let i=0;i<n;i++){
     const ang=i/n*Math.PI*2
     line(mc[0],mc[1],mc[0]+Math.cos(ang)*r,mc[1]+Math.sin(ang)*r,.45,[.25,.3,.35])
    }
   }else{
    const L=Math.hypot(e.b[0]-e.a[0],e.b[1]-e.a[1])||1
    const ux=(e.b[0]-e.a[0])/L,uz=(e.b[1]-e.a[1])/L,nx=-uz*e.w/2,nz=ux*e.w/2
    poly([
     toP([e.a[0]+nx,e.a[1]+nz]),toP([e.b[0]+nx,e.b[1]+nz]),
     toP([e.b[0]-nx,e.b[1]-nz]),toP([e.a[0]-nx,e.a[1]-nz])
    ],.7,[.18,.22,.28],[.96,.97,.98])
    const steps=stepCount(e)
    for(let i=1;i<steps;i++){
     const t=i/steps,px=e.a[0]+(e.b[0]-e.a[0])*t,pz=e.a[1]+(e.b[1]-e.a[1])*t
     const s1=toP([px+nx,pz+nz]),s2=toP([px-nx,pz-nz])
     line(s1[0],s1[1],s2[0],s2[1],.35,[.3,.35,.4],i>steps*.6?'2 1.5':'')
    }
    line(c1[0],c1[1],c2[0],c2[1],.5,[.1,.45,.8])
   }
  }else if(e.k==='door'||e.k==='window'){
   const width=items.find(w=>w.id===e.host)?.w||.18
   if(e.k==='door'){
    const {hinge,tip,arc}=doorPlan(e,width)
    line(...toP(hinge),...toP(tip),1.25)
    for(let i=1;i<arc.length;i++)line(...toP(arc[i-1]),...toP(arc[i]),.36,[.22,.26,.29])
   }else{
    for(const z of [-.32,0,.32])line(...toP(along(e,-e.w/2,z*width)),...toP(along(e,e.w/2,z*width)),.54,[.18,.27,.33])
    for(const x of [-.5,0,.5])line(...toP(along(e,e.w*x,-width*.36)),...toP(along(e,e.w*x,width*.36)),.62)
   }
  }else if(e.b&&['floor','roof','pool','site','room','shaft'].includes(e.k)){
   if(e.poly?.length>=3){
    poly(e.poly.map(toP),e.k==='room'?.25:.5,e.k==='pool'?[.2,.55,.7]:[.4,.45,.5],e.k==='pool'?[.86,.94,.97]:null)
   }else{
    const p1=toP([Math.min(e.a[0],e.b[0]),Math.min(e.a[1],e.b[1])])
    const p2=toP([Math.max(e.a[0],e.b[0]),Math.max(e.a[1],e.b[1])])
    const x=Math.min(p1[0],p2[0]),y=Math.min(p1[1],p2[1]),w=Math.abs(p2[0]-p1[0]),h=Math.abs(p2[1]-p1[1])
    rect(x,y,w,h,e.k==='room'?.25:.5,e.k==='pool'?[.2,.55,.7]:[.4,.45,.5],e.k==='pool'?[.86,.94,.97]:null)
    if(e.k==='room'&&e.label)text(x+w/2-e.label.length*2.15,y+h/2,e.label,8,[.15,.2,.28],true)
   }
  }else if(['table','sofa','bed','chair'].includes(e.k)){
   const w=e.w/2,z=(e.d||e.depth||Math.min(e.w,.9))/2
   poly([[-w,-z],[w,-z],[w,z],[-w,z]].map(p=>toP(along(e,...p))),.43,[.35,.4,.45],[.97,.98,.99])
   if(e.k==='sofa'){
    line(...toP(along(e,-w,-z+.17)),...toP(along(e,w,-z+.17)),.4)
    line(...toP(along(e,0,-z+.17)),...toP(along(e,0,z)),.4)
   }
  }else if(e.k==='column'){
   const pc=toP(e.a),cw=Math.max(2.4,e.w*sc)
   rect(pc[0]-cw/2,pc[1]-cw/2,cw,cw,.6,[.1,.12,.15],[.4,.44,.48])
  }else if(e.b&&!annotation(e.k)){
   const p1=toP(e.a),p2=toP(e.b)
   line(p1[0],p1[1],p2[0],p2[1],.7,[.2,.25,.3])
  }
 }
 cmds.push('Q')
}

function drawProjectionPDF(d,cmds,box,proj){
 const {line,text}=pdfPrimitives(cmds)
 const {slice,cx,cy}=proj,fac=box.fac,ox=box.x+box.w/2,oy=box.y+box.h/2
 const at=([u,y])=>((u-cx)*fac+ox).toFixed(3)+' '+((y-cy)*fac+oy).toFixed(3)
 const pens=linePens(d,box.den)
 cmds.push('q 1 j 1 J [] 0 d .08 .1 .13 RG '+(pens[1]*MM2PT).toFixed(3)+' w')
 for(let i=0;i<slice.visibleEdges.length;i++){
  const {a,b}=slice.visibleEdges[i]
  cmds.push(at(a)+' m '+at(b)+' l')
  if(i%400===399)cmds.push('S')
 }
 cmds.push('S .8 .82 .84 rg '+(pens[4]*MM2PT).toFixed(3)+' w')
 for(const c of slice.cutSolids){
  for(const p of c.polys)cmds.push(p.map((q,i)=>at(q)+(i?' l':' m')).join(' ')+' h')
  cmds.push('B*')
 }
 if(!slice.basis.iso)for(const l of d.levels){
  const y=oy+(l.y-cy)*fac
  line(box.x,y,box.x+box.w,y,.28,[.4,.48,.58],'5 2 1 2')
  text(box.x,y+3,l.name+'  '+l.y.toFixed(2)+' m',6,[.2,.35,.55])
 }
 cmds.push('Q')
}

function buildSingleSheetPageStream(d,pageSpec,pageIndex,totalPages){
 const {wMm,hMm,fmt,number,title,scale,author,date,revisions,ports,fallbackLevel}=pageSpec
 const W=+(wMm*MM2PT).toFixed(2),H=+(hMm*MM2PT).toFixed(2)
 const mPt=10*MM2PT,tbW=Math.min(170*MM2PT,W*.58),tbH=39*MM2PT
 const cmds=[]
 const {line,rect,circle,text}=pdfPrimitives(cmds)

 // Outer ISO sheet margin border + inner neatline
 rect(mPt,mPt,W-2*mPt,H-2*mPt,1.4,[.1,.12,.15])
 rect(mPt+6,mPt+6,W-2*mPt-12,H-2*mPt-12,.5,[.3,.35,.4])

 const tbX=W-mPt-tbW,tbY=mPt,blue=[.09,.22,.35],dark=[.08,.12,.17],muted=[.28,.34,.41]
 const div=tbX+tbW*.73
 rect(tbX,tbY,tbW,tbH,1.05,dark,[1,1,1])
 rect(tbX,tbY+tbH-23,tbW,23,.55,blue,blue)
 text(tbX+9,tbY+tbH-16,'GABI    /    '+String(d.name||'Proyecto BIM').slice(0,Math.floor(tbW/7)-18),10.5,[1,1,1],true)
 text(tbX+tbW-56,tbY+tbH-15,'ISO   '+fmt,8,[1,1,1],true)
 line(div,tbY+35,div,tbY+tbH-23,.65,dark)
 line(tbX,tbY+35,tbX+tbW,tbY+35,.65,dark)
 text(tbX+9,tbY+70,'TÍTULO DEL PLANO',6.8,muted,true)
 text(tbX+9,tbY+48,String(title).slice(0,Math.floor((div-tbX-10)/7.6)),13,blue,true)
 text(div+8,tbY+70,'NÚMERO',6.8,muted,true)
 text(div+8,tbY+46,String(number).slice(0,12),Math.min(18,tbW*.36/Math.max(4,String(number).length)),dark,true)
 const cells=[['ESCALA',scale||'1 : 100'],['AUTOR',author||d.info?.autor||'Estudio BIM'],['FECHA',date||new Date().toISOString().slice(0,10)],['JUEGO DE PLANOS',`Hoja ${pageIndex+1} de ${totalPages}`]]
 cells.forEach(([label,value],i)=>{
  const x=tbX+tbW*i/4
  if(i)line(x,tbY,x,tbY+35,.48,muted)
  text(x+8,tbY+22,label,6.6,muted,true)
  text(x+8,tbY+8,String(value).slice(0,Math.floor((tbW/4-10)/4.7)),8.5,dark)
 })
 const revs=(revisions?.length?revisions:(d.revisions||[])).slice(-3)
 if(revs.length){
  const rw=Math.min(tbW,W-tbW-mPt*2),rx=tbX-rw
  rect(rx,tbY,rw,tbH,.65,dark,[1,1,1])
  text(rx+9,tbY+tbH-16,'REVISIONES',8,blue,true)
  revs.forEach((r,i)=>{
   const y=tbY+tbH-23-i*27
   line(rx,y,tbX,y,.45,muted)
   text(rx+9,y-16,`Rev. ${r.num??r.seq??i+1}   ${r.date||''}   ${r.text||r.desc||''}`.slice(0,Math.floor(rw/4.7)),8,muted)
  })
 }

 // Render every placed Viewport on the sheet (or full-frame plan if single-view export!)
 if(ports?.length){
  ports.forEach((pt,idx)=>{
   const view=d.views?.[pt.view],vBase=view?.base||pt.view,table=vBase==='schedule'||vBase==='quant'
   const den=denominator(pt.scale||view?.scale||pageSpec.states?.[pt.view]?.scale||scale),fac=1000*MM2PT/den
   const projection=projectedBase(vBase)?drawingProjection(d,pt.view,pageSpec.states?.[pt.view]):null
   const lvl=Number(String(vBase).slice(1))||0
   const {a,b}=bounds({...d,items:d.items.filter(e=>e.l===lvl||e.k==='grid')})
   const g=table?paperTable(d,pt.view,pageSpec.states?.[pt.view]):view?.issue&&!projection?issuedPlan(d,pt.view,den):null
   const bw=g?g.w*MM2PT:(projection?.width??(b[0]-a[0]))*fac+12*MM2PT
   const bh=g?g.h*MM2PT:(projection?.height??(b[2]-a[2]))*fac+12*MM2PT
   const bx=-bw/2,by=-bh/2,box={x:bx,y:by,w:bw,h:bh,fac,den,g}
   if(view?.issue&&pt.slot&&(bw>pt.slot.w*MM2PT+.01||bh>pt.slot.h*MM2PT+.01))throw Error('La vista '+view.name+' excede su zona de impresión. Vuelve a componer el juego.')
   const x=(pt.x??wMm/2)*MM2PT,y=H-(pt.y??hMm/2)*MM2PT
   const a0=-(pt.angle||0)*Math.PI/180,c=Math.round(Math.cos(a0)),s=Math.round(Math.sin(a0))
   cmds.push('q '+[c,s,-s,c,x.toFixed(3),y.toFixed(3)].join(' ')+' cm')
   if(projection)drawProjectionPDF(d,cmds,box,projection)
   else if(!table)drawPlanViewportPDF(d,cmds,box,lvl)
   if(g)marksPDF(pdfPrimitives(cmds),g.marks,MM2PT)
   if(pt.caption!==false){
    const titleY=by-6*MM2PT
    circle(bx+12,titleY,10,.7,[.1,.12,.15])
    text(bx+9,titleY-2,String(pt.num||idx+1),8,[.1,.12,.15],true)
    line(bx+22,titleY,bx+(pt.titleLen?pt.titleLen*MM2PT:bw),titleY,.8,[.1,.12,.15])
    text(bx+28,titleY+5,pt.title||view?.name||pt.view,9,[.08,.2,.38],true)
    if(!table)text(bx+28,titleY-11,'1 : '+den,7,[.08,.2,.38])
   }
   cmds.push('Q')
  })
 }else{
  drawPlanViewportPDF(d,cmds,{x:mPt+16,y:mPt+tbH+16,w:W-2*mPt-32,h:H-2*mPt-tbH-32},fallbackLevel??0)
 }

 return {W,H,stream:cmds.join('\n')}
}

function assembleMultiPagePDF14(pages,specs=[]){
 // Valid multi-page PDF 1.4 with independent MediaBox per page + exact byte offsets in xref table
 const objs=[
  '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj',
  '', // placeholder for obj 2 (/Pages)
  '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj',
  '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj'
 ]
 const pageRefs=[]
 for(const pg of pages){
  const pageObjNum=objs.length+1
  const streamObjNum=objs.length+2
  pageRefs.push(`${pageObjNum} 0 R`)
  objs.push(`${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pg.W} ${pg.H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${streamObjNum} 0 R >>\nendobj`)
  objs.push(`${streamObjNum} 0 obj\n<< /Length ${pg.stream.length} >>\nstream\n${pg.stream}\nendstream\nendobj`)
 }
 objs[1]=`2 0 obj\n<< /Type /Pages /Kids [${pageRefs.join(' ')}] /Count ${pages.length} >>\nendobj`

 if(specs.length===pages.length&&pages.length){
  const root=objs.length+1,first=root+1,last=root+pages.length
  objs[0]=`1 0 obj\n<< /Type /Catalog /Pages 2 0 R /Outlines ${root} 0 R /PageMode /UseOutlines >>\nendobj`
  objs.push(`${root} 0 obj\n<< /Type /Outlines /First ${first} 0 R /Last ${last} 0 R /Count ${pages.length} >>\nendobj`)
  specs.forEach(({number,title},i)=>{
   const n=first+i,name=`${number} · ${title}`
   const hex=name.split('').map(c=>c.charCodeAt(0).toString(16).padStart(4,'0')).join('')
   const prev=i?`/Prev ${n-1} 0 R`:'',next=n<last?`/Next ${n+1} 0 R`:''
   objs.push(`${n} 0 obj\n<< /Title <FEFF${hex}> /Parent ${root} 0 R ${prev} ${next} /Dest [${pageRefs[i]} /Fit] >>\nendobj`)
  })
 }
 let pdf='%PDF-1.4\n'
 const offsets=[0]
 for(const o of objs){offsets.push(pdf.length);pdf+=o+'\n'}
 const xref=pdf.length
 pdf+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`
 for(let i=1;i<offsets.length;i++)pdf+=String(offsets[i]).padStart(10,'0')+' 00000 n \n'
 pdf+=`trailer\n<< /Size ${objs.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
 return pdf
}

// Export a single 100% vector PDF 1.4 page (backwards-compatible single-sheet API)
export function buildVectorPDF14(d,opts={}){
 const fmt=opts.format||'A2'
 const [wMm,hMm]=papers[fmt]||[594,420]
 const pg=buildSingleSheetPageStream(d,{
  wMm,hMm,fmt,number:opts.sheetNumber||'A101',title:opts.sheetName||'Planta general',
  scale:opts.scale||'1 : 100',author:d.info?.autor,date:new Date().toISOString().slice(0,10),
  revisions:d.revisions,ports:null,fallbackLevel:opts.level??0
 },0,1)
 return assembleMultiPagePDF14([pg])
}

// Phase X: True Multi-Page Batch Sheet Set Vector PDF 1.4 Exporter (all selected Sheets + mixed A0/A1/A2/A3/A4 sizes!)
export function buildBatchSheetSetPDF14(d,selectedSheetKeys,opts={}){
 const keys=(selectedSheetKeys?.length?selectedSheetKeys:sheetKeys(d))
 const specs=[]
 for(const key of keys){
  const rec=d.views?.[key]
  if(!rec?.layout)continue
  const l=rec.layout
  const [wMm,hMm]=dimensions(l)
  specs.push({
   wMm,hMm,fmt:l.paper||'A3',number:l.number||key,title:l.title||rec.name||key,
   scale:opts.scale||'1 : 100',author:l.author||d.info?.autor,date:l.date||new Date().toISOString().slice(0,10),
   revisions:l.revisions?.length?l.revisions:d.revisions,ports:l.ports||[],fallbackLevel:0
  })
 }
 if(!specs.length){
  const [wMm,hMm]=papers[opts.format||'A2']||[594,420]
  specs.push({wMm,hMm,fmt:opts.format||'A2',number:'A101',title:opts.sheetName||'Planta general',scale:opts.scale||'1 : 100',author:d.info?.autor,revisions:d.revisions,ports:null,fallbackLevel:opts.level??0})
 }
 const pages=specs.map((sp,i)=>{
  const scales=[...new Set((sp.ports||[]).filter(p=>!['schedule','quant'].includes(d.views[p.view]?.base||p.view)).map(p=>denominator(p.scale||d.views?.[p.view]?.scale||opts.states?.[p.view]?.scale||sp.scale)))]
  const scale=scales.length>1?'Varias':scales.length?'1 : '+scales[0]:sp.ports.length?'S/E':sp.scale
  return buildSingleSheetPageStream(d,{...sp,scale,states:opts.states},i,specs.length)
 })
 return {pdf:assembleMultiPagePDF14(pages,specs),pageCount:pages.length,sheets:specs.map(s=>`${s.number} (${s.fmt})`)}
}
