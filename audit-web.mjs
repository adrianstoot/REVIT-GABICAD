import {chromium} from 'playwright'
import fs from 'node:fs/promises'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1600,height:940}})
 page.on('pageerror',err=>console.error(err))
 await page.addInitScript(()=>{window.gabiTest={finish:report=>{window.qaReport=report}}})
 await page.goto(pathToFileURL(path.resolve('GABI.html')).href,{timeout:60000})
 await page.waitForFunction(()=>window.qaReport!==undefined,null,{timeout:120000})
 const report=await page.evaluate(()=>window.qaReport)
 const active=Object.values(report.availability||{}).filter(x=>x.states.length).length,all=Object.keys(report.availability||{}).length
 console.log(report.passed,'comprobaciones,',report.failures.length,'errores,',all,'comandos registrados,',active,'activados y',all-active,'no activados.')
 if(report.failures.length){console.log(report.failures.slice(0,5));process.exitCode=1}
 await fs.writeFile('metadata/qa-web.json',JSON.stringify(report,null,2))
 const lines=(await fs.readFile('metadata/cinta-2027.csv','utf8')).trimEnd().split('\r\n')
 const states=['3D','Planta','Selección','Portapapeles','Plano']
 const csv=lines.map((l,i)=>l+';'+(i?states.map(s=>report.availability[l.split(';')[4].slice(1,-1)]?.states.includes(s)?'Activo':'Inactivo'):states).join(';')).join('\r\n')
 await fs.writeFile('metadata/cobertura-web.csv',csv)
}finally{await browser.close()}
