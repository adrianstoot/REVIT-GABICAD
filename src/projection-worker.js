import {generateSet} from './executive-set.js'
import {paperDiagram} from './paper-projection.js'
self.onmessage=({data:{doc,view,state,visible,args,phase,command}})=>{
 try{
  if(command==='issue')return self.postMessage({result:generateSet(doc,args,phase)})
  const ids=new Set(visible)
  state.visible=e=>ids.has(e.id)
  self.postMessage({result:paperDiagram(doc,view,state)})
 }catch(err){self.postMessage({error:err.message})}
}
