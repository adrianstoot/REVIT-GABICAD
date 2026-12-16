// Mechanical, plumbing and electrical equipment. Ports are defined in metres, relative to reference level.
export const equipment={
 placeholder:['Marcadores de conducto','Conducto provisional','line',.4,.3,2.45],
 pipePlace:['Marcadores de tubería','Tubería provisional','line',.09,.09,2.5],
 flexPipe:['Tuberías flexibles','Tubo flexible','line',.09,.09,2.5],
 trayFitting:['Uniones de bandeja','Codo de bandeja','point',.25,.08,2.4],
 conduitFitting:['Uniones de tubo','Codo eléctrico','point',.065,.065,2.5875],
 fitduct:['Uniones de conducto','Codo rectangular','point',.46,.36,2.42],
 ductaccessory:['Accesorios de conducto','Compuerta de regulación','point',.55,.38,2.41],
 flex:['Conductos flexibles','Conducto circular flexible','line',.22,.22,2.49],
 air:['Terminales de aire','Difusor de techo','point',.62,.16,2.52],
 fabrication:['Piezas de fabricación','Tramo rectangular','line',.45,.32,2.44],
 machine:['Equipos mecánicos','Unidad de climatización','point',1.45,.58,2.31],
 fitting:['Uniones de tubería','Manguito','point',.14,.14,2.475],
 pipeaccessory:['Accesorios de tubería','Válvula de corte','point',.18,.18,2.455],
 plumbing:['Aparatos sanitarios','Lavabo sobre pedestal','point',.66,.86,0],
 sprinkler:['Rociadores','Rociador suspendido','point',.13,.14,2.475],
 panel:['Equipos eléctricos','Cuadro de distribución','point',.62,.92,1.05],
 device:['Dispositivos','Toma de corriente','point',.12,.14,.32],
 conduit:['Tubos eléctricos','Tubo de protección','line',.055,.055,2.5925]
}
const systems={Climatización:['duct','placeholder','fitduct','ductaccessory','flex','air','fabrication','machine'],Fontanería:['pipe','pipePlace','flexPipe','fitting','pipeaccessory','plumbing','sprinkler'],Electricidad:['cable','trayFitting','conduitFitting','tray','conduit','light','panel','device']}
export const domain=k=>Object.keys(systems).find(d=>systems[d].includes(k))
export const systemNames={Climatización:['Aire de impulsión','Aire de retorno','Aire de extracción'],Fontanería:['Agua fría','Agua caliente','Saneamiento','Protección contra incendios'],Electricidad:['Alumbrado','Fuerza','Datos']}
export const serviceMat=k=>({Climatización:'Azul',Fontanería:'Cobre',Electricidad:'Grafito'})[domain(k)]
export const network=e=>e.system||systemNames[domain(e.k)]?.[0]
export const isEquipment=k=>equipment[k]?.[2]==='point'||k==='light'
export function pipeDrop(e,t=1){
 return e.b&&['pipe','flexPipe'].includes(e.k)?t*Math.hypot(e.b[0]-e.a[0],e.b[1]-e.a[1])*(Number(e.slopePct)||0)/100:0
}
export function portLevel(d,e,t=0){return d.levels[e.l].y+e.off+e.h/2-pipeDrop(e,t)}
import {connectionGraph} from './family-ports.js'
export function connections(d){
 return connectionGraph(d,{domain,network,systemNames,portLevel,pipeDrop})
}
export function installations(d,add,make){
 for(let l=0;l<2;l++){
  const put=(k,x,z,y,u,v,opts={})=>{
   let e=make(k,l,{a:[x,z],serviceDemo:true,...opts})
   if(u!==undefined)e.b=[u,v]
   e.off=+(y-e.h/2).toFixed(4)
   return add(d,e)
  }
  // =========================================================================
  // STRATIFIED 3-BAND CONSTRUCTIVE MEP DESIGN (ASHRAE / CTE / NFPA-13):
  // - 100% clear of the stairwell void (X in [-2.25..-0.87], Z in [-3.90..+0.60])
  // - Band 1 (Top, Y=2.88m):    Electrical Cable Tray (Z=+2.05) + LED Grid
  // - Band 2 (Mid, Y=2.62m):    HVAC Supply Ducts (Z=+0.95) + AHU + Diffusers
  // - Band 3 (Bottom, Y=2.26m): Fire Sprinklers Header (Z=+1.55) + Pendent Heads
  // - Vertical Shaft Risers (l=0 -> l=1) in technical core East of stairs
  // =========================================================================

  // 1. HVAC SUPPLY NETWORK (Band 2 · Y_center = 2.62 m · [2.49..2.75 m])
  const yHvac=2.62
  put('machine',.65,-2.95,yHvac,undefined,undefined,{w:1.30,h:.44,type:'UTA Climatizadora 660 l/s'})
  put('duct',.65,-2.95,yHvac,.65,.95,{w:.36,h:.26,type:'Impulsión principal UTA 360×260'})
  put('duct',-6.55,.95,yHvac,6.55,.95,{w:.36,h:.26,type:'Troncal impulsión 360×260'})
  put('fitduct',.65,.95,yHvac,undefined,undefined,{w:.40,h:.28,dir:-1,type:'Te rectangular impulsión'})
  // South HVAC branches (Salón & Comedor)
  for(const x of [-6.55,-3.75,3.75,6.55]){
   const isEnd=Math.abs(x)>6
   put('duct',x,.95,yHvac,x,2.65,{w:.28,h:.24,type:'Ramal impulsión 280×240'})
   put('fitduct',x,.95,yHvac,undefined,undefined,{w:.38,h:.27,elbow:isEnd,bend:x<0?1:-1,dir:1,type:isEnd?'Codo 90° impulsión':'Te derivación sur'})
   put('ductaccessory',x,1.72,yHvac,undefined,undefined,{w:.30,h:.26,rot:Math.PI/2,type:'Compuerta motorizada regulación'})
   put('air',x,2.65,yHvac,undefined,undefined,{w:.56,h:.26,load:110,type:'Difusor 4 vías + plenum'})
  }
  // North HVAC branches (Estudio/Vestidor & Cocina/Baño — 100% clear of stairwell!)
  for(const x of [-5.10,5.10]){
   put('duct',x,.95,yHvac,x,-2.85,{w:.28,h:.24,type:'Ramal impulsión norte 280×240'})
   put('fitduct',x,.95,yHvac,undefined,undefined,{w:.38,h:.27,dir:-1,type:'Te derivación norte'})
   put('ductaccessory',x,-.85,yHvac,undefined,undefined,{w:.30,h:.26,rot:Math.PI/2,type:'Compuerta motorizada regulación'})
   put('air',x,-2.85,yHvac,undefined,undefined,{w:.56,h:.26,rot:Math.PI,load:110,type:'Difusor 4 vías + plenum'})
  }

  // 2. FIRE PROTECTION / WET SPRINKLER NETWORK (Band 3 · Y_center = 2.26 m · 190 mm below HVAC!)
  const yPipe=2.26
  const fireSys='Protección contra incendios'
  put('pipe',-7.15,1.55,yPipe,7.15,1.55,{w:.08,h:.08,system:fireSys,type:'Colector PCI acero DN80'})
  put('pipeaccessory',1.40,1.55,yPipe,undefined,undefined,{w:.18,h:.16,system:fireSys,type:'Válvula de corte sector PCI'})
  // South sprinkler branches
  for(const x of [-7.15,-3.05,3.05,7.15]){
   const isEnd=Math.abs(x)>7
   put('fitting',x,1.55,yPipe,undefined,undefined,{w:.13,h:.11,elbow:isEnd,bend:x<0?1:-1,dir:1,system:fireSys,type:isEnd?'Codo 90° PCI':'Te derivación PCI'})
   put('pipe',x,1.55,yPipe,x,2.92,{w:.055,h:.055,system:fireSys,type:'Ramal rociador DN50'})
   put('sprinkler',x,2.92,yPipe,undefined,undefined,{w:.12,h:.14,system:fireSys,type:'Rociador colgante K80'})
  }
  // North sprinkler branches (Estudio & Cocina)
  for(const x of [-5.85,5.85]){
   put('fitting',x,1.55,yPipe,undefined,undefined,{w:.13,h:.11,dir:-1,system:fireSys,type:'Te derivación norte PCI'})
   put('pipe',x,1.55,yPipe,x,-2.95,{w:.055,h:.055,system:fireSys,type:'Ramal rociador norte DN50'})
   put('sprinkler',x,-2.95,yPipe,undefined,undefined,{w:.12,h:.14,system:fireSys,type:'Rociador colgante K80'})
  }

  // 3. ELECTRICAL TRAY & COORDINATED LED GRID (Band 1 · Y_center = 2.88 m · 100 mm above HVAC!)
  const yElec=2.88
  put('tray',-5.80,2.05,yElec,5.80,2.05,{w:.20,h:.06,mat:'Aluminio',type:'Bandeja portacables perforada 200×60'})
  // Inline tray luminaires centered between HVAC branches (Salón & Comedor)
  for(const x of [-5.10,5.10]){
   put('light',x,2.05,yElec,undefined,undefined,{w:.56,h:.06,load:24,type:'Panel LED 600×600'})
  }
  // South-room North-corridor LED branches (Z=+0.10, clear of ducts & partitions)
  for(const x of [-5.80,-3.40,3.40,5.80]){
   const isEnd=Math.abs(x)>5.5
   put('trayFitting',x,2.05,yElec,undefined,undefined,{w:.22,h:.065,mat:'Aluminio',elbow:isEnd,bend:x<0?1:-1,dir:-1,type:'Derivación bandeja'})
   put('cable',x,2.05,yElec,x,.10,{w:.035,h:.035,mat:'Grafito',type:'Línea alumbrado libre halógenos'})
   put('light',x,.10,yElec,undefined,undefined,{w:.56,h:.06,load:24,type:'Panel LED 600×600'})
  }
  // North-room LED branches (Estudio & Cocina at X=±4.35, Z=-2.95 — 750 mm clear of HVAC diffusers!)
  for(const x of [-4.35,4.35]){
   put('trayFitting',x,2.05,yElec,undefined,undefined,{w:.22,h:.065,mat:'Aluminio',dir:-1,type:'Derivación bandeja norte'})
   put('cable',x,2.05,yElec,x,-2.95,{w:.035,h:.035,mat:'Grafito',type:'Línea alumbrado norte'})
   put('light',x,-2.95,yElec,undefined,undefined,{w:.56,h:.06,load:24,type:'Panel LED 600×600'})
  }

  // 4. VERTICAL INTER-FLOOR TECHNICAL SHAFT RISERS (connect Nivel 1 <-> Nivel 2 seamlessly!)
  if(l===0){
   add(d,make('riser',0,{a:[.65,-2.95],w:.28,h:3.30,off:yHvac,mat:'Azul',system:'Aire de impulsión',serviceDemo:true,type:'Montante vertical HVAC Ø280'}))
   add(d,make('riser',0,{a:[1.40,1.55],w:.09,h:3.30,off:yPipe,mat:'Cobre',system:fireSys,serviceDemo:true,type:'Columna seca / Montante PCI DN90'}))
   add(d,make('riser',0,{a:[1.40,2.05],w:.12,h:3.30,off:yElec,mat:'Aluminio',system:'Alumbrado',serviceDemo:true,type:'Montante eléctrica general'}))
  }
 }
}
export function equipmentGeometry(e,tools){
 const {box,rod,line,c,h,w,frame,steel}=tools
 const k=e.k,t=w/2,y=h/2
 if(k==='air'){
  // Realistic galvanized top plenum box (connects cleanly to duct) + stepped 4-way ceiling diffuser grille below!
  const pH=h*.55,gH=h*.28
  box(0,h-pH/2,0,w*.68,pH,w*.68,steel)
  box(0,h-pH/2,-w*.35,w*.48,pH*.86,.035,frame)
  box(0,gH/2,0,w,gH,w,'#dce4e8')
  for(let side of [-1,1]){
   box(t*side,gH/2,0,.028,gH+.014,w,frame);box(0,gH/2,t*side,w,gH+.014,.028,frame)
  }
  for(let i=-3;i<=3;i++)box(0,gH+.006,i*w/9,w*.82,.014,.014,frame)
 }else if(k==='light'){
  box(0,y,0,w,h,w,e.mat&&e.mat!=='Blanco'?c:'#fff2a2')
  for(let side of [-1,1]){
   box(t*side,y,0,.028,h+.014,w,frame);box(0,y,t*side,w,h+.014,.028,frame)
  }
 }else if(k==='machine'||k==='panel'){
  const d=k==='machine'?w*.55:.18
  box(0,y,0,w,h,d,'#d7dcde')
  for(let i=0;i<6;i++)box(-w*.19,h*(.45+i*.07),d/2,w*.4,h*.026,.022,frame,false)
  box(w*.27,h*.67,d/2,w*.22,h*.21,.028,frame)
  box(w*.27,h*.67,d/2+.018,w*.14,h*.09,.016,'#7ec683')
  if(k==='machine'){
   for(let i=0;i<9;i++)box(0,h,d*(i-4)/11,w*.82,.014,.026,steel,false)
   // Front galvanized discharge supply collar flange where main duct connects seamlessly
   box(0,y,d/2+.04,.40,.30,.08,steel)
  }
 }else if(k==='plumbing'){
  box(0,h*.4,0,w*.35,h*.8,w*.3,'#e3e3df')
  box(0,h*.88,0,w,h*.24,w*.76,'#fafafa')
  box(0,h,0,w*.68,.02,w*.44,'#acc4ca')
  rod([0,h,-w*.25],[0,h+.17,-w*.25],.024,steel)
  rod([0,h+.17,-w*.25],[0,h+.17,0],.024,steel)
 }else if(k==='sprinkler'){
  // Pendent sprinkler drop cleanly hanging downward from branch pipe centerline
  rod([0,y,0],[0,-h*.45,0],t*.28,'#b63d27')
  rod([0,-h*.45,0],[0,-h*.60,0],t*.72,steel)
 }else if(k==='trayFitting'||k==='fitduct'){
  box(0,y,0,w,h,w,c)
 }else if(k==='conduitFitting'||k==='fitting'){
  rod([-t,y,0],[t,y,0],h/2,c)
 }else if(k==='pipeaccessory'){
  rod([-t,y,0],[t,y,0],h*.35,c)
  rod([0,y,0],[0,h+.07,0],.022,steel);rod([0,h+.07,0],[0,h+.10,0],.095,'#cc302b')
 }else if(k==='ductaccessory'){
  // Sleek inline flanged balancing damper + compact side-mounted motorized actuator
  box(0,y,0,.20,h+.01,w+.01,steel)
  box(-.10,y,0,.028,h+.04,w+.04,frame)
  box(.10,y,0,.028,h+.04,w+.04,frame)
  box(0,y,w/2+.055,.12,.14,.09,'#e89c28')
 }else{
  box(0,y,0,w,h,w,c)
  if(k==='device')for(let s of [-1,1])box(s*w*.2,y,t,.014,.02,.014,frame)
 }
}
