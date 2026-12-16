// Records a broadcast-clean, pure-software (exact 60s, 1600x900, 30fps H.264 MP4) executive demo video
// of GABI 2027 showing live local RTX 2070 GPU gabi-architect:4b executing 3 complex pure-MEP actions
// in natural Spanish on the reconstructed 3D Coordinación MEP model — ZERO browser/OS chrome, ZERO overlay text!
import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {chromium} from 'playwright'

const APP_URL='http://127.0.0.1:48727/'
const OUT_MP4=path.resolve('..','GABI_2027_Agente_MEP_Demo.mp4')
const TMP_DIR=path.resolve('output','video-frames-raw')
const KF_DIR=path.resolve('output','video-frames')
fs.rmSync(TMP_DIR,{recursive:true,force:true})
fs.mkdirSync(TMP_DIR,{recursive:true})
fs.mkdirSync(KF_DIR,{recursive:true})

async function prewarmOllama(){
 try{
  await fetch('http://127.0.0.1:11434/api/generate',{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({model:'gabi-architect:4b',prompt:'OK',stream:false,keep_alive:'30m',options:{num_predict:1}})
  })
 }catch{}
}

async function smoothMove(page,from,to,steps=24,ms=400){
 for(let i=1;i<=steps;i++){
  const t=i/steps
  const e=t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2
  const x=from[0]+(to[0]-from[0])*e
  const y=from[1]+(to[1]-from[1])*e
  await page.mouse.move(x,y)
  await page.waitForTimeout(Math.max(8,Math.round(ms/steps)))
 }
 return to
}

async function smoothClick(page,curPos,selector,moveMs=400){
 const loc=page.locator(selector).first()
 const box=await loc.boundingBox()
 if(!box)throw new Error('Missing element for click: '+selector)
 const target=[box.x+box.width/2,box.y+box.height/2]
 await smoothMove(page,curPos,target,22,moveMs)
 await page.evaluate(([x,y])=>window.__gabiClickRipple?.(x,y),target)
 await page.mouse.click(target[0],target[1])
 return target
}

async function smoothOrbit(page,curPos,cx,cy,dx,dy,steps=40,ms=1900){
 let p=await smoothMove(page,curPos,[cx,cy],16,300)
 await page.mouse.down({button:'left'})
 for(let i=1;i<=steps;i++){
  const t=i/steps
  const e=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2
  const nx=cx+dx*e,ny=cy+dy*e
  await page.mouse.move(nx,ny)
  await page.waitForTimeout(Math.max(12,Math.round(ms/steps)))
  p=[nx,ny]
 }
 await page.mouse.up({button:'left'})
 return p
}

async function waitAgentReply(page,prevAiCount,timeoutMs=75000){
 await page.waitForFunction(prev=>{
  const bubbles=[...document.querySelectorAll('#aiChat .aiBubble.ai')]
  if(bubbles.length<=prev)return false
  const last=bubbles.at(-1)
  return !last.innerText.includes('Pensando y ejecutando herramientas BIM')
 },prevAiCount,{timeout:timeoutMs})
 return page.evaluate(()=>{
  const last=[...document.querySelectorAll('#aiChat .aiBubble.ai')].at(-1)
  const okChips=[...last.querySelectorAll('.aiToolChip.ok')].map(el=>el.querySelector('code')?.textContent)
  const errChips=[...last.querySelectorAll('.aiToolChip.err')].map(el=>el.querySelector('code')?.textContent)
  return {okChips,errChips,text:last.innerText.slice(0,220)}
 })
}

console.log('Pre-warming gabi-architect:4b on RTX 2070...')
await prewarmOllama()

const browser=await chromium.launch({
 channel:'msedge',
 headless:true,
 args:['--use-gl=angle','--use-angle=d3d11','--enable-webgl','--ignore-gpu-blocklist']
})

const frames=[]
let recEndMs=0

try{
 const context=await browser.newContext({viewport:{width:1600,height:900},deviceScaleFactor:1})
 const page=await context.newPage()
 page.setDefaultTimeout(25000)

 await page.addInitScript(()=>{
  try{
   localStorage.removeItem('gabiRecovery')
   localStorage.gabiAIConfig=JSON.stringify({
    provider:'ollama',
    model:'gabi-architect:4b',
    apiKey:'',
    endpoint:'',
    vision:true,
    think:false,
    confirmMassDelete:true
   })
  }catch{}
 })

 await page.goto(APP_URL,{waitUntil:'networkidle'})
 await page.waitForSelector('[data-leaf="mep"]')

 // Inject ONLY a clean crisp OS-style cursor arrow + subtle click ripple (ZERO text overlays!)
 await page.evaluate(()=>{
  const cur=document.createElement('div')
  cur.id='__gabiRecCur'
  cur.style.cssText='position:fixed;left:760px;top:460px;width:20px;height:20px;pointer-events:none;z-index:999999;transform:translate(-2px,-2px);filter:drop-shadow(0 1px 2px rgba(0,0,0,.45))'
  cur.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24"><path d="M4 2 L4 19 L9 14.5 L12.5 21 L15 19.7 L11.5 13.2 L18 13.2 Z" fill="#ffffff" stroke="#111827" stroke-width="1.8" stroke-linejoin="round"/></svg>'
  document.body.appendChild(cur)
  window.addEventListener('mousemove',e=>{cur.style.left=e.clientX+'px';cur.style.top=e.clientY+'px'},true)
  window.__gabiClickRipple=(x,y)=>{
   const r=document.createElement('div')
   r.style.cssText=`position:fixed;left:${x}px;top:${y}px;width:28px;height:28px;margin:-14px 0 0 -14px;border-radius:50%;border:2.5px solid #2f9e44;pointer-events:none;z-index:999998;opacity:.9;transform:scale(.35);transition:transform .38s ease-out,opacity .38s ease-out`
   document.body.appendChild(r)
   requestAnimationFrame(()=>{r.style.transform='scale(1.45)';r.style.opacity='0'})
   setTimeout(()=>r.remove(),420)
  }
 })

 // Open reconstructed Coordinación MEP & zoom nicely BEFORE starting CDP screencast
 await page.locator('[data-leaf="mep"]').first().dblclick()
 await page.waitForTimeout(700)
 await page.mouse.move(760,460)
 for(let i=0;i<3;i++){await page.mouse.wheel(0,-180);await page.waitForTimeout(100)}
 await page.waitForTimeout(400)

 const cdp=await context.newCDPSession(page)
 let recording=true
 cdp.on('Page.screencastFrame',async ev=>{
  const now=Date.now()
  try{await cdp.send('Page.screencastFrameAck',{sessionId:ev.sessionId})}catch{}
  if(!recording)return
  const idx=String(frames.length).padStart(5,'0')
  const fPath=path.join(TMP_DIR,`f_${idx}.jpg`)
  fs.writeFileSync(fPath,Buffer.from(ev.data,'base64'))
  frames.push({file:fPath,tsMs:now})
 })
 await cdp.send('Page.startScreencast',{format:'jpeg',quality:94,maxWidth:1600,maxHeight:900,everyNthFrame:1})
 console.log('CDP Screencast recording started (1600x900 pure software)...')

 let pos=[760,460]
 await page.waitForTimeout(700)

 // Opening smooth 3D orbit showcasing the clean 3-band MEP + 3 solid vertical shaft risers
 pos=await smoothOrbit(page,pos,740,460,-145,22,40,2200)
 await page.waitForTimeout(400)

 // Open docked AI Agent via floating bottom-right circular button (#aiFab)
 pos=await smoothClick(page,pos,'#aiFab',480)
 await page.waitForSelector('#aiPane:not([hidden])')
 await page.waitForTimeout(500)

 const sendPrompt=async(text,typeDelay=11)=>{
  const prevCount=await page.locator('#aiChat .aiBubble.ai').count()
  pos=await smoothClick(page,pos,'#aiInput',340)
  await page.locator('#aiInput').fill('')
  await page.keyboard.type(text,{delay:typeDelay})
  await page.waitForTimeout(240)
  pos=await smoothClick(page,pos,'#aiSend',240)
  return prevCount
 }

 // ---------------------------------------------------------------------------
 // COMPLEX MEP ACTION 1 (Natural Executive Spanish): Expand Nivel 2 HVAC + Electrical Panel + BVH Clashes
 // ---------------------------------------------------------------------------
 const p1='Amplía la climatización en Nivel 2 añadiendo un nuevo ramal central en X=-0,20 hasta Z=2,65 con conducto, te bridada, compuerta motorizada, difusor 4 vías y cuadro eléctrico de fuerza, y comprueba colisiones 3D BVH.'
 const c1=await sendPrompt(p1,8)
 const orbit1=smoothOrbit(page,pos,600,450,110,-16,42,2800)
 const [r1,pAfter1]=await Promise.all([waitAgentReply(page,c1),orbit1])
 pos=pAfter1
 console.log('ACTION 1 DONE:',JSON.stringify(r1))
 await page.keyboard.press('Escape')
 await page.waitForTimeout(450)
 pos=await smoothOrbit(page,pos,620,450,-95,12,34,2000)
 await page.waitForTimeout(500)

 // ---------------------------------------------------------------------------
 // COMPLEX MEP ACTION 2 (Pure Complex MEP): Expand Copper Fire Sprinkler Branch + ASHRAE Critical Path & Carbon
 // ---------------------------------------------------------------------------
 const p2='Añade un nuevo ramal contra incendios de cobre en Nivel 2 en X=0,95 hasta Z=2,92 con tubería DN50, te y rociador colgante, y calcula la ruta crítica ASHRAE (ΔP y potencia) y el carbono embebido.'
 const c2=await sendPrompt(p2,8)
 const orbit2=smoothOrbit(page,pos,600,450,125,-15,42,2800)
 const [r2,pAfter2]=await Promise.all([waitAgentReply(page,c2),orbit2])
 pos=pAfter2
 console.log('ACTION 2 DONE:',JSON.stringify(r2))
 await page.keyboard.press('Escape')
 await page.waitForTimeout(450)
 pos=await smoothOrbit(page,pos,620,460,-85,15,34,2000)
 await page.waitForTimeout(500)

 // ---------------------------------------------------------------------------
 // COMPLEX MEP ACTION 3: Generate Executive ISO A2 MEP Coordination Sheet M101
 // ---------------------------------------------------------------------------
 const p3='Genera el plano ejecutivo de coordinación MEP M101 en formato A2 con la vista 3D Coordinación MEP, la planta de Nivel 2 y la tabla de mediciones.'
 const c3=await sendPrompt(p3,10)
 const r3=await waitAgentReply(page,c3)
 console.log('ACTION 3 DONE:',JSON.stringify(r3))
 // Hold generously (~4.5s) on Executive Sheet M101 so the company clearly inspects the live deliverable!
 pos=await smoothMove(page,pos,[540,420],30,2000)
 pos=await smoothMove(page,pos,[660,500],30,2200)

 // Return smoothly to 3D Coordinación MEP tab for a crystal-clear finale orbit showcasing ALL 3 MEP disciplines!
 const mepTabSel='[data-v="mep"]'
 if(await page.locator(mepTabSel).count()){
  pos=await smoothClick(page,pos,mepTabSel,420)
 }else{
  pos=await smoothClick(page,pos,'[data-leaf="mep"]',420)
  await page.locator('[data-leaf="mep"]').first().dblclick()
 }
 await page.waitForTimeout(700)
 pos=await smoothOrbit(page,pos,600,450,-145,20,48,3000)
 await page.waitForTimeout(900)

 recording=false
 recEndMs=Date.now()
 await cdp.send('Page.stopScreencast')
 await context.close()
}finally{
 await browser.close()
}

if(frames.length<10)throw new Error('Too few screencast frames captured: '+frames.length)
const rawDur=(recEndMs-frames[0].tsMs)/1000
const targetDur=59.5
const timeScale=targetDur/rawDur

const listPath=path.join(TMP_DIR,'concat.txt')
const lines=[]
for(let i=0;i<frames.length;i++){
 const nextTs=i<frames.length-1?frames[i+1].tsMs:recEndMs
 const durSec=Math.max(0.012,((nextTs-frames[i].tsMs)/1000)*timeScale)
 const escaped=frames[i].file.replace(/\\/g,'/').replace(/'/g,"'\\''")
 lines.push(`file '${escaped}'`)
 lines.push(`duration ${durSec.toFixed(4)}`)
}
lines.push(`file '${frames.at(-1).file.replace(/\\/g,'/').replace(/'/g,"'\\''")}'`)
fs.writeFileSync(listPath,lines.join('\n')+'\n','utf8')

console.log(`Captured ${frames.length} sharp frames · rawDur=${rawDur.toFixed(2)}s -> encoding exact 60s MP4 (${OUT_MP4})...`)
execFileSync('ffmpeg',[
 '-y',
 '-f','concat',
 '-safe','0',
 '-i',listPath,
 '-vf','fps=30,scale=1600:900:flags=lanczos',
 '-t','60.0',
 '-c:v','libx264',
 '-preset','medium',
 '-crf','17',
 '-pix_fmt','yuv420p',
 '-movflags','+faststart',
 '-an',
 OUT_MP4
],{stdio:'inherit'})

// Verify exact final duration via ffprobe & extract 6 keyframes across the 60s video!
const probe=execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',OUT_MP4]).toString().trim()
const finalDur=Number(probe)||60.0
const sampleTimes=[3,16,28,40,51,57.5]
for(let i=0;i<sampleTimes.length;i++){
 const ts=Math.min(finalDur-0.5,sampleTimes[i])
 execFileSync('ffmpeg',['-y','-ss',ts.toFixed(2),'-i',OUT_MP4,'-frames:v','1',path.join(KF_DIR,`kf_${i+1}.png`)],{stdio:'ignore'})
}
const st=fs.statSync(OUT_MP4)
console.log(`VIDEO READY: ${OUT_MP4} (${(st.size/1024/1024).toFixed(2)} MB · ${finalDur.toFixed(2)} s · ${frames.length} captured frames)`)
