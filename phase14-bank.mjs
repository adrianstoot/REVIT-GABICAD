import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import {unzipSync} from 'fflate'
import {inventory,bc3} from './src/delivery.js'
import {priceSource,readBank,bankMatches,reprice} from './src/bc3-bank.js'
import {demo} from './src/model.js'
import {deliveryBook} from './src/metadata-engine.js'
import {launch} from './preview.mjs'
import {executeBIMTool} from './src/ai-agent.js'
const d=demo(),rows=inventory(d)
const content=String.raw`~V|Prueba|FIEBDC-3/2024|QA|Presupuesto|UTF-8||1|
~C|M1|ud|${rows[0].title}|||0|
~C|O1|h|Oficial de montaje|25||1|
~C|P2|ud|Pletina|6,50||3|
~C|AUX|ud|Conjunto con pletina|||0|
~C|M2|ud|${rows[1].title}|100||0|
~D|M1|Ignorar\1\0\|AUX\1\2\\O1\0.5\2\%C;\\|
~Y|M1||%C\1\0.04\\|
~D|AUX|P2\1\3\O1\1\0.2\|
~D|M2|AUX\1\1\|
~C|D3|ud|${rows[1].title}|97||0|
`
const read=text=>readBank(new TextEncoder().encode(text),'Taller.bc3')
const bank=read(content),match=bankMatches(rows,bank)
assert.equal(match[0].price,75)
assert.equal(match[1],null)
const source=priceSource(match[0])
source.parts[0].parts[0].price=7.5
assert.equal(reprice(source),81)
assert.equal(match[0].price,75)
assert.equal(match[0].parts[0].parts[0].price,6.5)
assert.equal(bank.find(p=>p.code==='M2').parts[0].parts[0].price,6.5)
assert.throws(()=>read(content+'~D|AUX|M1\\1\\1\\|'),/circular/)
assert.throws(()=>read(content.replace('6,50','NaN')),/rango/)
assert.equal(read(content.replace('%C;','').replaceAll('%C','O%T'))[0].price,75)
assert.equal(read(content.replace('%C;',''))[0].price,76.96)
const asFile={name:'Taller.bc3',mimeType:'application/octet-stream',buffer:Buffer.from(content)}
const file=new File([content],asFile.name)
const ctx={D:d,bankFile:file,userPrompt:'Aplica el banco BC3',transact:fn=>{fn();return true}}
const call=args=>executeBIMTool('import_bc3_bank',args,ctx)
assert.equal((await call({apply:true,overwrite:true})).ok,false)
assert.equal((await call({apply:true})).applied,1)
assert.equal((await call({apply:true})).retained,1)
const list=inventory(d)
list[0].source=source;list[0].price=source.price
const checkBuffer=b=>{
 const g=readBank(b,'QA.bc3').find(g=>g.title===rows[0].title)
 assert.equal(g.price,81);assert.equal(g.parts.length,3);assert.equal(g.parts[0].parts.length,2)
 assert.equal(reprice(g),81)
}
checkBuffer(bc3(d,list))
assert(unzipSync(deliveryBook(d,list))['xl/worksheets/sheet6.xml'])
console.log('BC3 · D, Y, porcentajes, recálculo, referencias ambiguas, ciclos, Excel y relectura correctos')
if(process.argv.includes('--core'))process.exit(0)
const {browser,page:p,errors}=await launch()
try{
 p.setDefaultTimeout(9500)
 await p.addInitScript(()=>localStorage.gabiAIConfig=JSON.stringify({provider:'auto',manualAuto:true}))
 await p.goto('http://127.0.0.1:48727/?agent=1')
 await p.setInputFiles('#aiFileInp',asFile)
 const send=async (q,expect)=>{
  await p.fill('#aiInput',q);await p.press('#aiInput','Enter')
  await p.waitForFunction(t=>document.querySelector('#aiChat .aiBubble:last-child')?.textContent.includes(t),expect,{timeout:35000})
 }
 await send('Previsualiza el banco BC3','1 partida disponible')
 await send('Aplica el banco BC3','1 partida vinculada')
 await p.locator('#tabs').getByText('Complementos',{exact:true}).first().click()
 await p.locator('[data-c=estimateBC3]:visible').first().click()
 await p.locator('.bankSource').first().click()
 const part=p.locator('#priceEditor [aria-label="Precio P2"]')
 await part.fill('-')
 assert(await p.isDisabled('#acceptBreakdown'))
 await part.fill('7,50')
 assert.match(await p.innerText('.priceSummary b'),/^81 /)
 await p.screenshot({path:'output/price-edit.png'})
 await p.click('#acceptBreakdown')
 assert.equal(Number(await p.locator('.price').first().inputValue()),81)
 const dl=p.waitForEvent('download')
 await p.click('#exportBC3');await (await dl).saveAs('output/roundtrip-bank.bc3')
 checkBuffer(await fs.readFile('output/roundtrip-bank.bc3'))
 await p.click('#modal .primary')
 await p.waitForFunction(()=>Object.values(JSON.parse(localStorage.gabiRecovery||'{}').priceSources||{}).some(g=>g.price===81))
 await send('Previsualiza los cambios IDS','valores corregibles')
 await send('Corrige todos los fallos IDS','0 incidencias IDS')
 await p.screenshot({path:'output/agent-ids.png'})
 assert.deepEqual(errors,[])
 console.log('Interfaz · banco adjunto, coincidencia, edición anidada, relectura y verificación IDS correctas.')
}catch(e){
 console.log((await p.locator('#aiChat').innerText()).slice(-900))
 await p.screenshot({path:'output/failed-bank.png'})
 throw e
}finally{await browser.close()}

