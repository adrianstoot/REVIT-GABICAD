// FIEBDC-3/2024 `` C,D,Y. Price column 1. No parametric DLLs are executed.
const norm=s=>String(s??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/²/g,'2').replace(/³/g,'3').replace(/[. ]+/g,' ').trim()
const value=(v,fallback)=>{
 const s=String(v??'').trim().replace(',','.')
 if(!s&&fallback!=null)return fallback
 if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)||Math.abs(+s)>1e10)throw Error('Valor de banco fuera de rango · '+s.slice(0,40))
 return Number(s)
}
const cost=n=>+n.toFixed(8)
const cp={437:'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■ ',850:'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑªº¿®¬½¼¡«»░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐└┴┬├─┼ãÃ╚╔╩╦╠═╬¤ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀ÓßÔÒõÕµþÞÚÛÙýÝ¯´­±‗¾¶§÷¸°¨·¹³²■ '}
function decode(buffer){
 if(buffer.byteLength>48*1024*1024)throw Error('El banco supera los 48 MiB.')
 const bytes=new Uint8Array(buffer)
 const header=new TextDecoder('windows-1252').decode(bytes.subarray(0,8192))
 const page=header.match(/~V\|[^~]*?\|(ANSI|UTF-?8|850|437)\|/i)?.[1]?.toUpperCase()
 if(cp[page]){
  const chunks=[]
  for(let i=0;i<bytes.length;i+=65536){
   let part=''
   for(const c of bytes.subarray(i,i+65536))part+=c<128?String.fromCharCode(c):cp[page][c-128]
   chunks.push(part)
  }
  return chunks.join('')
 }
 return new TextDecoder(page?.startsWith('UTF')||bytes[0]===239&&bytes[1]===187&&bytes[2]===191?'utf-8':'windows-1252',{fatal:true}).decode(bytes)
}
export function readBank(buffer,file){
 const text=decode(buffer)
 if(!/~V\|[^~]*FIEBDC-3/i.test(text))throw Error('Falta la cabecera FIEBDC-3.')
 const concepts=new Map(),parts=new Map(),aliases=new Map()
 for(const rec of text.split('~')){
  const [type,rawId,ud,title,prices,,kind]=rec.replace(/[\n\r\x1a]/g,'').split('|')
  const ids=rawId?.split('\\').map(t=>t.trim()),id=ids?.[0]
  if(!id)continue
  if(type==='C'){
   const v=prices?.split('\\')[0].trim()
   const row={code:id,unit:ud?.trim()||'',title:title?.trim()||id,price:v?value(v):null,file,kind:kind?.trim()||'0',parts:[]}
   for(const alias of ids.slice(1))if(alias)aliases.set(alias,id)
   concepts.set(id,row)
  }else if(type==='D'||type==='Y'){
   const stride=title?.trim()?4:3
   const items=type==='Y'?parts.get(id)||[]:[]
   const fields=(stride===4?title:ud||'').split('\\')
   for(let i=0;i<fields.length;i+=stride){
    const code=fields[i].trim()
    if(!code)continue
    const factor=value(fields[i+1],1),yieldRate=value(fields[i+2],1)
    const percentages=stride===4?(fields[i+3]||'').split(';').map(s=>s.trim()).filter(Boolean):[]
    items.push({code,factor,yieldRate,qty:cost(factor*yieldRate),percentages})
   }
   parts.set(id,items)
  }
 }
 const visited=new Set(),active=new Set()
 function resolve(c){
  if(active.has(c))throw Error('Descomposición circular en '+c.code)
  if(visited.has(c))return
  if(active.size>48)throw Error('Demasiados niveles de descomposición.')
  active.add(c)
  let weight=1,depth=1
  const lines=parts.get(c.code)||[]
  const explicit=new Set(lines.flatMap(r=>r.percentages))
  for(const row of lines){
   const code=aliases.get(row.code)||row.code
   const sub=concepts.get(code)
   const percent=explicit.has(row.code)||/[%&]/.test(row.code)
   if(sub&&!percent)resolve(sub)
   weight+=sub?.weight||1;depth=Math.max(depth,1+(sub?.depth||1))
   if(weight>100000||depth>48)throw Error('Descomposición excesiva en '+c.code)
   const part={...(sub||{code,title:code,price:null,unit:'',parts:[]}),...row,percent}
   if(!percent&&(sub?.incomplete||sub?.price==null))c.incomplete=true
   if(row.percentages.some(p=>c.parts.some(r=>r.code===p)))throw Error('Porcentaje fuera de orden en '+c.code)
   c.parts.push(part)
  }
  if(lines.length&&!c.incomplete){
   const computed=sumParts(c.parts)
   c.calculated=computed
   if(c.price==null)c.price=computed
  }
  active.delete(c);visited.add(c)
  c.weight=weight;c.depth=depth
 }
 for(const c of concepts.values())if(c.unit&&!c.code.endsWith('#'))resolve(c)
 const list=[...concepts.values()].filter(c=>c.unit&&c.price!=null&&c.price>=0&&!c.code.endsWith('#')&&!/[%&]/.test(c.code))
 if(!list.length)throw Error('No hay conceptos valorados con unidad de medición.')
 return list
}
function sumParts(parts){
 const tagged=new Set(parts.flatMap(t=>t.percentages||[]))
 let sum=0
 for(const [i,t] of parts.entries()){
  t.qty=cost(value(t.factor,1)*value(t.yieldRate??t.qty,1))
  if(t.percent){
   const prefix=t.code.split(/[%&]/)[0]
   t.price=cost(parts.slice(0,i).reduce((a,r)=>a+((tagged.has(t.code)?r.percentages?.includes(t.code):r.code.startsWith(prefix))?r.amount:0),0))
  }
  t.amount=cost(value(t.price)*t.qty)
  sum+=t.amount
  if(!Number.isFinite(sum)||Math.abs(sum)>1e10)throw Error('Importe fuera de rango · '+t.code)
 }
 return cost(sum)
}
export function priceSource(r){
 if(r.incomplete)throw Error('Descomposición incompleta · '+r.code)
 if(r.weight>4000)throw Error('Más de 4.000 líneas en esta partida. Selecciona una unidad de obra.')
 // A line belongs to its occurrence. A change to this project never mutates the external bank.
 return JSON.parse(JSON.stringify(r))
}
export function reprice(tree,depth=0){
 if(depth>48||tree.incomplete)throw Error('Descompuesto inválido.')
 if(!tree.parts?.length)return value(tree.price)
 for(const part of tree.parts)if(!part.percent)part.price=reprice(part,depth+1)
 tree.calculated=sumParts(tree.parts)
 tree.price=depth?tree.calculated:+tree.calculated.toFixed(2)
 if(tree.price<0&&!depth)throw Error('El precio total sería negativo.')
 return tree.price
}
export function bankMatches(rows,bank){
 const byName=new Map()
 for(const g of bank){
  if(g.incomplete)continue
  const key=norm(g.title)+'|'+norm(g.unit)
  byName.set(key,byName.has(key)?null:g)
 }
 return rows.map(r=>byName.get(norm(r.title)+'|'+norm(r.unit))||null)
}


// Stable distinct IDs for separately edited occurrences. Remap percentage masks to explicit targets.
export function writeParts(source,parent,date,plain,nextCode,rows,depth=0){
 if(!source?.parts?.length)return
 if(depth>48)throw Error('Demasiados niveles de precios.')
 const lines=source.parts
 const ids=lines.map(r=>(r.percent?(r.code.includes('&')?'&':'%'):'')+nextCode())
 const linked=lines.map(()=>[])
 for(const [i,t] of lines.entries())if(t.percent){
  const prefix=t.code.split(/[%&]/)[0],explicit=lines.some(l=>l.percentages?.includes(t.code))
  for(let j=0;j<i;j++)if(explicit?lines[j].percentages?.includes(t.code):lines[j].code.startsWith(prefix))linked[j].push(ids[i])
  if(!linked.some(tags=>tags.includes(ids[i])))throw Error('Porcentaje sin base · '+t.code)
 }
 const detail=lines.map((r,j)=>[ids[j],value(r.factor,1),value(r.yieldRate??r.qty,1),linked[j].join(';')].join('\\')+'\\').join('')
 rows.push('~D|'+parent+'||'+detail+'|')
 for(const [i,r] of lines.entries()){
  const kind=/^[01234]$/.test(r.kind)?r.kind:'0'
  rows.push(['~C',ids[i],plain(r.unit),plain(r.title||r.code),value(r.price),date,kind,''].join('|'))
  rows.push('~T|'+ids[i]+'|'+plain(r.code)+' · '+plain(r.title)+'|')
  writeParts(r,ids[i],date,plain,nextCode,rows,depth+1)
 }
}

