// General-Purpose Autodesk Revit Conceptual Massing (Multi-Profile Loft, Vaults, Geodesic Domes,
// Twisted Towers), Divided Surface, Adaptive Structural Ribs/Louver Fins & Curved Model-by-Face Engine!
import {add,make,kinds} from './model.js'
import {esc,num} from './plan.js'

export const massProfiles=[
 'Prisma rectangular',
 'Óvalo apuntado (Ojiva / Bóveda)',
 'Elipse / Cilindro',
 'Cúpula geodésica',
 'Torre torsionada paramétrica',
 'Torre escalonada',
 'Bloque en L'
]

export const surfacePatterns=[
 'Ninguno',
 'Rectángulo',
 'Triángulo / Geodésico',
 'Romboide',
 'Costillas estructurales'
]

export function defaultMassForm(profile='Prisma rectangular'){
 if(profile.includes('Óvalo apuntado')){
  return {profile,uSegs:48,vSegs:24,sharpness:1.52,taperPower:1.55,topScaleX:0.78,topScaleZ:0.03,ridgeArch:0.34,twistDeg:0,bulge:0.08,rotY:0}
 }
 if(profile.includes('Cúpula')){
  return {profile,uSegs:32,vSegs:16,sharpness:1.0,taperPower:1.0,topScaleX:0.02,topScaleZ:0.02,ridgeArch:0,twistDeg:0,bulge:0,rotY:0}
 }
 if(profile.includes('Torre torsionada')){
  return {profile,uSegs:24,vSegs:24,sharpness:1.0,taperPower:1.0,topScaleX:0.78,topScaleZ:0.78,ridgeArch:0,twistDeg:135,bulge:0.22,rotY:0}
 }
 if(profile.includes('Elipse')){
  return {profile,uSegs:36,vSegs:12,sharpness:1.0,taperPower:1.0,topScaleX:1.0,topScaleZ:1.0,ridgeArch:0,twistDeg:0,bulge:0,rotY:0}
 }
 return {profile,uSegs:16,vSegs:8,sharpness:1.0,taperPower:1.0,topScaleX:1.0,topScaleZ:1.0,ridgeArch:0,twistDeg:0,bulge:0,rotY:0}
}

// Evaluate a 3D point [localX, localY, localZ] on ANY parametric Conceptual Mass Loft surface!
// Local origin is at horizontal center (cx, cz) and base elevation y = 0; u in [0,1), v in [0,1].
export function evalMassPoint(form,L,W,H,u,v){
 const rx0=Math.max(.2,L/2),rz0=Math.max(.2,W/2)
 const prof=form?.profile||'Prisma rectangular'
 const th=u*Math.PI*2
 const ct=Math.cos(th),st=Math.sin(th)
 let px=ct,pz=st
 if(prof.includes('Óvalo apuntado')){
  const sh=Math.max(1.0,Number(form.sharpness)||1.52)
  px=ct
  pz=Math.sign(st)*Math.pow(Math.abs(st),sh)
 }else if(prof==='Prisma rectangular'||prof.includes('Torre torsionada')){
  if(prof==='Prisma rectangular'){
   const p=0.1
   px=Math.sign(ct)*Math.pow(Math.abs(ct),p)
   pz=Math.sign(st)*Math.pow(Math.abs(st),p)
  }else{
   // Sculpted rounded-diamond / organic skyscraper plan
   const p=0.65
   px=Math.sign(ct)*Math.pow(Math.abs(ct),p)
   pz=Math.sign(st)*Math.pow(Math.abs(st),p)
  }
 }

 let sx=1,sz=1,y=H*v
 if(prof.includes('Cúpula')){
  const phi=v*Math.PI/2
  const r=Math.max(.015,Math.cos(phi))
  sx=r;sz=r;y=H*Math.sin(phi)
 }else if(prof.includes('Torre torsionada')){
  const topX=Number(form.topScaleX)??.78,topZ=Number(form.topScaleZ)??.78
  const bulge=Number(form.bulge)||.22
  const wave=1+bulge*Math.sin(v*Math.PI*2.2)*Math.sin(v*Math.PI)
  sx=(1+(topX-1)*v)*wave
  sz=(1+(topZ-1)*v)*wave
  y=H*v
 }else if(prof.includes('Óvalo apuntado')){
  const tp=Math.max(.4,Number(form.taperPower)||1.55)
  const topX=Math.max(.02,Number(form.topScaleX)??.78)
  const topZ=Math.max(.01,Number(form.topScaleZ)??.03)
  const ridgeArch=Number(form.ridgeArch)??.34
  const bulge=Number(form.bulge)||0
  const archT=Math.pow(Math.max(0,1-Math.pow(v,tp)),0.58)
  sx=topX+(1-topX)*Math.pow(1-v,0.72)
  sz=(topZ+(1-topZ)*archT)*(1+bulge*Math.sin(v*Math.PI))
  // Sweeping arched spine: highest at center (px=0), sweeping down gracefully to both pointed prow ends (|px|=1)!
  const crest=1-ridgeArch*Math.pow(Math.abs(px),1.75)
  // Smooth vertical lift (nearly vertical at base plinth, gracefully arching inward to ridge!)
  const vEase=Math.sin(v*Math.PI/2)
  y=H*vEase*crest
 }else{
  const topX=Number(form?.topScaleX)??1,topZ=Number(form?.topScaleZ)??1
  sx=1+(topX-1)*v;sz=1+(topZ-1)*v;y=H*v
 }

 let lx=px*rx0*sx,lz=pz*rz0*sz
 const twist=((Number(form?.twistDeg)||0)*v+(Number(form?.rotY)||0))*Math.PI/180
 if(Math.abs(twist)>1e-4){
  const c=Math.cos(twist),s=Math.sin(twist)
  const nx=lx*c-lz*s,nz=lx*s+lz*c
  lx=nx;lz=nz
 }
 return [lx,y,lz]
}

// Compute exact world-space outward unit normal at (u, v) on the parametric mass surface
export function evalMassNormal(form,L,W,H,u,v){
 const du=0.004,dv=0.004
 const p0=evalMassPoint(form,L,W,H,u,v)
 const pu=evalMassPoint(form,L,W,H,(u+du)%1,v)
 const pv=evalMassPoint(form,L,W,H,u,Math.min(1,v+dv))
 const tu=[pu[0]-p0[0],pu[1]-p0[1],pu[2]-p0[2]]
 const tv=[pv[0]-p0[0],pv[1]-p0[1],pv[2]-p0[2]]
 // Cross tv x tu for outward normal
 let nx=tv[1]*tu[2]-tv[2]*tu[1]
 let ny=tv[2]*tu[0]-tv[0]*tu[2]
 let nz=tv[0]*tu[1]-tv[1]*tu[0]
 const mag=Math.hypot(nx,ny,nz)||1
 nx/=mag;ny/=mag;nz/=mag
 // Ensure normal points outward from centroid (0, y, 0)
 if(nx*p0[0]+nz*p0[2]<0){nx=-nx;ny=-ny;nz=-nz}
 return [nx,ny,nz]
}

// Slice a conceptual mass horizontally at normalized height v in [0,1] -> world-space 2D polygon [[x,z], ...]
export function sliceMassPolygon(e,v=0,segs=36){
 const L=Math.abs(e.b[0]-e.a[0]),W=Math.abs(e.b[1]-e.a[1]),H=e.h
 const cx=(e.a[0]+e.b[0])/2,cz=(e.a[1]+e.b[1])/2
 const pts=[]
 for(let i=0;i<segs;i++){
  const [lx,,lz]=evalMassPoint(e.massForm,L,W,H,i/segs,v)
  pts.push([+(cx+lx).toFixed(3),+(cz+lz).toFixed(3)])
 }
 return pts
}

// 2D Floor Plan SVG representation for organic Conceptual Masses & Curved Model-by-Face Shells!
export function renderMassOrShellPlan2D(e,screen,color,selected,ink){
 const form=e.massForm||e.faceShell?.massForm
 if(!form||!e.b)return null
 const L=Math.abs(e.b[0]-e.a[0]),W=Math.abs(e.b[1]-e.a[1]),H=e.faceShell?.h||e.h
 const cx=(e.a[0]+e.b[0])/2,cz=(e.a[1]+e.b[1])/2
 const vLo=e.faceShell?.vMin??0,vHi=e.faceShell?.vMax??1
 const ring=(v,segs=48)=>{
  const pts=[]
  for(let i=0;i<segs;i++){
   const [lx,,lz]=evalMassPoint(form,L,W,H,i/segs,v)
   pts.push(screen([cx+lx,cz+lz]).map(n=>n.toFixed(1)).join(','))
  }
  return pts.join(' ')
 }
 const outer=ring(vLo,48)
 const inner=ring(Math.min(.97,vHi),48)
 let out=''
 if(e.k==='mass'){
  out=`<polygon points="${outer}" fill="${selected?'#164bd528':'#339af01a'}" stroke="${selected?'#164bd5':'#1971c2'}" stroke-width="1.3" stroke-dasharray="6 3"/>`
  out+=`<polygon points="${inner}" fill="none" stroke="${selected?'#164bd5':'#1971c2'}" stroke-width=".8" stroke-dasharray="3 3" opacity=".7"/>`
  // Show structural ribs/grid lines in plan if Divided Surface is active!
  if(e.divided?.uDiv){
   const n=Math.min(48,e.divided.uDiv)
   for(let i=0;i<n;i++){
    const u=i/n
    const p0=evalMassPoint(form,L,W,H,u,0),p1=evalMassPoint(form,L,W,H,u,.95)
    const s0=screen([cx+p0[0],cz+p0[2]]),s1=screen([cx+p1[0],cz+p1[2]])
    out+=`<line x1="${s0[0].toFixed(1)}" y1="${s0[1].toFixed(1)}" x2="${s1[0].toFixed(1)}" y2="${s1[1].toFixed(1)}" stroke="#1971c2" stroke-width=".55" opacity=".45"/>`
   }
  }
 }else{
  const fillCol=selected?'#164bd52a':e.k==='glass'?'#a5d8ff33':e.k==='roof'?'#eef3f844':'#1e3e7a28'
  out=`<polygon points="${outer}" fill="${fillCol}" stroke="${selected?'#164bd5':color}" stroke-width="${e.k==='wall'?1.8:1.1}"/>`
  out+=`<polygon points="${inner}" fill="none" stroke="${selected?'#164bd5':color}" stroke-width=".9" stroke-dasharray="4 3" opacity=".75"/>`
  if(e.faceShell?.ribs||e.faceShell?.uGrid){
   const n=Math.min(48,e.faceShell.ribCount||e.faceShell.uGrid||24)
   for(let i=0;i<n;i++){
    const u=i/n
    const p0=evalMassPoint(form,L,W,H,u,vLo),p1=evalMassPoint(form,L,W,H,u,Math.min(.97,vHi))
    const s0=screen([cx+p0[0],cz+p0[2]]),s1=screen([cx+p1[0],cz+p1[2]])
    out+=`<line x1="${s0[0].toFixed(1)}" y1="${s0[1].toFixed(1)}" x2="${s1[0].toFixed(1)}" y2="${s1[1].toFixed(1)}" stroke="${selected?'#164bd5':'#495057'}" stroke-width=".6" opacity=".55"/>`
   }
  }
 }
 return out
}

// Conceptual Mass Creator & Editor Dialog (Revit "Masa in situ" / "Colocar masa" / "Editar masa")
export function openMassFormDialog(d,existing,S,{dialog,transact,input,check,toast},defaultProfile='Prisma rectangular'){
 const f=existing?.massForm||defaultMassForm(defaultProfile)
 const dx0=existing?Math.abs(existing.b[0]-existing.a[0]):defaultProfile==='Prisma rectangular'?12:48
 const dz0=existing?Math.abs(existing.b[1]-existing.a[1]):defaultProfile==='Prisma rectangular'?8:32
 const cx0=existing?(existing.a[0]+existing.b[0])/2:0
 const cz0=existing?(existing.a[1]+existing.b[1])/2:0
 dialog(existing?'Editar masa conceptual (Loft / Forma orgánica)':'Crear masa conceptual (Revit · Loft / Forma libre)',
  `<div class="band">Perfil y envolvente 3D paramétrica (Create Form · Loft)</div>`+
  input('Forma / Perfil de masa','profile',f.profile,massProfiles)+
  `<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 10px">`+
  input('Longitud X (m)','dx',num(dx0,1))+
  input('Anchura Z (m)','dz',num(dz0,1))+
  input('Altura total (m)','h',num(existing?.h??(defaultProfile==='Prisma rectangular'?9.9:34),1))+
  input('Elevación base (m)','off',num(existing?.off??0,2))+
  input('Centro X (m)','cx',num(cx0,1))+
  input('Centro Z (m)','cz',num(cz0,1))+
  `</div><div class="band">Esculpido paramétrico (Bóveda · Giro · Cumbrera)</div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 10px">`+
  input('Agudeza punta ojival (1,0–2,5)','sharpness',num(f.sharpness??1.52,2))+
  input('Curvatura cumbrera (0–0,6)','ridgeArch',num(f.ridgeArch??0.34,2))+
  input('Escala superior X (0,02–1,2)','topScaleX',num(f.topScaleX??0.78,2))+
  input('Escala superior Z (0,02–1,2)','topScaleZ',num(f.topScaleZ??0.03,2))+
  input('Giro / Torsión total (°)','twistDeg',num(f.twistDeg??0,0))+
  input('Orientación en planta (°)','rotY',num(f.rotY??0,0))+
  `</div>`+
  input('Material de masa','mat',existing?.mat||'Vidrio azulado',Object.keys(d.colors)),
  v=>{
   const p=s=>Number(String(s).replace(',','.'))
   const dx=Math.max(.2,p(v.dx)||12),dz=Math.max(.2,p(v.dz)||8),h=Math.max(.1,p(v.h)||10)
   const off=Number.isFinite(p(v.off))?p(v.off):0
   const cx=Number.isFinite(p(v.cx))?p(v.cx):0,cz=Number.isFinite(p(v.cz))?p(v.cz):0
   const base=defaultMassForm(v.profile)
   const massForm={
    ...base,
    profile:v.profile,
    sharpness:Math.max(1,Math.min(2.8,p(v.sharpness)||base.sharpness)),
    ridgeArch:Math.max(0,Math.min(.75,Number.isFinite(p(v.ridgeArch))?p(v.ridgeArch):base.ridgeArch)),
    topScaleX:Math.max(.02,Math.min(1.5,p(v.topScaleX)||base.topScaleX)),
    topScaleZ:Math.max(.01,Math.min(1.5,p(v.topScaleZ)||base.topScaleZ)),
    twistDeg:Number.isFinite(p(v.twistDeg))?p(v.twistDeg):base.twistDeg,
    rotY:Number.isFinite(p(v.rotY))?p(v.rotY):0
   }
   return transact(()=>{
    if(existing){
     existing.a=[cx-dx/2,cz-dz/2];existing.b=[cx+dx/2,cz+dz/2];existing.h=h;existing.off=off;existing.mat=v.mat
     existing.type=v.profile;existing.massForm=massForm
     for(const ch of d.items){
      if(ch.faceShell?.massId===existing.id){
       ch.a=existing.a.slice();ch.b=existing.b.slice();ch.h=existing.h;ch.off=existing.off
       ch.faceShell.h=existing.h;ch.faceShell.massForm=structuredClone(massForm)
      }
     }
    }else if(v.profile==='Torre escalonada'){
     const e1=add(d,make('mass',S.level,{a:[cx-dx/2,cz-dz/2],b:[cx+dx/2,cz+dz/2],h:h*.55,off,mat:v.mat,type:v.profile}))
     const e2=add(d,make('mass',S.level,{a:[cx-dx*.35,cz-dz*.35],b:[cx+dx*.35,cz+dz*.35],h:h*.45,off:off+h*.55,mat:v.mat,type:v.profile}))
     S.ids=[e1.id,e2.id]
    }else if(v.profile==='Bloque en L'){
     const e1=add(d,make('mass',S.level,{a:[cx-dx/2,cz-dz/2],b:[cx+dx/2,cz],h,off,mat:v.mat,type:v.profile}))
     const e2=add(d,make('mass',S.level,{a:[cx-dx/2,cz],b:[cx,cz+dz/2],h,off,mat:v.mat,type:v.profile}))
     S.ids=[e1.id,e2.id]
    }else{
     const e=add(d,make('mass',S.level,{a:[cx-dx/2,cz-dz/2],b:[cx+dx/2,cz+dz/2],h,off,mat:v.mat,type:v.profile,massForm}))
     S.ids=[e.id]
    }
    S.showMass=true
    toast(existing?'Masa conceptual actualizada.':'Masa conceptual creada. Usa Dividir superficie o Modelo por cara.')
   },existing?'Editar masa conceptual':'Crear masa conceptual')
  },existing?'Actualizar masa':'Crear masa',620)
 if(!existing){
  const sel=document.querySelector('#modal select[name="profile"]')
  if(sel)sel.addEventListener('change',()=>{
   const bf=defaultMassForm(sel.value)
   const set=(n,val)=>{const el=document.querySelector(`#modal [name="${n}"]`);if(el)el.value=val}
   set('sharpness',num(bf.sharpness,2));set('ridgeArch',num(bf.ridgeArch,2))
   set('topScaleX',num(bf.topScaleX,2));set('topScaleZ',num(bf.topScaleZ,2))
   set('twistDeg',num(bf.twistDeg,0))
  })
 }
 return true
}

// Revit "Dividir superficie + Repetidor adaptativo (Costillas / Geodésica / Lamas articuladas)" Dialog!
export function openDivideSurfaceDialog(d,mass,S,{dialog,transact,input,check,toast}){
 const dv=mass.divided||{uDiv:32,vDiv:10,pattern:'Costillas estructurales',ribW:0.28,ribD:0.52,ribMat:'Acero blanco',fins:{enabled:false,count:32,vAnchor:0.60,length:14,crossAngle:26,width:0.22,depth:0.65,mat:'Blanco'}}
 const fn=dv.fins||{enabled:false,count:32,vAnchor:0.60,length:14,crossAngle:26,width:0.22,depth:0.65,mat:'Blanco'}
 dialog('Dividir superficie y Repetidor adaptativo (Revit · Divided Surface)',
  `<div class="band">Superficie anfitriona: ${esc(mass.type)} · ID ${mass.id}</div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 10px">`+
  input('Patrón de rejilla UV','pattern',dv.pattern||'Costillas estructurales',surfacePatterns)+
  input('Material de costillas / malla','ribMat',dv.ribMat||'Acero blanco',Object.keys(d.colors))+
  input('Divisiones U (costillas / meridianos)','uDiv',dv.uDiv||32)+
  input('Divisiones V (anillos / correas)','vDiv',dv.vDiv||10)+
  input('Anchura perfil costilla (m)','ribW',num(dv.ribW??0.28,2))+
  input('Canto perfil costilla (m)','ribD',num(dv.ribD??0.52,2))+
  `</div><div class="band">Componente adaptativo repetido · Lamas / Alas Brise-Soleil en coronación</div>`+
  check('Ocultar envolvente translúcida (mostrar solo costillas / lamas adaptativas)','hideShell',!!dv.hideShell)+
  check('Activar alas articuladas de lamas (Brise-Soleil en cumbrera)','finsOn',!!fn.enabled)+
  `<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 10px">`+
  input('N.º de lamas por ala','finCount',fn.count||32)+
  input('Altura máx. de lama (m)','finLen',num(fn.length??14.5,1))+
  input('Cota de arranque en casco (0,3–0,85)','finAnchor',num(fn.vAnchor??0.60,2))+
  input('Ángulo de cruce / inclinación (°)','finCross',num(fn.crossAngle??26,0))+
  input('Espesor lama (m)','finW',num(fn.width??0.22,2))+
  input('Material de lamas','finMat',fn.mat||'Blanco',Object.keys(d.colors))+
  `</div>`,
  v=>{
   const p=s=>Number(String(s).replace(',','.'))
   return transact(()=>{
    mass.divided={
     pattern:v.pattern,
     ribMat:v.ribMat,
     uDiv:Math.max(4,Math.min(80,Math.round(p(v.uDiv)||32))),
     vDiv:Math.max(2,Math.min(40,Math.round(p(v.vDiv)||10))),
     ribW:Math.max(.05,Math.min(2,p(v.ribW)||.28)),
     ribD:Math.max(.05,Math.min(3,p(v.ribD)||.52)),
     hideShell:!!v.hideShell,
     fins:{
      enabled:!!v.finsOn,
      count:Math.max(6,Math.min(72,Math.round(p(v.finCount)||54))),
      length:Math.max(1,Math.min(45,p(v.finLen)||21)),
      vAnchor:Math.max(.2,Math.min(.9,p(v.finAnchor)||.54)),
      crossAngle:Math.max(-45,Math.min(60,Number.isFinite(p(v.finCross))?p(v.finCross):32)),
      width:Math.max(.05,Math.min(1.5,p(v.finW)||.32)),
      depth:Math.max(.45,Math.min(3.2,(p(v.finW)||.32)*4.2)),
      mat:v.finMat
     }
    }
    toast('Superficie dividida y componentes adaptativos aplicados a la masa #'+mass.id+'.')
   },'Dividir superficie (Masa)')
  },'Aplicar división y repetidor',640)
 return true
}

// TRUE Curved Model-by-Face Dialog (Wall by Face, Curtain System by Face, Roof by Face, Floor by Face)
export function openModelByFaceDialog(k,d,mass,S,{dialog,transact,input,check,toast}){
 const isWall=k==='faceWall'||k==='wallFace'
 const isGlass=k==='faceGlass'
 const isRoof=k==='faceRoof'
 const isFloor=k==='faceFloor'
 const hasForm=!!mass.massForm&&mass.massForm.profile!=='Prisma rectangular'

 if(isFloor){
  const baseY=d.levels[mass.l].y+mass.off,topY=baseY+mass.h
  return transact(()=>{
   const created=[]
   for(let i=0;i<d.levels.length;i++){
    const ly=d.levels[i].y
    if(ly>=baseY-.05&&ly<topY-.15){
     const vNorm=Math.max(0,Math.min(.92,(ly-baseY)/Math.max(.1,mass.h)))
     const poly=hasForm?sliceMassPolygon(mass,vNorm,40):null
     const fl=add(d,make('floor',i,{
      a:mass.a.slice(),b:mass.b.slice(),h:.28,off:-.28,mat:'Hormigón blanco',
      type:'Suelo por cara · '+d.levels[i].name,...(poly?{poly}:{})
     }))
     created.push(fl.id)
    }
   }
   if(!created.length){
    const poly=hasForm?sliceMassPolygon(mass,0,40):null
    created.push(add(d,make('floor',mass.l,{a:mass.a.slice(),b:mass.b.slice(),h:.28,off:mass.off-.28,mat:'Hormigón blanco',type:'Suelo por cara',...(poly?{poly}:{})})).id)
   }
   S.ids=created
   toast(`Suelo por cara: ${created.length} forjado(s) recortados al contorno exacto de la masa.`)
  },'Suelo por cara')
 }

 if(!hasForm){
  // Preserve classic instant rectangular Model-by-Face for standard box masses (ensures 100% compatibility with existing tests!)
  const x0=Math.min(mass.a[0],mass.b[0]),x1=Math.max(mass.a[0],mass.b[0]),z0=Math.min(mass.a[1],mass.b[1]),z1=Math.max(mass.a[1],mass.b[1])
  return transact(()=>{
   const created=[]
   if(isWall||isGlass){
    const kind=isGlass?'glass':'wall'
    const corners=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]]
    for(let i=0;i<4;i++)created.push(add(d,make(kind,mass.l,{a:corners[i],b:corners[(i+1)%4],h:mass.h,off:mass.off,type:isGlass?'Muro cortina por cara':'Muro por cara'})).id)
   }else{
    created.push(add(d,make('roof',mass.l,{a:[x0,z0],b:[x1,z1],h:.28,off:mass.off+mass.h,type:'Cubierta por cara'})).id)
   }
   S.ids=created
   toast(`Modelo por cara: ${created.length} elemento(s) generados desde la masa ${mass.id}.`)
  },'Modelo por cara')
 }

 // Organic / Curved Mass -> Rich Revit Model-by-Face Dialog with Elevation Band (vMin..vMax), Material & Ribs/Mullions!
 const title=isWall?'Muro por cara curva (Wall by Face)':isGlass?'Sistema de muro cortina por cara (Curtain System by Face)':'Cubierta por cara curva (Roof by Face)'
 const defMin=isWall?14:isGlass?0:68
 const defMax=isWall?72:isGlass?16:100
 const defMat=isWall?'Trencadís azul':isGlass?'Vidrio azulado':'Vidrio blanco'
 dialog(title,
  `<div class="band">Masa origen: ${esc(mass.type)} · ID ${mass.id} (Altura ${num(mass.h,1)} m)</div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 10px">`+
  input('Inicio vertical en cara (%)','vMin',defMin)+
  input('Fin vertical en cara (%)','vMax',defMax)+
  input('Material constructivo','mat',defMat,Object.keys(d.colors))+
  input(isGlass?'Rejilla montantes U':'Espesor de cáscara (m)',isGlass?'uGrid':'thick',isGlass?36:'0,42')+
  `</div>`+
  (isGlass?input('Travesaños horizontales V','vGrid',4):check('Incluir costillas estructurales exteriores sobre esta cara','ribs',isWall))+
  (isWall||isRoof?`<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 10px">`+input('N.º de costillas (si activas)','ribCount',34)+input('Material de costillas','ribMat','Acero blanco',Object.keys(d.colors))+`</div>`:''),
  v=>{
   const p=s=>Number(String(s).replace(',','.'))
   const vMin=Math.max(0,Math.min(.98,(p(v.vMin)||0)/100))
   const vMax=Math.max(vMin+.02,Math.min(1,(p(v.vMax)||100)/100))
   const targetK=isGlass?'glass':isRoof?'roof':'wall'
   const faceShell={
    massId:mass.id,
    massForm:structuredClone(mass.massForm),
    vMin,vMax,
    h:mass.h,
    thickness:Math.max(.06,p(v.thick)||.42),
    uGrid:Math.max(4,Math.min(72,Math.round(p(v.uGrid)||36))),
    vGrid:Math.max(1,Math.min(24,Math.round(p(v.vGrid)||4))),
    mullions:isGlass,
    ribs:!!v.ribs,
    ribCount:Math.max(6,Math.min(72,Math.round(p(v.ribCount)||34))),
    ribMat:v.ribMat||'Acero blanco'
   }
   return transact(()=>{
    const created=add(d,make(targetK,mass.l,{
     a:mass.a.slice(),b:mass.b.slice(),h:mass.h,off:mass.off,w:faceShell.thickness,mat:v.mat,
     type:`${isGlass?'Muro cortina':isRoof?'Cubierta':'Muro'} por cara (${Math.round(vMin*100)}–${Math.round(vMax*100)}%)`,
     faceShell
    }))
    S.ids=[created.id]
    toast(`${title} creado (ID ${created.id}).`)
   },title)
  },'Crear por cara',560)
 return true
}
