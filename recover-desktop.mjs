// Read-only recovery from the Windows GABI application's own local project keys.
// Never opens a database for writing. The source files and user profile remain untouched.
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {validate} from './src/model.js'
import assert from 'node:assert/strict'
const folder=path.join(process.env.APPDATA,'GABI','Local Storage','leveldb')
const hashes=new Set()
function reader(data){
 let i=0
 const take=n=>{assert(n>=0&&i+n<=data.length);i+=n;return data.subarray(i-n,i)}
 const read=()=>{let v=0,n=1;for(let j=0;j<8;j++){
   const byte=take(1)[0];v+=(byte&127)*n;if(byte<128)return v;n*=128
  }throw Error('Registro no válido.')}
 return {take,read,pos:()=>i,handle:()=>[read(),read()]}
}
function decompress(block){
 const {read,take,pos}=reader(block),size=read()
 assert(size<32000000)
 const data=Buffer.alloc(size)
 let i=0
 while(i<size){
  const tag=take(1)[0],code=tag&3,q=tag>>2
  if(code===0){
   const amount=q<60?q+1:take(q-59).readUIntLE(0,q-59)+1
   assert(i+amount<=size)
   take(amount).copy(data,i);i+=amount
  }else{
   const count=code===1?4+(q&7):q+1
   const back=code===1?((tag&224)<<3)+take(1)[0]:code===2?take(2).readUInt16LE():take(4).readUInt32LE()
   assert(back>0&&back<=i&&i+count<=size)
   for(let j=0;j<count;j++,i++)data[i]=data[i-back]
  }
 }
 assert.equal(pos(),block.length)
 return data
}
function* records(buf,[at,n]){
 const raw=buf.subarray(at,at+n)
 const data=buf[at+n]===1?decompress(raw):raw
 const end=data.length-4-data.readUInt32LE(data.length-4)*4
 const {pos,take,read}=reader(data)
 let key=Buffer.alloc(0)
 while(pos()<end){
  const common=read(),diff=read(),len=read()
  key=Buffer.concat([key.subarray(0,common),take(diff)])
  yield [key,take(len)]
 }
}
for(const file of fs.readdirSync(folder).filter(n=>n.endsWith('.ldb'))){
 const source=fs.readFileSync(path.join(folder,file))
 const tail=reader(source.subarray(-48))
 tail.handle()
 for(const [,block] of records(source,tail.handle())){
  for(const [key,val] of records(source,reader(block).handle())){
   const match=key.subarray(0,-8).toString().match(/gabi(Recovery|Recent)$/)
   if(!match||!val.length)continue
   const doc=JSON.parse(val.subarray(1).toString(val[0]===1?'latin1':'utf16le'))
   validate(structuredClone(doc))
   const hash=createHash('sha256').update(JSON.stringify(doc)).digest('hex')
   if(hashes.has(hash))continue
   hashes.add(hash)
   const output='recuperados/'+match[1]+'-'+hash.slice(0,10)+'.gbi'
   fs.mkdirSync('recuperados',{recursive:true})
   if(!fs.existsSync(output))fs.writeFileSync(output,JSON.stringify(doc),{flag:'wx'})
   console.log(output,doc.name,doc.items.length,doc.levels.length,doc.seq,doc.families?.length)
  }
 }
}
