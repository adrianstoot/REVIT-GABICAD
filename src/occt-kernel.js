import {len} from './model.js'
import {wallKey} from './solid-data.js'
const cache=new Map()
const finite=v=>Number(String(v).replace(',','.'))
export async function calculateProfile(d,wall,args){
 if(location.protocol==='file:')throw Error('Abre GABI desde el servidor local para usar OCCT.')
 if(wall.occt?.recipe)throw Error('Restablece primero las operaciones del sólido.')
 if(wall.k!=='wall'||wall.pin||wall.curve||wall.faceShell||wall.slantedDeg||wall.bars||wall.cutBy?.length)throw Error('Se requiere un muro recto libre de armaduras y recortes.')
 const key=wallKey(d,wall),L=len(wall),h=wall.h
 const rise=finite(args.rise??0)
 const contour=(args.contour||((args.rise==null&&wall.occt?.contour)||[ [0,0],[L,0],[L,h-rise],...(rise?[[L/2,h]]:[]),[0,h-rise] ])).map(pair=>pair.map(finite))
 if(contour.length>3&&contour[0].join()===contour.at(-1).join())contour.pop()
 if(contour.length<3||contour.length>160||contour.some(a=>a.length!==2||!a.every(Number.isFinite)||a[0]<0||a[0]>L+1e-6||a[1]<0||a[1]>h+1e-6))throw Error('El perímetro debe quedar dentro del largo y la altura del muro.')
 const angles=[finite(args.interior??wall.occt?.angles?.[0]??0),finite(args.exterior??wall.occt?.angles?.[1]??0)]
 const openings=d.items.filter(i=>i.host===wall.id&&['door','window','opening'].includes(i.k)).map(e=>[e.t-L/2,e.off,e.w,e.h])
 const params={contour:contour.map(([x,z])=>[x-L/2,z]),thickness:wall.w,angles,openings,name:'Muro '+wall.id}
 const hash=JSON.stringify(params)
 let data=cache.get(hash)
 if(!data){
  data=await new Promise((resolve,reject)=>{
   const worker=new Worker('./occt.js',{type:'module'})
   const timer=setTimeout(()=>end(null,'Tiempo agotado al calcular el perfil.'),25000)
   function end(result,error){clearTimeout(timer);worker.terminate();if(error)reject(Error(error));else resolve(result)}
   worker.onmessage=({data})=>end(data,data.error)
   worker.onerror=()=>end(null,'Error al cargar Open CASCADE.')
   worker.postMessage(params)
  })
  if(cache.size>=8)cache.delete(cache.keys().next().value)
  cache.set(hash,data)
 }
 if(key!==wallKey(d,wall))throw Error('Ha cambiado un hueco o una dimensión del muro.')
 const {positions,indices,volume,gross}=data
 const result={contour,positions,indices,volume,gross,key,angles}
 if(args.withFiles)Object.assign(result,{svg:data.svg,step:data.step})
 return result
}
