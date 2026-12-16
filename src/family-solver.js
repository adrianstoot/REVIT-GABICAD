// Phase V: Autodesk Revit Family Engine — Bidirectional Reference Plane & Dimension Lock Solver (EQ + Locks),
// Nested Shared Families (Schedulable & IFC4 IFCRELAGGREGATES), Official Revit Type Catalog (.txt) Parser/Exporter,
// Per-Solid Detail Level Visibility (Bajo/Medio/Alto), Internal Parametric Arrays & Independent 2D Symbolic CAD Lines!
import {solve} from './formulas.js'
import {esc} from './plan.js'

// ============================================================================
// 1. BIDIRECTIONAL REFERENCE PLANE & DIMENSION LOCK SOLVER (EQ + CANDADOS)
// ============================================================================
import {solveConstraints,referencePlanes,dimensionLocks} from './constraint-solver.js'
export const defaultReferencePlanes=referencePlanes,defaultConstraints=dimensionLocks
export const solveFamilyConstraints=(planes,locks,dims)=>solveConstraints(planes?.length?planes:referencePlanes(),locks??dimensionLocks(),dims)

// Flex test: sweeps W/D/H across [0.75x, 1.0x, 1.35x] validating bidirectional constraint stability!
export function flexFamilyTest(params,planes,constraints,lookupTables){
 const factors=[.75,1,1.35],results=[]
 for(const f of factors){
  const testParams={...params}
  for(const k of ['W','D','H']){
   const n=Number(String(testParams[k]||'').replace(',','.'))
   if(Number.isFinite(n)&&n>0)testParams[k]=String(+(n*f).toFixed(4))
  }
  const dims=solve(testParams,lookupTables)
  const sol=solveFamilyConstraints(planes,constraints,dims)
  results.push({factor:f,converged:sol.converged,residual:sol.residual,W:dims.W,D:dims.D,H:dims.H})
 }
 return {ok:results.every(r=>r.converged),results}
}

// ============================================================================
// 2. OFFICIAL AUTODESK REVIT TYPE CATALOG (.txt) PARSER & EXPORTER
// ============================================================================
const UNIT_TO_M={
 MILLIMETERS:1/1000,CENTIMETERS:1/100,DECIMETERS:1/10,METERS:1,
 FEET:.3048,INCHES:.0254,SQUARE_METERS:1,CUBIC_METERS:1,OTHER:1,CURRENCY:1,GENERAL:1
}

// Parse official Revit Type Catalog .txt:
// Header: ,Param1##LENGTH##MILLIMETERS,Param2##LENGTH##METERS,Cost##CURRENCY##
// Rows:   TypeName,1600,0.75,245
export function parseRevitTypeCatalog(rawText){
 const lines=String(rawText||'').split(/\r?\n/).map(l=>l.trim()).filter(Boolean)
 if(lines.length<2)throw Error('El catálogo de tipos .txt necesita cabecera y al menos un tipo.')
 const splitCSV=line=>{
  const out=[];let cur='',inQ=false
  for(const ch of line){
   if(ch==='"')inQ=!inQ
   else if(ch===','&&!inQ){out.push(cur.trim());cur=''}
   else cur+=ch
  }
  out.push(cur.trim());return out
 }
 const headers=splitCSV(lines[0]).slice(1).map(h=>{
  const [name,dtype='LENGTH',unit='METERS']=h.split('##')
  return {name:name.trim(),dtype:dtype.toUpperCase(),unit:unit.toUpperCase(),scale:UNIT_TO_M[unit.toUpperCase()]??1}
 })
 if(!headers.length||headers.some(h=>!h.name))throw Error('Cabecera de catálogo .txt no válida.')
 const catalog=[]
 for(let i=1;i<lines.length;i++){
  const cols=splitCSV(lines[i])
  const typeName=cols[0]
  if(!typeName)continue
  const params={}
  headers.forEach((h,idx)=>{
   const raw=cols[idx+1]
   if(raw==null||raw==='')return
   const n=Number(raw.replace(',','.'))
   if(Number.isFinite(n)&&h.dtype==='LENGTH')params[h.name]=String(+(n*h.scale).toFixed(5))
   else params[h.name]=raw
  })
  catalog.push({name:typeName,params})
 }
 if(!catalog.length)throw Error('No se encontraron tipos válidos en el catálogo .txt.')
 return {headers,catalog}
}

export function exportRevitTypeCatalog(typeCatalog,paramKeys){
 const keys=paramKeys?.length?paramKeys:Object.keys(typeCatalog[0]?.params||{})
 const header=','+keys.map(k=>`${k}##LENGTH##MILLIMETERS`).join(',')
 const rows=typeCatalog.map(t=>{
  const vals=keys.map(k=>{
   const n=Number(String(t.params?.[k]??'').replace(',','.'))
   return Number.isFinite(n)?Math.round(n*1000):String(t.params?.[k]??'')
  })
  return `"${String(t.name).replaceAll('"','""')}",${vals.join(',')}`
 })
 return [header,...rows].join('\r\n')
}

// ============================================================================
// 3. NESTED SHARED FAMILIES & INTERNAL PARAMETRIC ARRAYS
// ============================================================================
export const NESTED_PRESETS={
 'Manilla / Tirador acero':{category:'Carpintería',shared:true,w:.14,d:.06,h:.04,mat:'Acero',xExpr:'0',yExpr:'H*0.5',zExpr:'D/2+0.03',countExpr:'1',dxExpr:'0'},
 'Pata regulable metálica':{category:'Mobiliario',shared:true,w:.06,d:.06,h:.12,mat:'Grafito',xExpr:'-W/2+0.12',yExpr:'0',zExpr:'0',countExpr:'max(2, round(W/0.7))',dxExpr:'(W-0.24)/max(1,count-1)'},
 'Difusor lineal integrado':{category:'Equipos mecánicos',shared:true,w:.45,d:.12,h:.08,mat:'Aluminio',xExpr:'0',yExpr:'H-0.08',zExpr:'0',countExpr:'1',dxExpr:'0'},
 'Luminaria LED empotrada':{category:'Luminarias',shared:true,w:.22,d:.22,h:.06,mat:'Blanco',xExpr:'-W/3',yExpr:'H-0.06',zExpr:'0',countExpr:'2',dxExpr:'W*0.66'}
}

// Compile nested shared families (including internal formula-driven arrays!) into world-local 3D solids + schedulable metadata
export function expandNestedFamilies(e,lookupTables){
 const nested=e?.nested
 if(!Array.isArray(nested)||!nested.length)return {solids:[],sharedItems:[]}
 const baseDims=e.params?solve(e.params,lookupTables):{W:e.w||1,D:e.depth||e.w||1,H:e.h||1}
 const solids=[],sharedItems=[]
 for(const [nIdx,nf] of nested.entries()){
  const cntRaw=nf.countExpr?solve({...baseDims,_c:String(nf.countExpr)},lookupTables)._c:(nf.count||1)
  const count=Math.max(1,Math.min(24,Math.round(cntRaw)||1))
  const ctx={...baseDims,count}
  const ev=(expr,fallback=0)=>{
   if(expr==null||expr==='')return fallback
   const n=Number(expr);if(Number.isFinite(n))return n
   try{return solve({...ctx,_v:String(expr)},lookupTables)._v}catch{return fallback}
  }
  const x0=ev(nf.xExpr,nf.x||0),y0=ev(nf.yExpr,nf.y||0),z0=ev(nf.zExpr,nf.z||0)
  const dx=ev(nf.dxExpr,nf.dx||0),dz=ev(nf.dzExpr,nf.dz||0)
  const w=Math.max(.02,ev(nf.wExpr,nf.w||.12)),d=Math.max(.02,ev(nf.dExpr,nf.d||.12)),h=Math.max(.02,ev(nf.hExpr,nf.h||.12))
  for(let i=0;i<count;i++){
   const px=x0+dx*i,pz=z0+dz*i
   solids.push({x:px,y:y0,z:pz,w,d,h,mat:nf.mat||'Acero',form:nf.form||'Extrusión',nestedName:nf.name,visLow:false,visMed:true,visHigh:true})
   if(nf.shared){
    sharedItems.push({
     parentId:e.id,
     subId:`${e.id}-S${nIdx+1}-${i+1}`,
     name:nf.name,
     category:nf.category||'Modelos genéricos',
     material:nf.mat||'Acero',
     w,d,h,
     volume:+(w*d*h).toFixed(6),
     shared:true
    })
   }
  }
 }
 return {solids,sharedItems}
}

// ============================================================================
// 4. PER-SOLID DETAIL VISIBILITY & INDEPENDENT 2D SYMBOLIC CAD REPRESENTATION
// ============================================================================
export function solidVisibleAtDetail(part,detail='Alto'){
 if(detail==='Bajo'&&part.visLow===false)return false
 if(detail==='Medio'&&part.visMed===false)return false
 if(detail==='Alto'&&part.visHigh===false)return false
 return true
}

export function renderFamilySymbolic2D(e,s,color,ink,detail='Alto'){
 const sym=e.symbolic2D
 if(!sym||sym==='Ninguno'||detail==='Alto'&&!e.forceSymbolic)return null
 const hw=(e.w||1)*s/2,hd=(e.depth||e.w||1)*s/2
 if(sym==='Mobiliario / Mesa'){
  return `<rect x="${-hw}" y="${-hd}" width="${hw*2}" height="${hd*2}" fill="${ink}" stroke="${color}" stroke-width="1.2"/><line x1="${-hw+4}" y1="${-hd+4}" x2="${hw-4}" y2="${hd-4}" stroke="${color}" stroke-width=".5" opacity=".45"/><line x1="${hw-4}" y1="${-hd+4}" x2="${-hw+4}" y2="${hd-4}" stroke="${color}" stroke-width=".5" opacity=".45"/>`
 }
 if(sym==='Sanitario / Lavabo'){
  return `<rect x="${-hw}" y="${-hd}" width="${hw*2}" height="${hd*2}" rx="4" fill="${ink}" stroke="${color}" stroke-width="1.2"/><ellipse rx="${hw*.72}" ry="${hd*.65}" fill="none" stroke="${color}" stroke-width=".9"/><circle cy="${-hd*.35}" r="2.2" fill="${color}"/>`
 }
 if(sym==='Luminaria / Símbolo'){
  const r=Math.max(hw,hd)*.85
  return `<circle r="${r}" fill="${ink}" stroke="${color}" stroke-width="1.2"/><path d="M${-r*.7} ${-r*.7}L${r*.7} ${r*.7}M${r*.7} ${-r*.7}L${-r*.7} ${r*.7}" stroke="${color}" stroke-width=".9"/>`
 }
 if(sym==='Equipo MEP / Difusor'){
  return `<rect x="${-hw}" y="${-hd}" width="${hw*2}" height="${hd*2}" fill="${ink}" stroke="${color}" stroke-width="1.2"/><path d="M${-hw} ${-hd}L${hw} ${hd}M${hw} ${-hd}L${-hw} ${hd}" stroke="${color}" stroke-width=".8"/><rect x="${-hw*.45}" y="${-hd*.45}" width="${hw*.9}" height="${hd*.9}" fill="${ink}" stroke="${color}" stroke-width=".8"/>`
 }
 return null
}
