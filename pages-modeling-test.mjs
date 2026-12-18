// Run from the repository root with node pages-modeling-test.mjs [--live].
// Only disposable, headless browser contexts and a synthetic .gbi are used.
import {chromium} from 'playwright'
import {blank,add,make} from './src/model.js'
import {strict as assert} from 'node:assert'
import {readFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const live=process.argv.includes('--live')
const site=process.env.GABI_TEST_URL||'https://adrianstoot.github.io/REVIT-GABICAD/'
const tag=live?'pages':'preview'
const sha=buf=>createHash('sha256').update(buf.toString('utf8').replaceAll('\r\n','\n')).digest('hex')
const expected=sha(await readFile(live?'docs/index.html':'dist/index.html'))
const close=(p,q,tol=.00001)=>assert(Math.hypot(p[0]-q[0],p[1]-q[1])<tol,JSON.stringify({p,q}))
await mkdir('output/playwright',{recursive:true})
for(const channel of (process.env.BROWSER_CHANNEL?[process.env.BROWSER_CHANNEL]:['msedge','chrome'])){
 const browser=await chromium.launch({channel,headless:true})
 const ctx=await browser.newContext({viewport:{width:1440,height:900}})
 const errors=[]
 const p=await ctx.newPage()
 const shot=label=>p.screenshot({path:'output/playwright/'+tag+'-'+channel+'-'+label+'.png'})
 const press=k=>p.keyboard.press(k)
 const drawWall=async()=>{await press('w');await press('a')}
 const stop=async()=>{await press('Escape');await press('Escape')}
 const read=()=>p.evaluate(()=>JSON.parse(localStorage.gabiRecovery)?.items||[])
 const snap=()=>p.locator('#overlay [data-snap]').last().evaluate(n=>({...n.dataset}))
 const move=async(x,y)=>{await p.mouse.move(x,y);return snap()}
 const pt=async(selector)=>{
  const box=await p.locator(selector).first().boundingBox()
  assert(box,selector)
  return [box.x+box.width/2,box.y+box.height/2]
 }
 const open=async(d)=>{
  const event=p.waitForEvent('filechooser')
  await press('Control+o')
  const picker=await event
  await picker.setFiles({name:'Prueba.gbi',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))})
  await p.waitForFunction(n=>document.title.includes(n),d.name)
  await p.waitForSelector('.viewtab.active[data-view="'+d.activeView+'"]')
 }
 p.setDefaultTimeout(7500)
 p.on('pageerror',err=>errors.push(err.message))
 p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])})
 p.on('request',r=>{if(/11434|\/api\/ai\//.test(r.url()))errors.push(r.url())})
 try{
  if(!live)await p.route('https://adrianstoot.github.io/REVIT-GABICAD/**',async route=>{
   const name=new URL(route.request().url()).pathname.split('/').pop()||'index.html'
   return route.fulfill({path:'dist/'+name})
  })
  const load=async()=>{
   const r=await p.goto(site,{timeout:45000,waitUntil:'domcontentloaded'})
   assert.equal(r.status(),200)
   await p.waitForSelector('#infocenter [data-c=assistant]')
  }
  await load()
  console.log(channel,browser.version(),tag,await p.title())
  if(live){
   for(const name of ['','sw.js']){
    const res=await ctx.request.get(new URL(name,site).href,{timeout:45000})
    assert.equal(res.status(),200)
    assert.equal(sha(await res.body()),name?sha(await readFile('docs/sw.js')):expected)
   }
   console.log('Published HTML SHA256',expected,'and sw.js match.')
  }
  const doc=blank('Prueba de esquinas')
  doc.activeView='three'
  add(doc,make('wall',0,{a:[0,0],b:[6,0],h:3,w:.2}))
  await open(doc)
  const [cx,cy]=await pt('#area')
  await p.mouse.click(cx,cy)
  const [u,v]=await pt('[data-grip="b"]')
  await drawWall()
  const top=await move(u+2,v-1)
  console.log('3D',top)
  assert.equal(top.snap,'end')
  close([+top.x,+top.z],[6,0]);assert.equal(+top.y,3)
  await shot('3d')
  await press('Tab')
  const alternate=await snap()
  assert(+alternate.x!==+top.x||+alternate.z!==+top.z||+alternate.y!==+top.y)
  await p.mouse.move(cx,cy)
  const back=await move(u+2,v-1)
  assert.deepEqual(back,top)
  await p.mouse.click(u+2,v-1)
  await p.mouse.move(cx+80,cy+100)
  assert.equal(await p.locator('[data-wall-preview]').count(),1)
  await shot('extrusion')
  await p.mouse.click(cx+80,cy+100)
  let items=await read()
  assert.equal(items.length,2)
  close(items[1].a,items[0].b)
  await stop()
  await p.click('.viewtab[data-view="p0"]')
  // Undo the temporary wall. Fit to the original six-metre span.
  await press('Control+z')
  await press('z');await press('e')
  const area=await p.locator('#area').boundingBox()
  const scale=Math.min((area.width-35)/6.2,(area.height-36)/4)
  const x=area.x+area.width/2,y=area.y+area.height/2
  await drawWall()
  const start=await move(x-3*scale+3,y+1)
  console.log('2D',start)
  assert.equal(start.snap,'end');close([+start.x,+start.z],[0,0])
  await p.mouse.click(x-3*scale+3,y+1)
  await p.mouse.move(x-3*scale+3,y+scale)
  await p.keyboard.type('1.2');await press('Enter')
  items=await read()
  assert.equal(items.length,2);close(items[1].a,[0,0]);close(items[1].b,[0,1.2])
  const mid=await move(x+3,y+2)
  console.log('Midpoint',mid)
  assert.equal(mid.snap,'mid');close([+mid.x,+mid.z],[3,0])
  await shot('2d')
  await p.mouse.click(x+3,y+2)
  items=await read()
  close(items[2].a,[0,1.2]);close(items[2].b,[3,0])
  await press('s');await press('z')
  items=await read()
  assert.equal(items.length,4);close(items[3].a,[3,0]);close(items[3].b,[0,0])
  await stop()
  await press('Control+z')
  await p.mouse.click(x-3*scale,y+scale*.65)
  const [gx,gy]=await pt('[data-grip="b"]')
  await p.mouse.move(gx,gy);await p.mouse.down()
  await p.mouse.move(x+3*scale-2,y+2,{steps:5})
  const grip=await snap()
  assert.equal(grip.snap,'end');await p.mouse.up()
  items=await read()
  close(items[1].b,[6,0]);close(items[2].a,[6,0])
  await press('Control+z')
  items=await read()
  close(items[1].b,[0,1.2]);close(items[2].a,[0,1.2])
  await press('Escape')
  await p.click('#infocenter [data-c=assistant]')
  const ask=async(q,expected)=>{
   const n=await p.locator('#aiChat .aiBubble').count()
   await p.fill('#aiInput',q);await p.press('#aiInput','Enter')
   await p.waitForFunction(n=>{const a=document.querySelectorAll('#aiChat .aiBubble');return a.length>n&&!a[a.length-1]?.textContent.includes('Pensando y ejecutando')},n)
   const text=await p.locator('#aiChat .aiBubble').last().innerText()
   console.log(q,text.split('\n').slice(-2,-1).join(' ').slice(0,128))
   assert.match(text,expected)
  }
  await ask('Crea un muro de 8 m en Nivel 1',/create_elements/)
  await ask('Hazlo más alto',/aumentar la altura/)
  await ask('18 cm',/edit_active_selection/)
  items=await read()
  assert.equal(items.at(-1).h,3.48)
  assert.equal(items.at(-1).b[0]-items.at(-1).a[0],8)
  const n=items.length
  await ask('Crea una habitación de 5 x 4 metros con puerta y ventana',/build_parametric_room_or_zone/)
  items=await read()
  const room=items.slice(n),walls=room.filter(e=>e.k==='wall')
  assert.equal(walls.length,4)
  for(const k of ['window','door']){
   const host=room.find(e=>e.k===k)?.host
   assert(walls.some(e=>e.id===host))
  }
  assert.equal(walls[0].b[0]-walls[0].a[0],5)
  assert.equal(walls[1].b[1]-walls[1].a[1],4)
  walls.forEach((e,i)=>close(e.b,walls[(i+1)%4].a))
  await ask('Selecciona todos los muros',/Selección activa · 8 elementos/)
  await shot('agente')
  await ask('¿Cómo hago un muro curvo en el Nivel 1?',/te lleve y te lo explique/)
  await p.click('[data-guide-answer="Sí"]')
  await p.waitForSelector('#guideCard')
  await p.waitForSelector('.guidedTarget')
  assert.equal((await read()).length,items.length)
  await p.click('#guideCard header button')
  await p.click('#aiUndoBtn')
  assert.equal((await read()).length,n)
  assert.equal(await p.locator('#aiWaiting:visible').count(),0)
  assert.deepEqual(errors,[])
  console.log(channel,'OK',items.length,'elements, no request to loopback or backend')
 }catch(e){
  await shot('error').catch(()=>{})
  console.log(errors,await p.locator('#message').textContent({timeout:500}).catch(()=>''));throw e
 }finally{await browser.close()}
}
