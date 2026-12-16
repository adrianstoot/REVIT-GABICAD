import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {buildSync} from 'esbuild'
const entry="export {tabs27,label27,glyph,panelTools} from './src/ribbon27.js';export {commands} from './src/ribbon.js';"
const code=process.argv[2]?fs.readFileSync(process.argv[2],'utf8'):buildSync({stdin:{contents:entry,resolveDir:process.cwd()},bundle:true,format:'cjs',platform:'node',write:false}).outputFiles[0].text
const mod={exports:{}}
new Function('module','require',code)(mod,createRequire(import.meta.url))
const {tabs27,label27,glyph,commands,panelTools}=mod.exports
assert.deepEqual(Object.keys(tabs27),['Arquitectura','Estructura','Hormigón','Acero','Sistemas','Insertar','Anotar','Analizar','Masa y emplazamiento','Colaborar','Vista','Gestionar','Complementos','Modificar'])
assert.deepEqual(tabs27.Hormigón.map(p=>p[0]),['Refuerzo','Configuración','Detallado de prefabricado','Configuración de prefabricado','Plano de trabajo'])
assert.deepEqual(tabs27.Arquitectura[0].slice(1),['wall*','door','window','sofa*','column*','roof*','ceiling','floor*','glass','curtain','mullion'])
const atlas=JSON.parse(fs.readFileSync('src/modern-atlas.json','utf8')),unique=new Set()
const rows=[['Ficha','Panel','Comando','Nombre en inglés','Clave','Desplegable']]
for(const [tab,groups] of Object.entries(tabs27)){
 const panels=new Set()
 for(const [panel,...buttons] of [['Seleccionar','select'],...groups]){
  assert(!panels.has(panel),tab+' / '+panel)
  panels.add(panel)
  const keys=items=>items.flat().map(k=>k.replace(/^[@#]/,'')).sort()
  for(const fold of [1,3])assert.deepEqual(keys(panelTools(tab,panel,buttons,fold)),keys(buttons),tab+' / '+panel+' / '+fold)
  for(const item of buttons.flat()){
   if(item.startsWith('%'))continue
   const k=item.replace(/[@#*]/g,'')
   assert(commands[k],tab+' / '+panel+' / '+k)
   assert(glyph(k,32).length>20,k)
   rows.push([tab,panel,label27(k),label27(k,true),k,item.endsWith('*')?'Sí':''])
   unique.add(k)
  }
 }
}
for(const [k,base64] of Object.entries(atlas)){
 const png=Buffer.from(base64,'base64')
 assert.equal(png.readUInt32BE(),0x89504e47,k)
 assert.equal(png.readUInt32BE(16),png.readUInt32BE(20),k)
}
fs.writeFileSync('metadata/cinta-2027.csv','\ufeff'+rows.map(row=>row.map(v=>'"'+v.replaceAll('"','""')+'"').join(';')).join('\r\n')+'\r\n')
console.log(Object.keys(tabs27).length,'fichas,',rows.length-1,'posiciones,',unique.size,'comandos,',Object.keys(atlas).length,'pictogramas.')
