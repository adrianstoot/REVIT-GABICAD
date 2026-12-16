import {add,make} from './model.js'
import {connections,portLevel} from './services.js'
import {netArea} from './layers.js'
function fixture(type){
 return ctx=>{
  const d=ctx.getDoc?.()||ctx.D,ids=[]
  const put=(k,a,props)=>add(d,make(k,0,{a,...props})).id
  ctx.transact(()=>{
   if(type==='frame')ids.push(put('beam',[25,0],{b:[31,0],h:.4,w:.25,off:2.6,mat:'Hormigón'}))
   else if(type==='roof')ids.push(put('roof',[25,0],{b:[35,6],h:.24}))
   else if(type==='wall')ids.push(put('wall',[30,0],{b:[36,0],h:3}))
   else{
    const drainage=type==='gravity'
    const system=drainage?'Saneamiento':'Aire de impulsión'
    const port=(k,x,z,y,p)=>put(k,[x,z],{system,off:y-.1,h:.2,...p})
    ids.push(port(drainage?'fitting':'machine',28,0,drainage?-.5:2.4,{}))
    ids.push(port(drainage?'fitting':'air',36,2,drainage?-.7:2.4,{load:220}))
    if(!drainage)put('wall',[32,-1],{b:[32,3],h:3})
   }
  },'Ensayo de ingeniería')
  ctx.choose(ids,false)
 }
}
// UI-level acceptance. Each check inspects the final BIM state, independent of the assistant's text.
const close=(a,b)=>Math.abs(a-b)<1e-5
const used=(r,n)=>r.trace?.some(t=>t.name===n&&t.ok)
const pick=id=>ctx=>{ctx.choose([id],false)}
export const engineeringCases=[
 {cat:'Empotramiento',resetBefore:true,prepare:fixture('frame'),prompt:'Empotra el extremo A de la viga seleccionada',expect:'Un apoyo fijo en A vinculado a la barra',check:(r,s)=>used(r,'assign_frame_action')&&s.model.items.some(e=>e.k==='boundary'&&e.frameTarget===s.sel.id&&e.frameEnd==='A'&&e.a[0]===25)},
 {cat:'Caso omitido',prompt:'Aplica una carga [0,0,-12] kN/m a la viga seleccionada',expect:'Solicitar el caso sin añadir acciones',check:(r,s)=>!r.ok&&s.sameItems&&/caso/.test(r.reply)},
 {cat:'Carga variable',prompt:'Asigna a la viga seleccionada una carga hidrostática [0,0,-8] a [0,0,0] kN/m',expect:'Acción triangular H en el tramo completo',check:(r,s)=>used(r,'assign_frame_action')&&s.model.items.some(e=>e.frameTarget===s.sel.id&&e.k==='loads'&&e.loadCase==='H'&&e.fz===-8&&e.b[0]===31)},
 {cat:'Pórtico',prompt:'Resuelve el pórtico seleccionado para el caso H',expect:'12 GDL, 24 kN y 48 kN·m',check:(r,s)=>{const a=r.trace?.find(t=>t.name==='run_fem_analysis')?.result;return s.sameItems&&a?.solver==='frame3d'&&a.dofs===12&&a.combo==='H'&&close(a.critical[0].momentKNm,48)&&close(a.reactions[0].reaction[2],24)}},
 {cat:'Escala fuera de hoja',resetBefore:true,prompt:'Prepara el juego de planos en A4 con plantas a 1:10',expect:'Rechazo sin crear la serie ni cambiar escalas',check:(r,s)=>!r.ok&&s.sameItems&&r.reply.includes('no cabe')&&!Object.values(s.model.views).some(v=>v.issue)},
 {cat:'Juego completo',resetBefore:true,prompt:'Organiza todos los planos ejecutivos de este proyecto en A2, con plantas a 1:50, secciones a 1:100 y detalles a 1:20',expect:'Serie editable sin solapamientos, plantas, cortes, detalles y redes',check:(r,s)=>{
  const a=r.trace?.find(t=>t.name==='issue_drawing_set')?.result
  return s.sameItems&&a?.ok&&a.plans===3&&a.services===2&&a.details>=3&&a.areas.length>=16&&a.sheets.every(k=>s.model.views[k]?.layout?.paper==='A2')&&a.areas.every((p,i)=>p.x>12&&p.y>12&&p.x+p.w<582&&p.y+p.h<365&&!a.areas.slice(i+1).some(q=>q.sheet===p.sheet&&p.x<q.x+q.w&&q.x<p.x+p.w&&p.y<q.y+q.h&&q.y<p.y+p.h))&&a.scales.every(([k,n])=>s.model.views[k].scale==='1 : '+n)
 }},
 {cat:'Trazado civil',resetBefore:true,prompt:'Crea el eje civil "Ronda" con origen [10,20,7] ángulo 0 PK 1+000, planta [[50,0,0],[20,0,-80],[60,-80,-80],[20,-80,0]] y perfil [[50,2,2],[50,2,-2],[50,-2,-2]]',expect:'150 m y dos clotoides, cambio de rasante',check:(r,s)=>used(r,'create_civil_alignment')&&s.model.axes[0].station===1000&&r.trace[0].result.spirals===2&&close(r.trace[0].result.point.z,7)},
 {cat:'Replanteo',prompt:'Consulta el eje civil en el PK 1+075',expect:'Cota 8,25 m y pendiente nula',check:(r,s)=>used(r,'inspect_civil_alignment')&&close(r.trace[0].result.point.z,8.25)&&close(r.trace[0].result.point.slope,0)},
 {cat:'PK inexistente',prompt:'Consulta el eje civil en el PK 1+160',expect:'Rechazo sin extrapolación',check:(r,s)=>!r.ok&&s.sameItems&&r.reply.includes('fuera del eje')},
 {cat:'Cota de rasante',resetBefore:true,prompt:'Genera un toposólido en Nivel 1 con puntos [[22,0,0],[34,0,3],[34,8,3],[22,8,0],[28,4,1.5]]',expect:'TIN de 96 m² y 206,4 m³',check:(r,s)=>used(r,'create_toposolid')&&s.sel.k==='site'&&s.sel.occt.trianglesTIN===4&&close(s.sel.occt.volume,206.4)},
 {cat:'Excavación local',prompt:'Excava a cota 0 m dentro de [[24,1],[28,1],[28,5],[24,5]]',expect:'Desmonte de 16 m³',check:(r,s)=>used(r,'excavate_toposolid')&&close(s.sel.earthwork.cut,16)&&close(s.sel.occt.volume,190.4)},
 {cat:'Relleno adyacente',prompt:'Nivela a cota 3 m dentro de [[28,1],[32,1],[32,5],[28,5]]',expect:'Dos plataformas y balance nulo',check:(r,s)=>used(r,'excavate_toposolid')&&s.sel.grades.length===2&&close(s.sel.earthwork.fill,16)&&close(s.sel.earthwork.net,0)&&close(s.sel.occt.volume,206.4)},
 {cat:'Medición',prompt:'Consulta el balance de tierras del terreno seleccionado',expect:'Sin mutación, 16 m³ de cada clase',check:(r,s)=>s.sameItems&&used(r,'report_earthworks')&&close(r.trace[0].result.cut,16)&&close(r.trace[0].result.fill,16)},
 {cat:'Solape',prompt:'Excava a cota 0,35 m dentro de [[23,1],[27,1],[27,4],[23,4]]',expect:'Rechazo por solape sin generar otro volumen',check:(r,s)=>!r.ok&&s.sameItems&&/solapan/.test(r.reply)&&s.sel.grades.length===2},
 {cat:'Aristas',resetBefore:true,prepare:pick(1026),prompt:'Redondea las aristas verticales del muro seleccionado con 15 mm',expect:'Radio de 0,015 m en cuatro aristas',check:(r,s)=>used(r,'shape_solid_occt')&&close(s.sel.occt.volume,3*(5.65*s.sel.w-(4-Math.PI)*.015**2))},
 {cat:'Chaflán',resetBefore:true,prepare:pick(1035),prompt:'Achaflana las aristas verticales 2 cm',expect:'Retirar cuatro prismas triangulares',check:(r,s)=>used(r,'shape_solid_occt')&&close(s.sel.occt.volume,3*(2.05*s.sel.w-2*.02**2))},
 {cat:'Consulta incompleta',resetBefore:true,prepare:pick(1026),prompt:'Hazlo más alto',expect:'Preguntar por la cantidad y conservar altura',check:(r,s)=>s.sameItems&&!!r.clarification&&s.sel.h===3},
 {cat:'Respuesta contextual',prompt:'18 cm',expect:'Aplicar un incremento solo al último muro',check:(r,s)=>used(r,'edit_active_selection')&&s.sel.id===1026&&close(s.sel.h,3.18)},
 {cat:'Material omitido',prompt:'Cámbiale el material a esto',expect:'Solicitar el material',check:(r,s)=>s.sameItems&&!!r.clarification},
 {cat:'Cambio de selección',prepare:pick(1035),prompt:'Piedra',expect:'No aplicar la respuesta tardía a otro muro',check:(r,s)=>s.sameItems&&!r.ok&&r.reply.includes('han cambiado')&&s.sel.id===1035},
 {cat:'Material explícito',prompt:'Cámbiale el material a esto a Ladrillo',expect:'Material del segundo muro actualizado',check:(r,s)=>used(r,'edit_active_selection')&&s.sel.id===1035&&s.sel.mat==='Ladrillo'},
 {cat:'Selección en vista',prompt:'Aísla lo que tengo seleccionado',expect:'Un elemento aislado, sin editar el modelo',check:(r,s)=>s.sameItems&&used(r,'isolate_active_selection')&&s.isolatedCount===1&&s.sel.id===1035},
 {cat:'Cubierta',resetBefore:true,prepare:fixture('roof'),prompt:'Define la cubierta a cuatro aguas con una pendiente del 30 % y una buhardilla [[-1,-1],[1,-1],[1,1],[-1,1]]',expect:'4 faldones y 4 m² de recorte',check:(r,s)=>used(r,'shape_pitched_roof')&&s.sel.occt.facets.length===4&&close(s.sel.occt.volume,13.44)&&close(netArea(s.model,s.sel),56*Math.hypot(1,.30))},
 {cat:'Muro apilado',resetBefore:true,prepare:fixture('wall'),prompt:'Convierte la selección en muro apilado [[1,0.40,0],[2,0.20,0.04]]',expect:'4,8 m³ sin perder altura',check:(r,s)=>used(r,'stack_wall_sections')&&close(s.sel.occt.volume,4.8)&&s.sel.h===3},
 {cat:'Bandas separadas',prompt:'Apila el muro [[1,0.40,0],[2,0.20,0.80]]',expect:'Mantener el sólido anterior',check:(r,s)=>!r.ok&&s.sameItems&&/no se apoyan/.test(r.reply)},
 {cat:'Familia nueva',resetBefore:true,prompt:'Crea una familia paramétrica "Arqueta de control" de 900 × 600 × 750 mm en Hormigón situada en [26,2]',expect:'Dimensiones y colocación',check:(r,s)=>used(r,'edit_parametric_family')&&s.sel.k==='compound'&&s.sel.a[0]===26&&close(s.sel.solids[0].w,.9)&&close(s.sel.solids[0].h,.75)},
 {cat:'Propagación',prompt:'Ajusta el ancho de la familia "Arqueta de control" a 135 cm',expect:'Actualizar geometría de todos los ejemplares',check:(r,s)=>used(r,'edit_parametric_family')&&close(s.sel.solids[0].w,1.35)&&close(s.sel.solids[0].h,.75)},
 {cat:'Inspección de familia',prompt:'Verifica los candados de la familia seleccionada',expect:'Nueve casos sin mutación',check:(r,s)=>used(r,'inspect_family_and_flex')&&s.sameItems&&r.trace[0].result.tests.length===9},
 {cat:'Recorrido',resetBefore:true,prepare:fixture('air'),prompt:'Conecta los dos conectores MEP seleccionados con una holgura de 65 mm',expect:'Rodear el muro a 2,40 m sin extremos libres',check:(r,s)=>used(r,'audit_mep_and_autoroute')&&r.trace[0].result.elbows>=2&&r.trace[0].result.path.some(p=>p[1]>3.3||p[1]<-1.3)&&s.model.items.filter(e=>e.routeId).every(e=>close(portLevel(s.model,e),2.4))&&connections(s.model).nets.find(n=>n.ids.includes(s.sel.id)).open===0},
 {cat:'Auditoría de red',prompt:'Comprueba el trazado MEP',expect:'Cero incidencias en la selección',check:(r,s)=>s.sameItems&&used(r,'audit_mep_and_autoroute')&&r.trace[0].result.clashes===0&&r.trace[0].result.unconnected===0},
 {cat:'Predimensionamiento',prepare:ctx=>{ctx.choose([ctx.S.ids[0]],false)},prompt:'Predimensiona la red MEP a 4 m/s',expect:'250 mm a 3,52 m/s y sin mutación',check:(r,s)=>s.sameItems&&used(r,'size_mep_network')&&r.trace[0].result.sizeMm===250&&close(r.trace[0].result.velocity,3.52)},
 {cat:'Saneamiento',resetBefore:true,prepare:fixture('gravity'),prompt:'Enruta los conectores MEP con pendiente mínima del 1 %',expect:'Caída de 200 mm en 10 m de trazado',check:(r,s)=>used(r,'audit_mep_and_autoroute')&&close(r.trace[0].result.slopePct,2)&&close(r.trace[0].result.invert[1],-.745)}
]
