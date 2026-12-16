import fs from 'node:fs'
import {validate} from './src/model.js'
import {createHash} from 'node:crypto'
const files=['Recovery-b5490bfc91.gbi','Recovery-3b3a257b06.gbi']
const docs=files.map(file=>{
 const bytes=fs.readFileSync('recuperados/'+file)
 const fingerprint=createHash('sha256').update(bytes).digest('hex').slice(0,10)
 if(!file.includes(fingerprint))throw Error('La copia ha cambiado. Se conserva el archivo.')
 const data=validate(JSON.parse(bytes))
 return data
})
const seed=JSON.stringify(docs).replaceAll('<','\\u003c')
const html=fs.readFileSync('GABI.html','utf8').replace('<script>',()=>'<script type="application/json" id="gabiLocalProjects">'+seed+'</script><script>')
fs.writeFileSync('recuperados/GABI-recuperado.html',html)
console.log('Versiones locales incluidas',docs.map(d=>d.items.length))
