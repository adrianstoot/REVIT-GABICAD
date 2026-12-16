// DXF R2010 CAD Interchange (AIA / ISO 13567 LAYER table + ACI colors + LWPOLYLINE + ARC + CIRCLE + LINE + DIMENSION + TEXT)
import {along,angle,len,height} from './model.js'
import {planPanels,doorPlan,layerReturns} from './wall-apertures.js'
import {computeLevelWallMiters} from './wall-joins.js'

const layerMap={
 wall:['A-WALL',7],glass:['A-GLAZ',4],door:['A-DOOR',30],window:['A-GLAZ',4],
 floor:['A-FLOR',8],roof:['A-ROOF',1],ceiling:['A-CLNG',9],room:['A-AREA',3],
 column:['S-COLS',2],beam:['S-BEAM',2],truss:['S-TRUS',5],footing:['S-FNDN',8],
 grid:['S-GRID',8],duct:['M-DUCT',5],pipe:['P-PIPE',30],cable:['E-POWR',1],
 tray:['E-TRAY',6],light:['E-LITE',2],dim:['A-ANNO-DIMS',5],text:['A-ANNO-TEXT',7],
 site:['C-TOPO',3],stairs:['A-FLOR-STRS',7]
}

export function toDXF(d,l){
 const out=[
  '0','SECTION','2','HEADER',
  '9','$ACADVER','1','AC1024',
  '9','$INSUNITS','70','6',
  '0','ENDSEC',
  '0','SECTION','2','TABLES',
  '0','TABLE','2','LAYER','70',String(Object.keys(layerMap).length+4)
 ]
 const seenLayers=new Set()
 const addLayer=(name,aci=7)=>{
  const up=name.toUpperCase()
  if(seenLayers.has(up))return
  seenLayers.add(up)
  out.push(0,'LAYER',2,up,70,0,62,aci,6,'CONTINUOUS')
 }
 for(const [n,aci] of Object.values(layerMap))addLayer(n,aci)
 addLayer('TRUSS_TOP',5);addLayer('TRUSS_BOTTOM',5);addLayer('TRUSS_VERTICAL',5);addLayer('TRUSS_DIAGONAL',5)
 out.push('0','ENDTAB','0','ENDSEC','0','SECTION','2','ENTITIES')

 const lyr=k=>layerMap[k]?.[0]||k.toUpperCase()
 function line(layer,a,b,y=0,v=y){
  out.push(0,'LINE',8,layer.toUpperCase(),10,+a[0].toFixed(5),20,+(-a[1]).toFixed(5),30,+y.toFixed(5),11,+b[0].toFixed(5),21,+(-b[1]).toFixed(5),31,+v.toFixed(5))
 }
 function lwpoly(layer,pts,closed=true){
  out.push(0,'LWPOLYLINE',8,layer.toUpperCase(),90,pts.length,70,closed?1:0)
  for(const p of pts)out.push(10,+p[0].toFixed(5),20,+(-p[1]).toFixed(5))
 }
 function circle(layer,c,r,y=0){
  out.push(0,'CIRCLE',8,layer.toUpperCase(),10,+c[0].toFixed(5),20,+(-c[1]).toFixed(5),30,+y.toFixed(5),40,+r.toFixed(5))
 }
 function arc(layer,c,r,a0,a1,y=0){
  out.push(0,'ARC',8,layer.toUpperCase(),10,+c[0].toFixed(5),20,+(-c[1]).toFixed(5),30,+y.toFixed(5),40,+r.toFixed(5),50,+a0.toFixed(2),51,+a1.toFixed(2))
 }

 const miters=computeLevelWallMiters(d.items.filter(e=>e.k==='wall'&&e.l===l&&!e.curve))
 for(let e of d.items){
  if(e.l!==l&&e.k!=='grid')continue
  let k=e.k,a=e.a,b=e.b,z=height(d,e),L=lyr(k)
  if(k==='truss'){
   let n=Math.max(1,Math.min(e.bays||8,120))
   line('TRUSS_TOP',a,b,z+e.h);line('TRUSS_BOTTOM',a,b,z)
   for(let i=0;i<=n;i++){
    let p=along(e,len(e)*i/n),q=along(e,len(e)*(i+1)/n)
    line('TRUSS_VERTICAL',p,p,z,z+e.h)
    if(i<n)line('TRUSS_DIAGONAL',p,q,z+i%2*e.h,z+(1-i%2)*e.h)
   }
  }else if(e.poly?.length>=3){
   lwpoly(L,e.poly,true)
   e.poly.forEach((v,i)=>line(L,v,e.poly[(i+1)%e.poly.length],z))
  }else if(['floor','roof','room','mass','site','pool','ceiling'].includes(k)){
   let c=[a,[b[0],a[1]],b,[a[0],b[1]]]
   lwpoly(L,c,true)
   c.forEach((v,i)=>line(L,v,c[(i+1)%4],z))
  }else if(k==='wall'){
   const holes=d.items.filter(o=>o.host===e.id&&['door','window','opening'].includes(o.k))
   const m=miters.get(e.id)
   for(const panel of planPanels(e,holes,m))panel.forEach((v,i)=>line(L,v,panel[(i+1)%panel.length],z))
   for(const patch of layerReturns(e,holes,m))lwpoly('A-WALL-FNSH',patch.poly)
  }else if(k==='door'&&e.host){
   const {hinge,tip,arc:sweep}=doorPlan(e,d.items.find(i=>i.id===e.host)?.w||.18)
   const theta=p=>(Math.atan2(hinge[1]-p[1],p[0]-hinge[0])*180/Math.PI+360)%360
   const a0=theta(sweep[0]),a1=theta(tip),reverse=(a1-a0+360)%360>180
   line(L,hinge,tip,z)
   arc(L,hinge,e.w,reverse?a1:a0,reverse?a0:a1,z)
  }else if(k==='grid'&&b){
   line(L,a,b,z)
   circle(L,along(e,-.45),.35,z)
  }else if(k==='dim'&&b){
   line(L,a,b,z)
   const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2]
   out.push(0,'TEXT',8,L,10,+mid[0].toFixed(4),20,+(-mid[1]).toFixed(4),30,+z.toFixed(4),40,.2,1,len(e).toFixed(2)+' m')
  }else if(b)line(L,a,b,z)
  else if(k==='column'||k==='tree')circle(L,a,Math.max(.1,e.w/2),z)
  else if(e.w>.01)line(L,along(e,-e.w/2),along(e,e.w/2),z)
  if(e.label)out.push(0,'TEXT',8,'A-ANNO-TEXT',10,+a[0].toFixed(4),20,+(-a[1]).toFixed(4),30,+z.toFixed(4),40,.22,1,e.label.replace(/[\r\n]/g,' '))
 }
 return [...out,0,'ENDSEC',0,'EOF',''].join('\r\n')
}

export {readModelSpace as readDXF} from './cad-read.js'
