const {spawn}=require('node:child_process'),path=require('node:path')
const python=path.join(__dirname,'.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python')
let busy=0
module.exports=async function worker(q){
 if(!['ids','alignment','bcf','scan','rag','cad'].includes(q.op))throw Error('Operación no disponible.')
 if(busy>=2)throw Error('Procesadores ocupados. Vuelve a intentarlo en unos segundos.')
 busy++
 try{return await new Promise((resolve,reject)=>{
  const isCAD=q.op==='cad'
  if(isCAD&&(!['dwg','dxf','read'].includes(q.action)||typeof q.data!=='string'||q.data.length>86000000))return reject(Error('Solicitud CAD incorrecta.'))
  const child=isCAD?spawn(path.join(__dirname,'local-models','cad',process.platform==='win32'?'GabiCad.exe':'GabiCad'),[],{cwd:__dirname,windowsHide:true,timeout:60000}):spawn(python,['-I','-X','utf8',path.join(__dirname,'bim_worker.py')],{cwd:__dirname,windowsHide:true,timeout:180000})
  let data='',msg=''
  child.stdout.setEncoding('utf8');child.stderr.setEncoding('utf8')
  child.stdout.on('data',s=>{data+=s;if(data.length>360e6)child.kill()})
  child.stderr.on('data',s=>{msg=(msg+s).slice(-2000)})
  child.on('error',()=>reject(Error(isCAD?'Instala el conversor CAD local con el script de compilación de GABI.':'No se encontró el entorno Python .venv del servidor local.')))
  child.on('close',code=>{
   try{resolve(JSON.parse(data))}catch{reject(Error(msg.slice(-360)||'Se interrumpió el proceso BIM.'))}
  })
  child.stdin.on('error',()=>{})
  child.stdin.end(JSON.stringify(q))
 })}finally{busy--}
}
