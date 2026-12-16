import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'msedge',headless:true})
const p=await b.newPage({viewport:{width:1760,height:954}})
const root='output/plano-real/',name=process.argv[2]||'espacial'
const errors=[]
p.on('pageerror',err=>errors.push(err.message))
try{
 await p.goto('http://127.0.0.1:48727/')
 const open=p.waitForEvent('filechooser',{timeout:4500})
 await p.locator('[data-c="open"]:visible').first().click({timeout:2600})
 const f=await open
 await f.setFiles(root+name+'.gbi')
 await p.waitForFunction(()=>document.title.includes('Reconstrucción')||document.body.textContent.includes('Reconstrucción · lectura automática'),null,{timeout:5000})
 await p.waitForTimeout(330)
 await p.dblclick('[data-leaf="p0"]')
 await p.waitForTimeout(420)
 console.log(await p.evaluate(()=>[1001,1003,1030,1032,1033,1034].map(id=>[id,document.querySelector('svg [data-id="'+id+'"]')?.outerHTML.slice(0,305)])))
 console.log(await p.evaluate(()=>document.elementsFromPoint(1121,229).slice(0,6).map(el=>el.outerHTML.slice(0,244))))
 await p.screenshot({path:root+name+'-planta-revisada.png'})
 await p.click('#views [data-view="three"]')
 await p.waitForTimeout(340)
 await p.screenshot({path:root+name+'-reabierto.png'})
 assert.deepEqual(errors,[])
 console.log('Reabierto sin excepciones')
}finally{await b.close()}
