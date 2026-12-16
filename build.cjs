const fs=require('node:fs'),esbuild=require('esbuild'),crypto=require('node:crypto')
const js=esbuild.buildSync({entryPoints:['src/app.js'],loader:{'.wasm':'dataurl','.gbi':'json','.ids':'text'},bundle:true,write:false,format:'iife',target:'chrome113',minify:true,legalComments:'inline'}).outputFiles[0].text
function publishLocalPage(file,content){
 const tmp=file+'.'+process.pid+'.tmp'
 fs.writeFileSync(tmp,content)
 fs.renameSync(tmp,file)
}
const data=f=>fs.readFileSync('src/'+f,'utf8')
const style=['styles.css','modern.css','web.css'].map(data).join('\n')
const projector=esbuild.buildSync({entryPoints:['src/projection-worker.js'],bundle:true,format:'iife',write:false,platform:'browser',minify:true,target:'chrome113'}).outputFiles[0].text
const html=data('index.html').replace('</head>',()=>'<script type="text/plain" id="projectionWorker">'+projector.replace(/<\/script/gi,'<\\/script')+'</script></head>').replace('/*styles*/',()=>style).replace('/*bundle*/',()=>js.replace(/<\/script/gi,'<\\/script'))
fs.mkdirSync('dist',{recursive:true})
esbuild.buildSync({entryPoints:['src/occt-worker.js'],outfile:'dist/occt.js',bundle:true,format:'esm',target:'chrome113',platform:'browser',external:['node:*','fs','module','path'],minify:true,legalComments:'inline'})
fs.copyFileSync('node_modules/replicad-opencascadejs/dist/replicad_single.wasm','dist/occt.wasm')
const notices=['pdf-lib','three','three-bvh-csg','three-mesh-bvh','lucide','web-ifc','replicad','replicad-opencascadejs','fflate','polygon-clipping','delaunator','robust-predicates'].map(name=>{
 const root='node_modules/'+name+'/'
 return name+'\n'+fs.readFileSync(root+fs.readdirSync(root).find(f=>/^LICEN[SC]E/.test(f)),'utf8')
}).join('\n\n')
fs.writeFileSync('dist/notices.txt',notices)
publishLocalPage('GABI.html',html.replace('</head>','<link rel="icon" href="data:image/svg+xml;base64,'+Buffer.from(data('gabi.svg')).toString('base64')+'"></head>').replace('</body>',()=>'<template id="openSourceNotices">'+notices.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</template></body>'))
publishLocalPage('dist/index.html',html.replace('</head>','<link rel="manifest" href="./gabi.webmanifest"><link rel="icon" href="./gabi.svg"></head>'))
for(const f of ['gabi.svg','gabi.webmanifest'])fs.copyFileSync('src/'+f,'dist/'+f)
const key=crypto.createHash('sha256').update(html+data('gabi.webmanifest')+data('gabi.svg')+notices).update(fs.readFileSync('dist/occt.js')).update(fs.readFileSync('dist/occt.wasm')).digest('hex').slice(0,16)
fs.writeFileSync('dist/sw.js',data('sw.js').replace('__HASH__',key))
console.log('GABI Web',key)
