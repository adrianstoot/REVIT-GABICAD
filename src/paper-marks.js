// Paper-space primitives (mm from the viewport centre, positive Y down). Both
// sheet preview and PDF read the same live values. Nothing is baked into the model.
import {stairPolygon} from './stair-layout.js'
import {domain,portLevel} from './services.js'
import {schedule} from './schedules.js'
import {planPanels} from './wall-apertures.js'
import {computeLevelWallMiters} from './wall-joins.js'
import {inPhase} from './phases.js'
import {annotation,along} from './model.js'
import {esc} from './plan.js'
const ink='#19344e',light='#64798d',rule='#8596a7'
const fmt=n=>n.toFixed(2).replace('.',',')
const small=(s,n)=>String(s).length<=n?String(s):String(s).slice(0,n-1)+'…'
const seg=(x,y,u,v,th=.16,color=ink)=>({kind:'line',x,y,u,v,th,color})
const label=(x,y,t,size=2.7,bold=false,color=ink)=>({kind:'text',x,y,t:String(t),size,bold,color})
const rect=(x,y,w,h,fill=null,color=rule,th=.12)=>({kind:'rect',x,y,w,h,fill,color,th})

export function marksSVG(marks){
 return marks.map(e=>e.kind==='line'?`<line x1="${e.x}" y1="${e.y}" x2="${e.u}" y2="${e.v}" stroke="${e.color}" stroke-width="${e.th}"/>`:
 e.kind==='text'?`<text x="${e.x}" y="${e.y}" fill="${e.color}" font-size="${e.size}" font-weight="${e.bold?600:400}">${esc(e.t)}</text>`:
 `<rect x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" fill="${e.fill||'none'}" stroke="${e.color}" stroke-width="${e.th}"/>`).join('')
}
export function marksPDF(primitives,marks,mm){
 const rgb=h=>h&&[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255)
 for(const e of marks){
  if(e.kind==='line')primitives.line(e.x*mm,-e.y*mm,e.u*mm,-e.v*mm,e.th*mm,rgb(e.color))
  else if(e.kind==='text')primitives.text(e.x*mm,-e.y*mm,e.t,e.size*mm,rgb(e.color),e.bold)
  else primitives.rect(e.x*mm,-(e.y+e.h)*mm,e.w*mm,e.h*mm,e.th*mm,rgb(e.color),rgb(e.fill))
 }
}
export function paperTable(d,key,s={}){
 const view=d.views[key]||{},span=view.paperRows
 const t=schedule(d,{...s,...view.issue},(view.base||key)==='quant',key)
 const rows=t.values.map(r=>r.cells),all=[t.head,...rows,...(t.total?[t.total]:[])]
 const widths=t.head.map((v,i)=>all.reduce((w,r)=>Math.max(w,Math.min(74,String(r[i]??'').length*1.72+6)),18))
 const start=span?.start||0,end=span?.end??rows.length
 if(span&&(end>rows.length||span.length!==rows.length))throw Error('La tabla cambió de longitud. Vuelve a componer el juego para actualizar sus hojas.')
 const last=end===rows.length&&!!t.total
 const block=[t.head,...rows.slice(start,end),...(last?[t.total]:[])]
 const w=widths.reduce((a,b)=>a+b,0),rh=6.2,h=block.length*rh,marks=[]
 let x=-w/2
 widths.forEach((v,i)=>{
  block.forEach((r,j)=>{
   const y=-h/2+j*rh,emph=!j||last&&j===block.length-1
   const c=t.c,bad=!emph&&c.condField===t.cols[i]&&c.condThreshold!==''&&Number(String(r[i]).replace(',','.'))>Number(String(c.condThreshold).replace(',','.'))
   const fill=!j?ink:bad?'#ffe3df':emph?'#dae7ef':j%2?'#ffffff':'#f1f5f8'
   marks.push(rect(x,y,v,rh,fill),label(x+1.6,y+4.15,small(r[i]??'',Math.floor((v-3)/1.65)),2.65,emph||bad,!j?'#ffffff':bad?'#a12114':ink))
  })
  x+=v
 })
 return {w,h,marks,scale:'',count:rows.length,start,end,last}
}
export const documentItem=(e,level)=>e.l===level&&(!annotation(e.k)||e.k==='room')&&!['site','tree','plant','pool','loads','boundary'].includes(e.k)
export function planExtent(d,l,issue={}){
 const items=d.items.filter(e=>{
  if(!inPhase(d,issue,e))return false
  if(e.k==='roof'){
   const y=d.levels[e.l].y+e.off+e.h
   let i=e.l
   for(const [j,q] of d.levels.entries())if(Math.abs(q.y-y)<Math.abs(d.levels[i].y-y))i=j
   return i===l
  }
  if(e.k==='stairs'&&e.l===l-1)return true
  return documentItem(e,l)
 })
 if(!items.length)return null
 const walls=items.filter(e=>e.k==='wall')
 const miters=computeLevelWallMiters(walls.filter(e=>!e.curve))
 let x=Infinity,z=Infinity,u=-Infinity,v=-Infinity
 const include=([a,b],r=0)=>{x=Math.min(x,a-r);u=Math.max(u,a+r);z=Math.min(z,b-r);v=Math.max(v,b+r)}
 const anchors=walls.length?walls:items
 for(const e of anchors){
  if(e.k==='wall')for(const p of planPanels(e,[],miters.get(e.id)).flat())include(p)
  else if(e.poly?.length)for(const p of e.poly)include(p)
  else {const r=e.b?0:(e.w||0)/2;include(e.a,r);if(e.b)include(e.b,r)}
 }
 const outer={x,z,u,v}
 for(const e of items){
  if(['door','window','wall'].includes(e.k))continue
  if(e.k==='stairs'&&e.b){stairPolygon(e).forEach(p=>include(p));continue}
  if(e.poly?.length)for(const p of e.poly)include(p)
  else {const r=e.b&&!['stairs','beam','rail'].includes(e.k)?0:Math.max(e.w||0,e.d||0)/2;include(e.a,r);if(e.b)include(e.b,r)}
 }
 return {items,cx:(x+u)/2,cz:(z+v)/2,width:Math.max(.5,u-x),height:Math.max(.5,v-z),outer}
}
export function issuedPlan(d,key,den){
 const view=d.views[key],issue=view.issue,level=Number(view.base.slice(1)),fac=1000/den
 const ext=planExtent(d,level,issue)
 if(!ext)throw Error('Ya no hay elementos en la planta '+view.name)
 const focus=issue.focus&&ext.items.find(e=>e.id===issue.focus)
 if(issue.focus&&!focus)throw Error('Se eliminó la referencia del detalle '+view.name)
 const cx=focus?focus.a[0]:ext.cx,cz=focus?focus.a[1]:ext.cz
 const visible=ext.items.filter(e=>!domain(e.k)&&e.k!=='riser'&&(!focus||['door','wall','window','opening','column','glass'].includes(e.k)))
 const assembly=focus&&(focus.k==='wall'?focus:d.items.find(e=>e.id===focus.host))
 const build=assembly?.layers||[]
 const marks=[],at=([x,z])=>[(x-cx)*fac,(z-cz)*fac]
 const span=a=>Math.max(1.65,Math.abs(a)*focus.w+.85,focus.k==='door'?focus.w*2+.25:0)
 const width=focus?span(Math.cos(focus.rot||0)):ext.width
 const height=focus?span(Math.sin(focus.rot||0)):ext.height,iw=width*fac,ih=height*fac
 const w=Math.max(issue.services?136:0,iw+46),h=ih+42+build.length*8
 const clip=[-iw/2-(focus?0:4),-ih/2-(focus?0:4),iw+(focus?0:8),ih+(focus?0:8)]
 const {x,z,u,v}=ext.outer
 const dim=(a,b,t)=>{
  if(Math.hypot(a[0]-b[0],a[1]-b[1])<12)return
  marks.push(seg(...a,...b))
  for(const [x,y] of [a,b])marks.push(seg(x-1,y+1,x+1,y-1,.37))
  const tx=(a[0]+b[0])/2-t.length*.78,ty=(a[1]+b[1])/2
  marks.push(rect(tx-1,ty-2.5,t.length*1.6+2,4.6,'#ffffff','#ffffff'),label(tx,ty+.9,t,2.85,true))
 }
 if(focus){
  marks.push(rect(...clip,null,ink,.25))
  const text=(focus.mark||'#'+focus.id)+'   /   '+focus.type
  marks.push(label(-iw/2,-ih/2-6,small(text,Math.max(10,Math.floor(iw/1.8))),2.9,true))
  build.forEach((l,i)=>marks.push(label(-iw/2,ih/2+19+i*4,small((i+1)+'    '+l.mat+'   /   '+(l.t*1000).toFixed(1)+' mm',Math.max(14,Math.floor(iw/1.5))),2.65)))
  const wall=focus.host&&d.items.find(e=>e.id===focus.host)
  if(wall)marks.push(label(-iw/2,ih/2+13,'Muro #'+wall.id+'   /   '+Math.round(wall.w*1000)+' mm'))
  const p=focus.k==='wall'?[focus.a,along(focus,0,focus.w/2)]:[along(focus,-focus.w/2),along(focus,focus.w/2)]
  if(focus.k!=='wall'){
   const [a,b]=p.map(at),L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/L,ny=(b[0]-a[0])/L
   const dist=(wall?.w||0)*fac/2+8
   const shift=([x,y])=>[x+nx*dist,y+ny*dist]
   marks.push(seg(...a,...shift(a)),seg(...b,...shift(b)))
   dim(shift(a),shift(b),fmt(focus.w)+' m')
  }else marks.push(label(-iw/2,ih/2+9,'Espesor   '+Math.round(focus.w*1000)+' mm'))
 }else{
  const x1=at([x,z])[0],x2=at([u,z])[0],z1=at([x,z])[1],z2=at([u,v])[1]
  const top=-ih/2-13,left=-iw/2-14
  for(const a of [x1,x2])marks.push(seg(a,z1-1,a,top-2,.12,light))
  for(const b of [z1,z2])marks.push(seg(x1-1,b,left-2,b,.12,light))
  dim([x1,top],[x2,top],fmt(u-x)+' m')
  dim([left,z1],[left,z2],fmt(v-z)+' m')
  for(const [i,ref] of (view.sectionRefs||[]).entries()){
   const c=d.views[ref]
   if(!c?.cutA)continue
   const [sx,sy]=at(c.cutA),t=i?'B':'A'
   if(i?Math.abs(sx)>iw/2:Math.abs(sy)>ih/2)continue
   const start=i?[sx,-ih/2-5]:[-iw/2-5,sy],end=i?[sx,ih/2+5]:[iw/2+5,sy]
   const n=Math.ceil(Math.hypot(end[0]-start[0],end[1]-start[1])/12)
   const pos=f=>start.map((a,j)=>a+(end[j]-a)*f/n)
   for(let j=0;j<n;j++)marks.push(seg(...pos(j),...pos(j+.64),.13,light),seg(...pos(j+.77),...pos(j+.85),.13,light))
   for(const [a,b] of [start,end])marks.push(rect(a-2.7,b-2.7,5.4,5.4,ink,ink),label(a-1,b+1,t,2.95,true,'#ffffff'))
  }
  if(issue.services){
   const palette={'Climatización':'#147b94','Fontanería':'#b34437','Electricidad':'#9a6810','Montantes':'#483b79'}
   const systems=ext.items.filter(e=>domain(e.k)||e.k==='riser')
   const seen=new Set()
   const kind=e=>domain(e.k)||'Montantes'
   for(const e of systems.slice().sort((a,b)=>portLevel(d,a)-portLevel(d,b))){
    const [x,y]=at(e.a),c=palette[kind(e)],size=Math.max(1.7,e.w*fac)
    seen.add(kind(e))
    if(e.b){
     const [a,b]=at(e.b)
     marks.push(seg(x,y,a,b,size,c))
     if(size>1.3)marks.push(seg(x,y,a,b,size-.55,'#ffffff'),seg(x,y,a,b,.12,c))
    }else{
     const r=size/2
     marks.push(rect(x-r,y-r,size,size,'#ffffff',c,.27),seg(x-r,y-r,x+r,y+r,.16,c),seg(x-r,y+r,x+r,y-r,.16,c))
    }
   }
   const legend=[...seen]
   for(const [i,k] of legend.entries()){
    const x=(i-legend.length/2)*32,y=ih/2+13
    marks.push(seg(x,y,x+5,y,.85,palette[k]),label(x+7,y+.8,k,2.65,true,palette[k]))
   }
  }
  const used=[]
  if(!issue.services)for(const e of ext.items.filter(e=>['door','window'].includes(e.k))){
   const [x,y]=at(e.a),t=small(e.mark||((e.k==='door'?'P':'V')+'-'+e.id),11),tw=t.length*1.55+3
   for(const [dx,dy] of [[0,10],[0,-10],[14,0],[-14,0],[12,10],[-12,-10]]){
    const l=x+dx-tw/2,r=l+tw,a=y+dy-2.5,b=a+5
    if(l<-iw/2-6||r>iw/2+18||a<-ih/2-6||b>ih/2+18||used.some(q=>l<q.r+1&&r>q.l-1&&a<q.b+1&&b>q.a-1))continue
    marks.push(seg(x,y,x+dx,y+dy,.11,light),rect(l,a,tw,5,'#ffffff',ink,.15),label(l+1.5,a+3.45,t,2.5,true))
    used.push({l,r,a,b});break
   }
  }
 }
 return {items:visible,cx,cz,clip,w,h,marks,fac,level}
}
