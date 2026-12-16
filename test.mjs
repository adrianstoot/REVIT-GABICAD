import {launch} from './preview.mjs'
import assert from 'node:assert/strict'
import {demo,validate,blank,add,make} from './src/model.js'
import {readDXF,toDXF} from './src/exchange.js'
const d=demo()
assert.equal(validate(JSON.parse(JSON.stringify(d))).items.length,d.items.length)
assert(readDXF(toDXF(d,0),0).length>5)
let wall=d.items.find(e=>e.k==='wall'&&d.items.some(o=>o.host===e.id))
const h0=wall.h
d.levels[1].y+=.4
validate(d)
assert(Math.abs(wall.h-h0-.4)<1e-8)
delete wall.topLevel
wall.h=.01
assert.throws(()=>validate(d))
let {page:p,browser,shot,errors}=await launch()
p.setDefaultTimeout(4000)
const click=s=>p.locator(s).first().click(),cmd=k=>click('[data-c="'+k+'"]:visible'),tab=k=>click('[data-tab="'+k+'"]'),key=k=>p.keyboard.press(k),type=k=>p.keyboard.type(k)
const status=()=>p.locator('#message').textContent()
const close=async()=>{if(await p.locator('dialog').isVisible())await key('Escape')}
const accept=()=>click('dialog .primary')
try{
 await shot('app')
 await p.locator('[data-leaf=p0]').dblclick();await shot('plan')
 await tab('Sistemas');await shot('systems')
 for(let t of await p.locator('#tabs [data-tab]').evaluateAll(els=>els.map(el=>el.dataset.tab)))await tab(t)
 await tab('Arquitectura');await type('vv');await shot('visibility');await close()
 await key('Control+n');await accept()
 console.log('Nuevo',await p.title())
 await type('wa')
 await shot('wall')
 await p.mouse.click(545,451);await p.mouse.move(900,451);await type('6');await key('Enter')
 await key('Escape');await key('Escape')
 assert.equal(await p.locator('#plan [data-id]').count(),1)
 let box=await p.locator('#plan [data-id]').first().boundingBox();let x=box.x+box.width/2,y=box.y+box.height/2
 await type('dr');await p.mouse.click(x,y);await key('Escape')
 await type('wn');await p.mouse.click(x+box.width*.3,y);await key('Escape')
 console.log('Doors',await p.locator('#plan [data-id]').count(),await status())
 assert.equal(await p.locator('#plan [data-id]').count(),3)
 await key('Control+z');assert.equal(await p.locator('#plan [data-id]').count(),2);await key('Control+y')
 await p.mouse.click(x-box.width*.34,y)
 await shot('selected')
 let h=p.locator('#properties [data-field=h]')
 await h.fill('3,8');await h.press('Enter')
 await cmd('three');await shot('wall3d')
 await key('Escape');await type('un');await p.locator('dialog select[name=theme]').selectOption({label:'Oscuro'})
 await p.locator('dialog input[name=night]').check();await accept()
 await shot('dark')
 await tab('Vista');await cmd('schedule');await shot('table')
 await key('Control+z');await key('Control+y')
 assert.equal(await p.locator('#special tr[data-row]').count(),3)
 console.log('Errores de página',errors.length)
 assert.equal(errors.length,0)
}catch(e){console.error(e);await shot('failure');process.exitCode=1}finally{await browser.close()}
