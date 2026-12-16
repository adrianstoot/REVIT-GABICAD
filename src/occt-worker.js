import {generateFeature} from './occt-features.js'
import init from 'replicad-opencascadejs'
import {setOC,makeBox,makePolygon,basicFaceExtrusion,Vector,drawProjection,measureVolume,exportSTEP} from 'replicad'
const ready=init({locateFile:()=>new URL('occt.wasm',self.location.href).href}).then(setOC)
self.onmessage=async({data})=>{
 try{
  await ready
  if(data.recipe){self.postMessage(generateFeature(data));return}
  const {contour,thickness,openings,name,angles=[0,0]}=data
  // Local OCCT coordinates use Z for height. Extrude around the wall centre line.
  if(!(thickness>0))throw Error('Espesor de muro incorrecto.')
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
  for(let i=0;i<contour.length;i++){
   const a=contour[i],b=contour[(i+1)%contour.length]
   if(Math.hypot(a[0]-b[0],a[1]-b[1])<.0001)throw Error('Hay vértices repetidos.')
   for(let j=i+2;j<contour.length;j++){
    if(i===0&&j===contour.length-1)continue
    const c=contour[j],p=contour[(j+1)%contour.length]
    if([0,1].every(k=>Math.min(a[k],b[k])<=Math.max(c[k],p[k])&&Math.min(c[k],p[k])<=Math.max(a[k],b[k]))&&cross(a,b,c)*cross(a,b,p)<=0&&cross(c,p,a)*cross(c,p,b)<=0)throw Error('El perfil se cruza. Corrige el orden de los vértices.')
   }
  }
  if(angles.some(a=>!Number.isFinite(a)||Math.abs(a)>45))throw Error('Los ángulos deben estar entre −45° y 45°.')
  const [left,right]=angles.map(a=>Math.tan(a*Math.PI/180))
  const H=Math.max(...contour.map(p=>p[1]))
  if(thickness-H*(left+right)<.001)throw Error('Las caras se cruzan antes de llegar a la coronación.')
  const w=thickness/2+H*Math.max(-left,-right,0)+.002
  const extent=Math.max(...contour.map(p=>Math.abs(p[0])))+1
  const face=makePolygon(contour.map(([x,z])=>[x,-w,z]))
  let shape=basicFaceExtrusion(face,new Vector([0,2*w,0]))
  const half=thickness/2
  const sides=makePolygon([[-extent,-half,0],[-extent,half,0],[-extent,half-H*right,H],[-extent,-half+H*left,H]])
  shape=shape.intersect(basicFaceExtrusion(sides,new Vector([extent*2,0,0])))
  const gross=measureVolume(shape)
  if(!(gross>1e-8))throw Error('Perfil no válido. Revisa el orden y las intersecciones.')
  for(const [x,z,width,height] of openings){
   const cut=makeBox([x-width/2,-w-.005,z-.000001],[x+width/2,w+.005,z+height])
   const v=measureVolume(shape)
   shape=shape.cut(cut)
   const expected=width*height*(thickness-(left+right)*(z+height/2))
   if(expected<=0||Math.abs(v-measureVolume(shape)-expected)>Math.max(.000005,expected*.00001))throw Error('El nuevo contorno deja parte de una puerta o ventana fuera del muro.')
  }
  const v=measureVolume(shape)
  const {vertices,triangles}=shape.mesh({tolerance:.0001,angularTolerance:.1})
  const positions=[]
  for(let i=0;i<vertices.length;i+=3)positions.push(vertices[i],vertices[i+2],-vertices[i+1])
  const projection=drawProjection(shape,'front').visible
  const svg=projection.toSVG(.22)
  const step=exportSTEP([{shape,name}],{modelUnit:'m',unit:'mm'})
  self.postMessage({positions,indices:triangles,volume:v,gross,svg,step})
 }catch(e){self.postMessage({error:e.message||'No se pudo construir el sólido.'})}
}
