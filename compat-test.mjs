import {launch} from './preview.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
const {page:p,browser,shot,errors}=await launch()
p.setDefaultTimeout(7500)
const click=s=>p.locator(s).first().click(),key=k=>p.keyboard.press(k)
async function open(file,dirty=false){
 const pending=p.waitForEvent('filechooser')
 await key('Control+o')
 if(dirty)await click('dialog .primary')
 await (await pending).setFiles(file)
 await p.waitForTimeout(500)
 await p.locator('[data-leaf=p0]').dblclick()
}
async function download(){
 await click('#tabs .file')
 await p.locator('.fileItems [data-c=saveas]').hover()
 const start=p.waitForEvent('download')
 await click('#recentFiles [data-c=quickDownload]')
 const file=await (await start).path()
 return JSON.parse(await fs.readFile(file,'utf8'))
}
const dir=process.env.GABI_LEGACY||'../GABI'
const report=[]
try{
 for(const name of ['examples/Casa del Lago.gbi','output/playwright/desktop.gbi','output/playwright/roundtrip.gbi']){
  const file=path.join(dir,name),old=JSON.parse(await fs.readFile(file,'utf8'))
  await open(file)
  assert((await p.title()).includes(old.name))
  await click('[data-tab=Insertar]')
  const picker=p.waitForEvent('filechooser')
  await click('#ribbon [data-c=load]')
  await (await picker).setFiles(path.join(dir,'examples/Mesa.gfa'))
  await p.waitForTimeout(200)
  await p.mouse.click(609,401);await key('Escape')
  const edit=await download()
  assert.equal(edit.items.length,old.items.length+1)
  assert.equal(edit.items.at(-1).k,'compound')
  assert.equal(edit.items.at(-1).solids.length,5)
  for(const key of ['id','k','l','host','type','mat','params','parts','group','system']){
    assert.deepEqual(edit.items.slice(0,-1).map(e=>e[key]),old.items.map(e=>e[key]),key)
  }
  for(const e of old.items){
   const edited=edit.items.find(o=>o.id===e.id)
   for(const k of ['w','h','a','b','off','depth','t']){
    if(e[k]==null)continue
    for(const [i,v] of [e[k]].flat().entries())if(typeof v==='number')assert(Math.abs(v-[edited[k]].flat()[i])<.000001,name+' #'+e.id+' '+k)
   }
  }
  const tmp='output/playwright/compat-'+path.basename(name)
  await fs.writeFile(tmp,JSON.stringify(edit))
  await open(tmp,true)
  const reopened=await download()
  assert.deepEqual(reopened.items,edit.items)
  assert.equal(reopened.ifcKey,edit.ifcKey)
  assert.deepEqual(reopened.families,edit.families)
  assert.deepEqual(reopened.levels,edit.levels)
  report.push({name,before:old.items.length,after:edit.items.length,added:edit.items.at(-1).type})
  console.log(report.at(-1))
 }
 assert.equal(errors.length,0)
 await fs.writeFile('metadata/compatibilidad.json',JSON.stringify(report,null,2))
}catch(e){console.error(errors,e);await shot('failedCompatibility');process.exitCode=1}finally{await browser.close()}
