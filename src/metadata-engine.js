import {zipSync,strToU8} from 'fflate'
import {inventory,projectData} from './delivery.js'
const clean=s=>String(s??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').slice(0,32767)
const xml=s=>clean(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const office='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const schema='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const rels=rows=>'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+rows.map(([type,target],i)=>`<Relationship Id="rId${i+1}" Type="${office}/${type}" Target="${target}"/>`).join('')+'</Relationships>'
export function deliveryBook(d,prices=inventory(d)){
 const elements=[['ID','GlobalId','Categoría','Tipo','Nivel','Material','Espesor/ancho (m)','Altura (m)','EPSG','Este','Norte','Cota','Volumen OCCT (m³)']]
 const properties=[['ID','GlobalId','Ámbito','Grupo','Propiedad','Valor','GUID de definición']]
 const classes=[['ID','GlobalId','Sistema','Código']]
 const costs=[['Capítulo','Partida','Unidad','Cantidad','Precio (€)','Importe (€)','Banco','Código']]
 const issues=[['Referencia','Título','Estado','Responsable','IDs','GUID BCF']]
 for(const e of d.items){
  const m=projectData(d,e),c=m.location
  elements.push([e.id,m.guid,e.k,e.type,m.level,e.mat,e.w,e.h,c.epsg,c.east,c.north,c.z,e.occt?.volume])
  for(const p of m.parameters)properties.push([e.id,m.guid,p.scope,'GABI',p.name,p.value,p.guid])
  for(const p of m.ifc)properties.push([e.id,m.guid,p.scope||'IFC',p.pset||p.set,p.name||p.key,p.value,p.guid])
  for(const [name,value] of Object.entries(m.classes))classes.push([e.id,m.guid,name,typeof value==='object'?JSON.stringify(value):value])
 }
 for(const r of prices)costs.push([r.cat,r.title,r.unit,r.qty,r.price,+(r.qty*r.price).toFixed(2),r.source?.file,r.source?.code])
 for(const r of d.issues||[])issues.push([r.id,r.title,r.status,r.assignee,(r.ids||[r.elementId]).join(', '),r.bcfGuid])
 const sheets=[['Elementos',elements],['Parámetros',properties],['Clasificaciones',classes],['Presupuesto',costs],['Incidencias',issues]]
 const details=[['Partida','Ruta','Código','Concepto','Unidad','Factor','Rendimiento','Precio','Importe','Banco']]
 function append(root,p,path,depth=0){
  if(depth>48)throw Error('Demasiados niveles de descomposición.')
  for(const [i,part] of (p.parts||[]).entries()){
   const key=path+'.'+(i+1)
   details.push([root,key,part.code,part.title,part.unit,part.factor??1,part.yieldRate??part.qty,part.price,part.amount??part.qty*part.price,part.file])
   append(root,part,key,depth+1)
  }
 }
 for(const r of prices)if(r.source)append(r.title,r.source,r.source.code)
 if(details.length>1)sheets.push(['Descompuestos',details])
 const files={}
 function put(path,body){files[path]=strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+body)}
 put('_rels/.rels',rels([['officeDocument','xl/workbook.xml']]))
 put('xl/_rels/workbook.xml.rels',rels([...sheets.map((_,i)=>['worksheet','worksheets/sheet'+(i+1)+'.xml']),['styles','styles.xml']]))
 put('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+['workbook','styles',...sheets.map((_,i)=>'worksheets/sheet'+(i+1))].map((p,i)=>`<Override PartName="/xl/${p}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${i===0?'sheet.main':i===1?'styles':'worksheet'}+xml"/>`).join('')+'</Types>')
 put('xl/workbook.xml',`<workbook xmlns="${schema}" xmlns:r="${office}"><sheets>`+sheets.map(([name],i)=>`<sheet name="${xml(name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')+'</sheets></workbook>')
 put('xl/styles.xml',`<styleSheet xmlns="${schema}"><fonts count="2"><font><sz val="10"/><name val="Segoe UI"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="10"/><name val="Segoe UI"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF24517D"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf xfId="0"/><xf fontId="1" fillId="2" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`)
 for(const [i,[name,rows]] of sheets.entries()){
  if(rows.length>1048576)throw Error('Demasiadas filas en '+name)
  const col=j=>String.fromCharCode(65+j)
  const ref='A1:'+col(rows[0].length-1)+rows.length
  const widths=rows[0].map((_,j)=>Math.min(56,Math.max(14,...rows.slice(0,150).map(r=>clean(r[j]).length+4))))
  let body=`<worksheet xmlns="${schema}"><dimension ref="${ref}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>`+widths.map((w,j)=>`<col min="${j+1}" max="${j+1}" width="${w}" customWidth="1"/>`).join('')+'</cols><sheetData>'
  body+=rows.map((r,n)=>`<row r="${n+1}"${n===0?' ht="22" customHeight="1"':''}>`+r.map((v,j)=>{
   const a=col(j)+(n+1)
   if(Number.isFinite(v))return `<c r="${a}"><v>${v}</v></c>`
   return `<c r="${a}" s="${n?0:1}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`
  }).join('')+'</row>').join('')
  put('xl/worksheets/sheet'+(i+1)+'.xml',body+`</sheetData><autoFilter ref="${ref}"/></worksheet>`)
 }
 return zipSync(files,{level:4})
}

const norm=s=>String(s??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/²/g,'2').replace(/³/g,'3').replace(/[. ]+/g,' ').trim()
export {readBank,bankMatches} from './bc3-bank.js'
export function sharedText(defs){
 const groups=[...new Set(defs.map(p=>p.group||'General'))]
 const lines=['# This is a Revit shared parameter file.','# Do not edit manually.','*META\tVERSION\tMINVERSION','META\t2\t1','*GROUP\tID\tNAME',...groups.map((g,i)=>'GROUP\t'+(i+1)+'\t'+g),'*PARAM\tGUID\tNAME\tDATATYPE\tDATACATEGORY\tGROUP\tVISIBLE\tDESCRIPTION\tUSERMODIFIABLE\tHIDEWHENNOVALUE']
 for(const p of defs)lines.push(['PARAM',p.guid,p.name,p.dataType||({'Número':'NUMBER','Sí/No':'YESNO'}[p.kind]||'TEXT'),p.category||'',groups.indexOf(p.group||'General')+1,p.visible??1,p.description||'',p.modifiable??1,p.hideEmpty??0].join('\t'))
 return lines.join('\r\n')+'\r\n'
}
export function parseShared(raw,existing=[]){
 const rows=raw.replace(/^\uFEFF/,'').split(/\r?\n/).map(s=>s.split('\t'))
 const groups=new Map(rows.filter(r=>r[0]==='GROUP').map(r=>[r[1],r[2]]))
 const known=new Map(existing.map(p=>[p.guid.toLowerCase(),p]))
 const names=new Map(existing.map(p=>[norm(p.name),p.guid.toLowerCase()]))
 const out=[]
 for(const [type,guid,name,dataType,category,group,visible,description,modifiable,hideEmpty] of rows){
  if(type!=='PARAM')continue
  const id=guid?.trim().toLowerCase()
  if(!name?.trim()||!dataType||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))throw Error('Definición compartida incompleta o GUID inválido.')
  const old=known.get(id),key=norm(name)
  const kind=dataType==='YESNO'?'Sí/No':/^(NUMBER|INTEGER|LENGTH|AREA|VOLUME|ANGLE|SLOPE|CURRENCY|MASS_DENSITY)$/.test(dataType)?'Número':'Texto'
  if(names.has(key)&&names.get(key)!==id||old&&(norm(old.name)!==key||old.kind!==kind||old.dataType&&old.dataType!==dataType))throw Error('Conflicto de definición en '+name)
  if(old)continue
  const def={guid:id,name,group:groups.get(group)||'General',dataType,kind,category,visible,description,modifiable,hideEmpty}
  known.set(id,def);names.set(key,id);out.push(def)
 }
 return out
}

