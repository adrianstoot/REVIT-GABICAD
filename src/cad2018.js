// DXF for GABI primitives. Keep the old R2010 writer readable for archived exports.
const classes={LINE:'Line',LWPOLYLINE:'Polyline',TEXT:'Text',CIRCLE:'Circle',ARC:'Circle'}
const aia={SECCION_CORTE:'A-SECT-CUT',SECCION_PROYECCION:'A-SECT-PROJ',SECCION_NIVELES:'A-ANNO-LEVL',
 TRUSS_TOP:'S-TRUS-TOP',TRUSS_BOTTOM:'S-TRUS-BOTM',TRUSS_VERTICAL:'S-TRUS-VERT',TRUSS_DIAGONAL:'S-TRUS-DIAG'}
function layerName(key,iso){
 const n=aia[key]||(/^[A-Z]-/.test(key)?key:'A-'+key.replace(/[^A-Z0-9-]/g,'').slice(0,20))
 if(!iso)return n
 return n[0]+'-'+n.slice(2).replaceAll('-','').slice(0,6).padEnd(6,'-')+(n.includes('ANNO')?'T-':'E-')
}
export function r2018(raw,{standard='AIA',units='Metros'}={}){
 const factor=units==='Milímetros'?1000:units==='Centímetros'?100:1
 const rows=raw.trim().split(/\r?\n/),layers=new Map([['0',7]]),entities=[],iso=standard.startsWith('ISO')
 let group,header='',inModel=false,serial=256
 const handle=()=> (serial++).toString(16).toUpperCase()
 for(let i=0;i<rows.length;i+=2){
  const c=Number(rows[i]),v=rows[i+1]
  if(c===0){header=v;group=null;if(v==='ENDSEC')inModel=false
   if(inModel&&Object.hasOwn(classes,v)){group={kind:v,fields:[]};entities.push(group)}
  }else if(header==='SECTION'&&c===2)inModel=v==='ENTITIES'
  else if(header==='LAYER'&&c===2)group={name:layerName(v,iso)}
  else if(header==='LAYER'&&c===62&&group)layers.set(group.name,+v)
  else if(group?.fields){
   if(c===8){group.name=layerName(v,iso);if(!layers.has(group.name))layers.set(group.name,7)}
   else if(c===62)group.col=+v
   else if(c>=10&&c<=40){
    if(!Number.isFinite(+v))throw Error('Coordenadas CAD no válidas.')
    group.fields.push(c,+((+v)*factor).toFixed(7))
   }else group.fields.push(c,v)
  }
 }
 if(!entities.length)throw Error('La vista no contiene geometría CAD exportable.')
 const out=[0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1032',9,'$HANDSEED',5,'0',9,'$INSUNITS',70,factor===1?6:factor===1000?4:5,9,'$MEASUREMENT',70,1,0,'ENDSEC',0,'SECTION',2,'TABLES']
 function table(kind,subclass,records){
  const id=handle()
  out.push(0,'TABLE',2,kind,5,id,330,0,100,'AcDbSymbolTable',70,records.length)
  for(const [key,fields,h] of records)out.push(0,kind,5,h||handle(),330,id,100,'AcDbSymbolTableRecord',100,'AcDb'+subclass,2,key,70,0,...fields)
  out.push(0,'ENDTAB')
 }
 table('LTYPE','LinetypeTableRecord',['ByBlock','ByLayer','Continuous'].map(n=>[n,[3,'',72,65,73,0,40,0]]))
 table('LAYER','LayerTableRecord',[...layers].map(([n,color])=>[n,[62,color,6,'Continuous',370,-3]]))
 table('STYLE','TextStyleTableRecord',[['Standard',[40,0,41,1,50,0,71,0,42,.2*factor,3,'txt',4,'']]])
 table('APPID','RegAppTableRecord',[['ACAD',[]]])
 const spaces=[['*Model_Space',[],handle()],['*Paper_Space',[],handle()]]
 table('BLOCK_RECORD','BlockTableRecord',spaces)
 out.push(0,'ENDSEC',0,'SECTION',2,'BLOCKS')
 for(const [key,,id] of spaces){
  out.push(0,'BLOCK',5,handle(),330,id,100,'AcDbEntity',8,0,100,'AcDbBlockBegin',2,key,70,0,10,0,20,0,30,0,3,key,1,'',
  0,'ENDBLK',5,handle(),330,id,100,'AcDbEntity',8,0,100,'AcDbBlockEnd')
 }
 out.push(0,'ENDSEC',0,'SECTION',2,'ENTITIES')
 for(const {kind,name,fields,col} of entities){
  out.push(0,kind,5,handle(),330,spaces[0][2],100,'AcDbEntity',8,name||0)
  if(col)out.push(62,col)
  out.push(100,'AcDb'+classes[kind])
  for(let i=0;i<fields.length;i+=2){
   if(kind==='ARC'&&fields[i]===50)out.push(100,'AcDbArc')
   out.push(fields[i],fields[i+1])
  }
  if(kind==='TEXT')out.push(7,'Standard',100,'AcDbText',73,0)
 }
 out[11]=handle()
 return [...out,0,'ENDSEC',0,'EOF',''].join('\r\n')
}
export async function cadConvert(action,data){
 if(location.protocol==='file:')throw Error('Abre GABI con el servidor local para convertir DWG.')
 const res=await fetch('/api/bim',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'cad',action,data})})
 const result=await res.json()
 if(!result.ok)throw Error(result.error||'Conversión CAD interrumpida.')
 return result
}
export function asBase64(bytes){
 let text=''
 for(let i=0;i<bytes.length;i+=16384)text+=String.fromCharCode(...bytes.subarray(i,i+16384))
 return btoa(text)
}
