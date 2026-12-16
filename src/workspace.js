// Snapshots are kept on this device. Payloads and the small index use a single transaction.
let handle
function db(){
 if(!handle)handle=new Promise((resolve,reject)=>{
 const request=indexedDB.open('gabi.projects',1)
 request.onupgradeneeded=()=>{
 const database=request.result
 database.createObjectStore('index',{keyPath:'key'})
 database.createObjectStore('payload')
 }
 request.onerror=()=>reject(request.error)
 request.onsuccess=()=>{request.result.onversionchange=()=>{request.result.close();handle=null};resolve(request.result)}
 })
 return handle
}
async function request(mode,write){
 const store=await db()
 return new Promise((resolve,reject)=>{
 const tx=store.transaction(['index','payload'],mode)
 const a=tx.objectStore('index'),b=tx.objectStore('payload')
 const read=write(a,b)
 tx.oncomplete=()=>resolve(read?.result)
 tx.onabort=tx.onerror=()=>reject(tx.error||Error('Almacenamiento no disponible.'))
 })
}
export async function snapshots(){
 const rows=await request('readonly',a=>a.getAll())
 return rows.sort((a,b)=>b.at-a.at)
}
export function lookup(key){return request('readonly',(_,b)=>b.get(key))}
export function forget(key){return request('readwrite',(a,b)=>{a.delete(key);b.delete(key)})}
export async function persist(data,kind='auto'){
 const base=data.ifcKey+(['219','221'].includes(data.revision)?'-'+data.revision:'')
 const key=kind==='auto'?'auto-'+base:crypto.randomUUID()
 const meta={name:data.name,key,kind,at:Date.now(),count:data.items.length,project:data.ifcKey,levelCount:data.levels.length}
 await request('readwrite',(a,b)=>{a.put(meta);b.put(data,key)})
 return key
}
export function setUpWeb({snapshot,load,dialog,modal,toast,esc,download,replaceDoc,home}){
 const rowLabel=r=>r.kind==='auto'?'Recuperación':r.kind==='file'?'Archivo':'Versión'
 async function history(currentOnly=false){
 try{
 const project=snapshot().ifcKey
 const saved=(await snapshots()).filter(r=>!currentOnly||r.project===project)
 const all=saved.map((r,i)=>`<tr><td><button class="link" data-restore="${i}" type="button">${esc(r.name)}</button></td><td>${new Date(r.at).toLocaleString('es-ES')}</td><td>${rowLabel(r)}</td><td>${r.count}</td><td><button class="standard" type="button" data-download="${i}">Guardar como…</button> <button class="standard" type="button" data-forget="${i}" aria-label="Eliminar copia local">×</button></td></tr>`).join('')
 dialog(currentOnly?'Historial del proyecto':'Proyectos recientes',`<div class="band">${currentOnly?esc(snapshot().name):'En este navegador'}</div><div class="list"><table class="savedList"><thead><tr><th>Proyecto</th><th>Modificado</th><th>Copia</th><th>Elementos</th><th></th></tr></thead><tbody>${all||'<tr><td colspan="5">Sin copias en este navegador.</td></tr>'}</tbody></table></div><p>El almacenamiento local puede borrarse al limpiar el navegador. Guarda los archivos .gbi que quieras conservar.</p><button id="versionsScope" class="standard" type="button">${currentOnly?'Todos los proyectos':'Solo el proyecto actual'}</button> <button class="standard" data-c="open" type="button">Abrir archivo…</button>`,async()=>{try{await persist(snapshot(),'version');toast('Versión guardada en este navegador.')}catch{toast('No queda espacio para una versión local. Guarda un archivo .gbi.')}},'Crear versión',780)
 modal.querySelector('#versionsScope').onclick=()=>history(!currentOnly)
 for(const button of modal.querySelectorAll('button[data-restore],button[data-download],button[data-forget]'))button.onclick=async()=>{
 const {restore,download:save,forget:remove}=button.dataset
 const entry=saved[+(restore??save??remove)]
 if(remove!==undefined){
 modal.close()
 dialog('Eliminar copia local','<p>¿Eliminar la copia de '+esc(entry.name)+' del '+new Date(entry.at).toLocaleString('es-ES')+' en este navegador?</p>',()=>{forget(entry.key).then(()=>history(currentOnly)).catch(e=>toast(e.message))},'Eliminar')
 return
 }
 const raw=await lookup(entry.key)
 if(!raw)return history(currentOnly)
 if(save!==undefined)return download(JSON.stringify(raw),entry.name+'.gbi')
 modal.close();replaceDoc(()=>{try{load(raw)}catch(e){toast(e.message)}})
 }
 }catch(err){toast('No se pudo acceder al historial local. '+err.message)}
 }
 document.addEventListener('dragover',e=>{if(e.dataTransfer?.types.includes('Files'))e.preventDefault()})
 document.addEventListener('drop',e=>{
 if(!e.dataTransfer?.files.length)return
 e.preventDefault()
 if(modal.open)return
 const file=e.dataTransfer.files[0]
 if(!/\.gbi$/i.test(file.name))return toast('Para abrir un proyecto, arrastra un archivo .gbi. Para otros formatos usa Insertar.')
 replaceDoc(async()=>{try{load(JSON.parse(await file.text()))}catch(err){toast(err.message)}})
 })
 if(['http:','https:'].includes(location.protocol)&&navigator.serviceWorker&&window.isSecureContext)
 navigator.serviceWorker.register('./sw.js').catch(()=>{})
 return {history}
}
