import {paperDiagram} from './paper-projection.js'
// Prepare DWG-quality vector views in parallel without holding up sheet editing.
export function projectionQueue(onReady){
 const entries=new Map(),pending=[]
 let running=0,url=null
 function pump(){
  while(pending.length&&running<Math.min(3,Math.max(1,(navigator.hardwareConcurrency||4)-1))){
   const entry=pending.shift()
   if(entries.get(entry.view)!==entry)continue
   const worker=new Worker(url,{name:'GABI · Proyección '+entry.view})
   running++
   let done=false
   const finish=data=>{
    if(done)return
    done=true;worker.terminate();running--;entry.job=null;entry.cancel=null
    if(entries.get(entry.view)===entry){
     if(data.result)entry.result=data.result
     else entry.error=data.error||'No se pudo proyectar esta vista.'
     entry.resolve()
     onReady(entry.view)
    }else entry.resolve()
    pump()
   }
   entry.cancel=()=>finish({})
   worker.onmessage=ev=>finish(ev.data)
   worker.onerror=ev=>finish({error:ev.message})
   try{worker.postMessage(entry.job)}catch(e){finish({error:e.message})}
  }
 }
 function diagram(d,view,s){
  const source=document.getElementById('projectionWorker')
  if(!source||d.items.length<70)return paperDiagram(d,view,s)
  if(!url)url=URL.createObjectURL(new Blob([source.textContent],{type:'text/javascript'}))
  const state={view,cam:{yaw:s.cam?.yaw,tilt:s.cam?.tilt}}
  for(const key of ['cut','flip','cutA','cutB','farClip','scale','detail','phase','phaseFilter','cats','hidden','isolate'])state[key]=s[key]
  const visible=d.items.filter(e=>!s.visible||s.visible(e)).map(e=>e.id)
  const signature=JSON.stringify([d.ifcKey,d.items,d.levels,d.colors,d.phases,d.designOptions,d.worksharing,d.lineWeights,d.scaleWeights,d.views[view],state,visible])
  let entry=entries.get(view)
  if(!entry||entry.signature!==signature){
   entries.delete(view);entry?.cancel?.()
   if(entries.size>=6){const [old,v]=entries.entries().next().value;entries.delete(old);v.cancel?.()}
   const job={doc:{...d,links:[],renders:[],assistantLog:[]},view,state,visible}
   entry={view,job,signature}
   entry.promise=new Promise(r=>entry.resolve=r)
   entries.set(view,entry);pending.push(entry);pump()
  }
  if(entry.result)return entry.result
  if(entry.error)return {...paperDiagram(d,view,s),fallback:true}
  return {w:90,h:42,scale:s.scale,job:entry.promise,svg:'<g class="hlr-loading"><rect x="-45" y="-21" width="90" height="42" stroke="#7996ab" stroke-width=".28" stroke-dasharray="2 1" fill="#fafcfe"/><text text-anchor="middle" fill="#415e74" font-size="3.1">Calculando aristas visibles…</text></g>'}
 }
 return diagram
}
