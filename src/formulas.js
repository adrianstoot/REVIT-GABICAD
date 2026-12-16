// Parsed expressions are evaluated against named numeric parameters only.
// Lengths are stored in metres. Angles are expressed in degrees.
const units={m:1,cm:.01,mm:.001,ft:.3048,in:.0254,deg:1,'°':1}
const radians=Math.PI/180
const unary={abs:Math.abs,sqrt:Math.sqrt,ln:Math.log,log:Math.log10,exp:Math.exp,round:Math.round,roundup:Math.ceil,rounddown:Math.floor,
 sin:x=>Math.sin(x*radians),cos:x=>Math.cos(x*radians),tan:x=>Math.tan(x*radians),asin:x=>Math.asin(x)/radians,acos:x=>Math.acos(x)/radians,atan:x=>Math.atan(x)/radians,not:x=>Number(!x)}
const aliases={si:'if',redondear:'round',raiz:'sqrt',y:'and',o:'or',no:'not',sen:'sin'}
export const defaultLookupTables={
 'Tuberias_EN':[
  {DN:50,OD:0.0603,Espesor:0.0036,Brida:0.165},
  {DN:80,OD:0.0889,Espesor:0.0040,Brida:0.200},
  {DN:100,OD:0.1143,Espesor:0.0045,Brida:0.220},
  {DN:150,OD:0.1683,Espesor:0.0050,Brida:0.285},
  {DN:200,OD:0.2191,Espesor:0.0063,Brida:0.340}
 ],
 'Perfiles_IPE':[
  {Serie:200,Alto:0.200,Ancho:0.100,Alma:0.0056,Ala:0.0085},
  {Serie:300,Alto:0.300,Ancho:0.150,Alma:0.0071,Ala:0.0107},
  {Serie:400,Alto:0.400,Ancho:0.180,Alma:0.0086,Ala:0.0135}
 ]
}
export function parseLookupCSV(csv){
 const lines=String(csv||'').trim().split(/\r?\n/).filter(Boolean)
 if(lines.length<2)return []
 const sep=lines[0].includes(';')?';':','
 const headers=lines[0].split(sep).map(s=>s.trim().replace(/^"|"$/g,''))
 return lines.slice(1).map(ln=>{
  const vals=ln.split(sep).map(s=>s.trim().replace(/^"|"$/g,''))
  const row={}
  headers.forEach((h,i)=>{const n=Number(vals[i]?.replace(',','.'));row[h]=Number.isFinite(n)&&vals[i]!==''?n:vals[i]})
  return row
 })
}
export function solve(fields,lookupTables=defaultLookupTables){
 if(!fields||Array.isArray(fields)||typeof fields!=='object'||Object.keys(fields).length>128)throw Error('Conjunto de parámetros no válido.')
 const tables={...defaultLookupTables,...(lookupTables||{})}
 const stack=new Set(),memo=Object.create(null)
 function value(name){
  if(Object.hasOwn(memo,name))return memo[name]
  if(!Object.hasOwn(fields,name))throw Error('Parámetro desconocido · '+name)
  if(stack.has(name))throw Error('Referencia circular · '+name)
  stack.add(name)
  let src=String(fields[name]).trim().replace(/^=/,'')
  if(src.includes(';')||!/[A-Za-z_]\w*\s*\(/.test(src))src=src.replaceAll(',','.')
  const fail=()=>{throw Error('Revise la fórmula de '+name)}
  if(!src||src.length>300)fail()
  const tokens=src.match(/"[^"]*"|'[^']*'|[A-Za-z_][A-Za-z_0-9]*|\d*\.?\d+|>=|<=|<>|!=|==|[^\s]/g)||[]
  let i=0
  const eat=t=>tokens[i]===t&&(i++,true)
  const checked=n=>{if(!Number.isFinite(n))fail();return n}
  function call(label){
   let key=label.toLowerCase(),args=[]
   if(Object.hasOwn(aliases,key))key=aliases[key]
   if(key==='size_lookup'){
    const rawArgs=[]
    if(!eat(')')){
     do{
      const tk=tokens[i]
      if(tk&&(/^"[^"]*"$/.test(tk)||/^'[^']*'$/.test(tk))){i++;rawArgs.push(()=>tk.slice(1,-1))}
      else rawArgs.push(compare())
     }while(eat(',')||eat(';'))
     if(!eat(')'))fail()
    }
    if(rawArgs.length<4)throw Error('size_lookup requiere Tabla, Columna, Defecto y Clave.')
    return ()=>{
     const tblName=String(rawArgs[0]()),colName=String(rawArgs[1]()),defVal=Number(rawArgs[2]()),keyVal=Number(rawArgs[3]())
     const rows=tables[tblName]
     if(!Array.isArray(rows)||!rows.length)return checked(defVal)
     const keyCol=Object.keys(rows[0])[0]
     const hit=rows.find(r=>Math.abs(Number(r[keyCol])-keyVal)<1e-6)
     const out=hit&&hit[colName]!=null?Number(hit[colName]):defVal
     return checked(out)
    }
   }
   if(!eat(')')){
    do{args.push(compare())}while(eat(',')||eat(';'))
    if(!eat(')'))fail()
   }
   if(key==='if'&&args.length===3)return ()=>args[0]()?args[1]():args[2]()
   if(key==='and'&&args.length)return ()=>Number(args.every(f=>f()))
   if(key==='or'&&args.length)return ()=>Number(args.some(f=>f()))
   if(['min','max'].includes(key)&&args.length)return ()=>Math[key](...args.map(f=>f()))
   if(Object.hasOwn(unary,key)&&args.length===1)return ()=>checked(unary[key](args[0]()))
   if(key==='pi'&&!args.length)return ()=>Math.PI
   throw Error('Función o argumentos no válidos · '+label)
  }
  function atom(){
   if(eat('(')){const inner=compare();if(!eat(')'))fail();return inner}
   const token=tokens[i++]
   if(/^[A-Za-z_]/.test(token||'')){
    if(eat('('))return call(token)
    if(token.toLowerCase()==='pi'&&!Object.hasOwn(fields,token))return ()=>Math.PI
    if(!Object.hasOwn(fields,token))throw Error('Parámetro desconocido · '+token)
    return ()=>value(token)
   }
   const n=checked(Number(token))
   const unit=String(tokens[i]).toLowerCase()
   if(Object.hasOwn(units,unit)){i++;return ()=>n*units[unit]}
   return ()=>n
  }
  function factor(){
   if(eat('-')){const a=factor();return ()=>-a()}
   if(eat('+'))return factor()
   const a=atom()
   if(eat('^')){const b=factor();return ()=>checked(a()**b())}
   return a
  }
  function product(){
   let n=factor()
   while(tokens[i]==='*'||tokens[i]==='/'){const a=n,op=tokens[i++],b=factor();n=()=>checked(op==='*'?a()*b():a()/b())}
   return n
  }
  function sum(){
   let n=product()
   while(tokens[i]==='+'||tokens[i]==='-'){const a=n,op=tokens[i++],b=product();n=()=>checked(op==='+'?a()+b():a()-b())}
   return n
  }
  function compare(){
   const a=sum(),op=tokens[i]
   if(!['<','>','<=','>=','=','==','!=','<>'].includes(op))return a
   i++
   const b=sum()
   return ()=>{const x=a(),y=b();return Number(op==='<'?x<y:op==='>'?x>y:op==='<='?x<=y:op==='>='?x>=y:op==='!='||op==='<>'?x!==y:x===y)}
  }
  const calculate=compare()
  if(i!==tokens.length)fail()
  const n=checked(calculate())
  if(Math.abs(n)>10000)fail()
  stack.delete(name)
  return memo[name]=n
 }
 for(const k of Object.keys(fields))value(k)
 return memo
}
export const familyDefaults={W:'1.60',D:'0.75',H:'0.78',T:'0.055',Leg:'T * 1.4'}
export const tableParts=[
 ['W','D','T','0','0','H-T','Roble'],
 ...[-1,1].flatMap(x=>[-1,1].map(z=>['Leg','Leg','H-T',x+'*(W/2-Leg)',z+'*(D/2-Leg)','0','Grafito']))
]
const solidForms=['Rectángulo','Elipse','Fundido','Revolución','Barrido','Fundido de barrido']
export const validForms=[...solidForms,'Vacío',...solidForms.slice(1).map(v=>'Vacío · '+v)]
import {referencePlanes,dimensionLocks,solveConstraints} from './constraint-solver.js'
export function compileFamily(params,parts,lookupTables,definition={}){
 const dims=solve(params,lookupTables)
 if(!(dims.W>0&&dims.D>0&&dims.H>0))throw Error('Dimensiones exteriores no válidas.')
 if(!Array.isArray(parts)||!parts.length||parts.length>80)throw Error('Familia sin sólidos o demasiado compleja.')
 const custom=definition.refPlanes?.length>0
 const solution=solveConstraints(custom?definition.refPlanes:referencePlanes(),definition.constraints??dimensionLocks(),dims)
 if(!solution.converged)throw Error('Cotas incompatibles · '+solution.conflicts.join(', '))
 const fields={...params}
 for(const ref of solution.planes){
  if(Object.hasOwn(fields,ref.id))throw Error('Un parámetro y un plano tienen el mismo identificador · '+ref.id)
  fields[ref.id]=ref.pos
 }
 const connectors=(definition.connectors||[]).map(conn=>{
  const c={...conn}
  if(!['Climatización','Electricidad','Fontanería'].includes(c.domain))throw Error('Disciplina de conector no válida.')
  for(const k of ['x','y','z','flow','diameter','width','height']){
   if(c.expressions?.[k]!=null)c[k]=solve({...fields,_value:c.expressions[k]},lookupTables)._value
   if(c[k]!=null&&(!Number.isFinite(c[k])||(['diameter','width','height'].includes(k)&&c[k]<=0)))throw Error('Dimensión de conector no válida · '+k)
  }
  if(![c.x,c.y,c.z].every(Number.isFinite))throw Error('Posición de conector incompleta.')
  return c
 })
 const solids=parts.map((p,index)=>{
 if(!Array.isArray(p)||p.length<7||p.length>9||p[7]&&!validForms.includes(p[7]))throw Error('Extrusión no válida.')
 const values=solve({...fields,_w:p[0],_d:p[1],_h:p[2],_x:p[3],_z:p[4],_y:p[5],_show:p[8]??'1'},lookupTables)
 if(!values._show)return null
 const {_w:w,_d:d,_h:h,_x:x,_y:y,_z:z}=values
 if(!(w>0&&h>0&&d>0))throw Error('La extrusión necesita tres dimensiones positivas.')
 const raw=p[7]||'Rectángulo',negative=raw.startsWith('Vacío'),form=negative?raw.split(' · ')[1]||'Rectángulo':raw
 const category=String(definition.subcategories?.[index]||'').trim(),lod=definition.visibility?.[index]||{}
 return {w,d,h,x,y,z,mat:String(p[6]),...(category?{subcategory:category}:{}),...(lod.low===false?{visLow:false}:{}),...(lod.medium===false?{visMed:false}:{}),...(lod.high===false?{visHigh:false}:{}),...(negative?{form:'Vacío',voidForm:form}:form==='Elipse'?{ellipse:true}:form!=='Rectángulo'?{form}:{})}
 }).filter(Boolean)
 if(!solids.some(p=>p.form!=='Vacío'))throw Error('La familia necesita al menos una extrusión visible.')
 return {w:dims.W,h:dims.H,depth:dims.D,solids,params,parts,...(custom?{refPlanes:solution.planes}:{}),...(definition.connectors?{connectors}:{}),...(lookupTables?{lookupTables}:{})}
}

export const solidVolume=p=>{
 if(p.form==='Vacío')return -p.w*p.d*p.h
 if(p.form==='Fundido')return p.w*p.d*p.h*0.64
 if(p.form==='Revolución')return Math.PI*(p.w/2)**2*p.h*0.72
 if(p.form==='Barrido')return Math.PI*(Math.min(p.w,p.d)*0.18)**2*(p.w+p.h*2)
 if(p.form==='Fundido de barrido')return Math.PI*(Math.min(p.w,p.d)*0.15)**2*(p.w+p.h*2)*.72
 return p.w*p.d*p.h*(p.ellipse?Math.PI/4:1)
}
export const pedestal={W:'1200 mm',D:'W',H:'74 cm',T:'if(W > 1 m, 45 mm, 36 mm)',Core:'max(90 mm, W/9)',Foot:'W * 0.52'}
export const roundParts=[
 ['W','D','T','0','0','H-T','Roble','Elipse','1'],
 ['Core','Core','H-T-0.025-if(W > 0.9 m,0.018,0)','0','0','0.025','Grafito','Elipse','1'],
 ['Foot','Foot','0.025','0','0','0','Grafito','Elipse','1'],
 ['Core*2.7','Core*2.7','0.018','0','0','H-T-0.018','Grafito','Elipse','W > 0.9 m']
]
