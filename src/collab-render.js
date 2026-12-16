// Phase IX & X: Dual-Transport Real-Time Multi-PC CRDT Worksharing Engine
// (RFC 6455 LAN/Cloud WebSocket Central Server + BroadcastChannel fallback + LWW-Element-Set Merge +
// Live Element Locks / Borrow Requests) & Physical IBL PMREM / ACES Filmic Tone Mapping Engine!
import * as T from 'three'

// ============================================================================
// 1. REAL-TIME MULTI-PC CRDT WORKSHARING ENGINE (WEBSOCKET LAN + BROADCASTCHANNEL)
// ============================================================================
export function defaultCollabWsUrl(){
 if(typeof location==='undefined'||!['http:','https:'].includes(location.protocol))return ''
 return (location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/ws/collab'
}

export function createCollabSync({onConflict,onRemoteDelta,onPresence,onRequest,onCentralDoc,onStatus}){
 const clientId='u_'+Math.random().toString(36).slice(2,9)
 const peers=new Map()
 const seenMsgIds=new Set()
 let channel=null,ws=null,wsUrl='',wsState='disconnected',reconnectTimer=null
 let lamport=0,activeProject='',activeUser='Arquitecto',centralRev=0,locks=[]

 function rememberMsg(msgId){
  if(!msgId)return true
  if(seenMsgIds.has(msgId))return false
  seenMsgIds.add(msgId)
  if(seenMsgIds.size>400){
   const first=seenMsgIds.values().next().value
   seenMsgIds.delete(first)
  }
  return true
 }

 function notifyStatus(){
  onStatus?.(getStatus())
 }

 function handleIncoming(msg,transport){
  if(!msg||msg.clientId===clientId)return
  if(msg.msgId&&!rememberMsg(msg.msgId))return
  lamport=Math.max(lamport,msg.clock||0)+1

  if(Array.isArray(msg.locks))locks=msg.locks
  if(msg.type==='CONFLICT'){onConflict?.(msg);return}
  if(msg.type==='WELCOME'||msg.type==='ROSTER'){
   centralRev=msg.rev??centralRev
   if(Array.isArray(msg.locks))locks=msg.locks
   peers.clear()
   for(const p of msg.peers||[])if(p.clientId!==clientId)peers.set(p.clientId,p)
   onPresence?.([...peers.values()],locks,centralRev)
   notifyStatus()
  }else if(msg.type==='HELLO'||msg.type==='HEARTBEAT'){
   peers.set(msg.clientId,{clientId:msg.clientId,user:msg.user,ip:msg.fromIp||'local',lastSeen:Date.now(),selectedIds:msg.selectedIds||[]})
   if(msg.type==='HELLO'&&transport==='bc')post({type:'HEARTBEAT',user:activeUser})
   onPresence?.([...peers.values()],locks,centralRev)
  }else if(msg.type==='DELTA'){
   peers.set(msg.clientId,{clientId:msg.clientId,user:msg.user,ip:msg.fromIp||'local',lastSeen:Date.now(),selectedIds:msg.selectedIds||[]})
   onRemoteDelta?.(msg)
  }else if(msg.type==='BORROW_REQ'||msg.type==='BORROW_REPLY'){
   if(Array.isArray(msg.locks))locks=msg.locks
   onRequest?.(msg)
  }else if(msg.type==='SYNC_ACK'){
   centralRev=msg.rev??centralRev
   if(Array.isArray(msg.locks))locks=msg.locks
   notifyStatus()
  }else if(msg.type==='LATEST_CENTRAL'||msg.type==='CENTRAL_UPDATED'){
   centralRev=msg.rev??centralRev
   if(Array.isArray(msg.locks))locks=msg.locks
   if(msg.doc)onCentralDoc?.(msg)
   notifyStatus()
  }
 }

 function openWs(url){
  if(!url||typeof WebSocket==='undefined')return
  if(ws){try{ws.onclose=null;ws.close()}catch{};ws=null}
  wsUrl=url;wsState='connecting';notifyStatus()
  try{
   const sock=new WebSocket(url)
   ws=sock
   sock.onopen=()=>{
    if(ws!==sock)return
    wsState='connected'
    const joinMsg={type:'JOIN',project:activeProject,user:activeUser,clientId,clock:++lamport,ts:Date.now()}
    try{sock.send(JSON.stringify(joinMsg))}catch{}
    notifyStatus()
   }
   sock.onmessage=ev=>{
    try{handleIncoming(JSON.parse(ev.data),'ws')}catch{}
   }
   sock.onerror=()=>{/* handled on close */}
   sock.onclose=()=>{
    if(ws!==sock)return
    ws=null;wsState='disconnected';notifyStatus()
    if(activeProject&&wsUrl){
     clearTimeout(reconnectTimer)
     reconnectTimer=setTimeout(()=>{if(activeProject&&wsUrl)openWs(wsUrl)},2500)
    }
   }
  }catch{wsState='disconnected';notifyStatus()}
 }

 function connect(projectName,userName='Arquitecto',customWsUrl){
  disconnect()
  activeProject=projectName||'Proyecto1'
  activeUser=userName||'Arquitecto'
  const targetWs=customWsUrl!==undefined?customWsUrl:defaultCollabWsUrl()
  if(targetWs)openWs(targetWs)
  if(typeof BroadcastChannel!=='undefined'){
   try{
    channel=new BroadcastChannel('gabi-revit-central:'+activeProject)
    channel.onmessage=ev=>handleIncoming(ev.data,'bc')
    post({type:'HELLO',user:activeUser})
   }catch{channel=null}
  }
  notifyStatus()
  return {connected:!!(channel||ws),clientId,wsUrl:targetWs}
 }

 function post(payload){
  lamport++
  const msgId=clientId+'_'+lamport
  rememberMsg(msgId)
  const full={...payload,project:activeProject,clientId,msgId,clock:lamport,ts:Date.now()}
  let sent=false
  if(ws&&ws.readyState===1){
   try{ws.send(JSON.stringify(full));sent=true}catch{}
  }
  if(!sent&&channel){
   try{channel.postMessage(full);sent=true}catch{}
  }
  return sent
 }

 // Compute exact element-level CRDT delta between previous doc and next doc
 function computeCRDTDelta(prevItems,nextItems,user='Arquitecto'){
  const prevMap=new Map((prevItems||[]).map(e=>[e.id,e]))
  const nextMap=new Map((nextItems||[]).map(e=>[e.id,e]))
  const upsert=[],removed=[]
  for(const [id,e] of nextMap){
   const old=prevMap.get(id)
   if(!old||JSON.stringify(old)!==JSON.stringify(e))upsert.push({...e,_lwwClock:lamport+1,_lwwUser:user})
  }
  for(const id of prevMap.keys())if(!nextMap.has(id))removed.push(id)
  return {upsert,removed}
 }

 // Conflict-free LWW-Element-Set merge of incoming remote delta into local document!
 function mergeCRDTDelta(doc,delta){
  if(!delta||(!delta.upsert?.length&&!delta.removed?.length))return 0
  const byId=new Map(doc.items.map(e=>[e.id,e]))
  let applied=0
  for(const item of delta.upsert||[]){
   const local=byId.get(item.id)
   if(!local||(item._lwwClock||0)>=(local._lwwClock||0)){
    byId.set(item.id,structuredClone(item))
    doc.seq=Math.max(doc.seq,item.id)
    applied++
   }
  }
  for(const rid of delta.removed||[]){
   if(byId.delete(rid))applied++
  }
  if(applied)doc.items=[...byId.values()]
  return applied
 }

 function broadcastEdit(prevItems,nextItems,user=activeUser,selectedIds=[]){
  if(!channel&&!(ws&&ws.readyState===1))return null
  const delta=computeCRDTDelta(prevItems,nextItems,user)
  if(!delta.upsert.length&&!delta.removed.length)return null
  post({type:'DELTA',user,selectedIds,delta})
  return delta
 }

 function syncCentral(docSnapshot,comment='',relinquish=true){
  return post({type:'SYNC_CENTRAL',baseRev:centralRev,user:activeUser,comment,relinquish,doc:docSnapshot})
 }

 function reloadLatest(){
  return post({type:'RELOAD_LATEST',user:activeUser})
 }

 function relinquishAll(){
  return post({type:'RELINQUISH',user:activeUser})
 }

 function getStatus(){
  return {
   clientId,project:activeProject,user:activeUser,
   wsState,wsUrl,transport:wsState==='connected'?'WebSocket LAN/Multi-PC':channel?'BroadcastChannel Local':'Sin conexión',
   peers:[...peers.values()],locks:[...locks],centralRev
  }
 }

 function disconnect(){
  clearTimeout(reconnectTimer);reconnectTimer=null
  if(ws){try{ws.onclose=null;ws.close()}catch{};ws=null}
  wsState='disconnected'
  if(channel){try{channel.close()}catch{};channel=null}
  peers.clear();locks=[]
 }

 return {
  clientId,connect,disconnect,broadcastEdit,computeCRDTDelta,mergeCRDTDelta,
  syncCentral,reloadLatest,relinquishAll,getStatus,
  requestBorrow:(ids,user=activeUser)=>post({type:'BORROW_REQ',ids,user}),
  replyBorrow:(ids,approved,user=activeUser)=>post({type:'BORROW_REPLY',ids,approved,user}),
  getPeers:()=>[...peers.values()],
  getLocks:()=>[...locks]
 }
}

// ============================================================================
// 2. PHYSICAL IBL ENVIRONMENT MAP (PMREM SKY + SUN) & ACES FILMIC PBR LIGHTING
// ============================================================================
let cachedEnvMap=null,cachedEnvRenderer=null

export function getPhysicalIBLMap(renderer){
 if(cachedEnvMap&&cachedEnvRenderer===renderer)return cachedEnvMap
 try{
  const pmrem=new T.PMREMGenerator(renderer)
  pmrem.compileEquirectangularShader()
  const c=document.createElement('canvas');c.width=256;c.height=128
  const g=c.getContext('2d')
  const grad=g.createLinearGradient(0,0,0,128)
  grad.addColorStop(0,'#1e5fa8')
  grad.addColorStop(.32,'#62a4df')
  grad.addColorStop(.49,'#dceefa')
  grad.addColorStop(.52,'#d4d9d2')
  grad.addColorStop(1,'#7d8578')
  g.fillStyle=grad;g.fillRect(0,0,256,128)
  const sg=g.createRadialGradient(186,34,2,186,34,24)
  sg.addColorStop(0,'rgba(255,253,242,1)')
  sg.addColorStop(.45,'rgba(255,244,214,0.65)')
  sg.addColorStop(1,'rgba(255,240,200,0)')
  g.fillStyle=sg;g.fillRect(150,0,72,72)
  for(const [cx,cy,rx,ry] of [[68,36,44,10],[134,42,36,8],[215,44,32,8]]){
   const cg=g.createRadialGradient(cx,cy,2,cx,cy,rx)
   cg.addColorStop(0,'rgba(255,255,255,0.65)');cg.addColorStop(1,'rgba(255,255,255,0)')
   g.save();g.scale(1,ry/rx);g.fillStyle=cg;g.beginPath();g.arc(cx,cy*(rx/ry),rx,0,Math.PI*2);g.fill();g.restore()
  }
  const tex=new T.CanvasTexture(c)
  tex.mapping=T.EquirectangularReflectionMapping
  tex.colorSpace=T.SRGBColorSpace
  const envRT=pmrem.fromEquirectangular(tex)
  tex.dispose();pmrem.dispose()
  cachedEnvMap=envRT.texture
  cachedEnvRenderer=renderer
  return cachedEnvMap
 }catch{
  return null
 }
}

export function applyPhysicalPBRStudio(renderer,scene,S){
 const isPBR=['Realista','Trazado de rayos'].includes(S.style)
 if(isPBR){
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=Number(S.renderExposure)||1.06
  scene.environment=getPhysicalIBLMap(renderer)
 }else{
  renderer.toneMapping=T.NoToneMapping
  renderer.toneMappingExposure=1.0
  scene.environment=null
 }
}
