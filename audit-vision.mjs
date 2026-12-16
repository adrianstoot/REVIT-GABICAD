// Diagnostic for the vectoriser, independent of the model. Uses predictions from the blind pass, never truth as input.
import fs from 'node:fs'
import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
const bundle=buildSync({stdin:{contents:"import {readRaster,vectorize} from './src/ai-vision.js';window.vectorize=vectorize;window.readRaster=readRaster",resolveDir:process.cwd()},bundle:true,format:'iife',write:false,loader:{'.wasm':'dataurl','.ids':'text','.gbi':'json'}})
const b=await chromium.launch({channel:'msedge',headless:true})
const p=await b.newPage()
const dir='output/vision100/'
const {report,requests}=JSON.parse(fs.readFileSync(dir+'resultado.json'))
try{
 await p.addScriptTag({content:bundle.outputFiles[0].text})
 for(const r of report.results){
  const {type,lines}=r.reference
  if(type===2||type===3)continue
  const path=requests[r.index-1].file
  const uri='data:image/'+(path.endsWith('.jpg')?'jpeg':'png')+';base64,'+fs.readFileSync(dir+path).toString('base64')
  const raw=await p.evaluate(async ({uri,v})=>window.vectorize(await window.readRaster(uri),v,'planta'),{uri,v:r.reading})
  const eq=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<=.025)
  const missing=lines.filter(([a,b])=>!raw.some(([p,q])=>(eq(a,p)&&eq(b,q)||eq(a,q)&&eq(b,p))))
  if(raw.length!==lines.length||missing.length)console.log(r.index,missing,raw)
 }
}finally{await b.close()}

