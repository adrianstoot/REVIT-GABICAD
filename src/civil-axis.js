// Local east / north / elevation, metres. Heading is counterclockwise from east.
// Station is distance in the horizontal plane. Use signed curvature to admit
// line -> spiral -> arc -> spiral -> line with a continuous tangent.
const finite=(x,limit=1e8)=>Number.isFinite(x)&&Math.abs(x)<=limit
const curvature=r=>r?1/r:0
const gauss=[[.1834346424956498,.362683783378362],[.525532409916329,.3137066458778873],[.7966664774136267,.2223810344533745],[.9602898564975363,.1012285362903763]]
function planXY(seg,t){
 const {x,y,a,k,m}=seg,angle=a+k*t+m*t*t/2
 if(!m){
  if(k===0)return [x+t*Math.cos(a),y+t*Math.sin(a),a]
  const factor=2*Math.sin(k*t/2)/k
  return [x+factor*Math.cos((a+angle)/2),y+factor*Math.sin((a+angle)/2),angle]
 }
 let dx=0,dy=0
 const pieces=Math.max(1,Math.ceil(t*Math.max(Math.abs(k),Math.abs(k+m*t))))
 const step=t/pieces
 for(let i=0;i<pieces;i++)for(const [g,w] of gauss)for(const sign of [-1,1]){
  const u=(i+.5+sign*g/2)*step,q=a+k*u+m*u*u/2
  dx+=w*Math.cos(q);dy+=w*Math.sin(q)
 }
 return [x+dx*step/2,y+dy*step/2,angle]
}
const stationText=n=>(n<0?'-':'')+Math.floor(Math.abs(Math.round(n*1000))/1e6)+'+'+((Math.abs(Math.round(n*1000))%1e6)/1000).toFixed(3).padStart(7,'0')
function list(rows,vertical){
 if(!Array.isArray(rows)||!rows.length||rows.length>600)throw Error('Indica de 1 a 600 tramos por trazado.')
 for(const [i,row] of rows.entries()){
  if(!Array.isArray(row)||row.length!==3||!row.every(x=>finite(x))||row[0]<.001||row[0]>1e6)throw Error('Tramo '+(i+1)+' no válido.')
  if(vertical&&row.slice(1).some(x=>Math.abs(x)>100))throw Error('Pendiente fuera del intervalo ±100 %.')
  if(!vertical&&(row[1]*row[2]<0||row.slice(1).some(r=>r&&(Math.abs(r)<.1||row[0]/Math.abs(r)>6.28))))throw Error('Revisa el radio o divide la clotoide al pasar por curvatura cero.')
  if(i&&row[1]!==rows[i-1][2])throw Error('Discontinuidad de '+(vertical?'pendiente':'curvatura')+' en el tramo '+(i+1)+'.')
 }
}
export function axisModel(line){
 const {name,origin,station=0,heading=0,horizontal,vertical}=line
 if(!String(name??'').trim()||String(name).length>90||!Array.isArray(origin)||origin.length!==3||!origin.every(q=>finite(q))||!finite(station)||!finite(heading,360))throw Error('Comprueba el nombre, las coordenadas del origen, el ángulo y el PK.')
 list(horizontal,false);list(vertical,true)
 let [x,y,z]=origin,a=heading*Math.PI/180,s=0
 const plan=horizontal.map(([L,r0,r1])=>{
  const k=curvature(r0),m=(curvature(r1)-k)/L
  const seg={s,x,y,a,k,m,L,r0,r1,type:r0===r1?r0?'CIRCULARARC':'LINE':'CLOTHOID'}
  ;[x,y,a]=planXY(seg,L);s+=L
  return seg
 })
 const length=s
 s=0
 const profile=vertical.map(([L,p,q])=>{
  const g=p/100,h=q/100
  const seg={s,z,L,g,h,type:g===h?'CONSTANTGRADIENT':'PARABOLICARC'}
  z+=L*(g+h)/2;s+=L
  return seg
 })
 if(Math.abs(s-length)>1e-6)throw Error('La planta mide '+length.toFixed(3)+' m y el perfil '+s.toFixed(3)+' m. Las longitudes deben coincidir.')
 const at=distance=>{
  if(!finite(distance)||distance<0||distance>length+1e-7)throw Error('PK fuera del eje.')
  const r=plan.findLast(e=>e.s<=distance),v=profile.findLast(e=>e.s<=distance)
  const t=distance-r.s,u=distance-v.s
  const [x,y,a]=planXY(r,t),g=v.g+(v.h-v.g)*u/v.L
  const k=r.k+t*r.m
  return {pk:station+distance,station:stationText(station+distance),x,y,z:v.z+u*(v.g+g)/2,direction:a*180/Math.PI,slope:g*100,radius:Math.abs(k)<1e-12?0:1/k,type:r.type}
 }
 const points=new Set([0,length,...plan.map(e=>e.s),...profile.map(e=>e.s)])
 for(const e of plan){
  const n=Math.ceil(Math.max(e.L/(length/240),Math.max(Math.abs(e.k),Math.abs(e.k+e.m*e.L))*e.L/.045))
  for(let i=1;i<n;i++)points.add(e.s+e.L*i/n)
 }
 if(points.size>12000)throw Error('Divide este eje en tramos más cortos.')
 const samples=[...points].sort((a,b)=>a-b).map(at)
 return {length,plan,profile,at,samples}
}
export const axisPayload=line=>{
 if(!line.horizontal)return line
 const {plan,profile,length}=axisModel(line)
 return {name:line.name,station:line.station||0,plan,profile,length}
}
export const exampleAxis={name:'Eje 01',station:1000,origin:[0,0,12],heading:0,horizontal:[[45,0,0],[25,0,80],[50,80,80],[25,80,0],[55,0,0]],vertical:[[60,2,2],[60,2,-1],[80,-1,-1]]}
export function stationList(line,step=10){
 const {length,at,plan,profile}=axisModel(line)
 if(!finite(step)||step<=0||length/step>10000)throw Error('Ajusta el intervalo de PK a un máximo de 10 000 filas.')
 const samples=new Set([0,length,...plan.map(t=>t.s),...profile.map(t=>t.s)])
 for(let i=1;i*step<length-1e-7;i++)samples.add(i*step)
 return [...samples].sort((a,b)=>a-b).map(at)
}
export const stationCSV=rows=>'PK;Este (m);Norte (m);Cota (m);Ángulo (°);Pendiente (%);Radio (m);Geometría\r\n'+rows.map(p=>[p.station,...[p.x,p.y,p.z,p.direction,p.slope,p.radius].map(n=>n.toFixed(5).replace('.',',')),p.type].join(';')).join('\r\n')

