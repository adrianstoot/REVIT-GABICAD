import {labels,english} from './classic'
import {icon} from './icons'
import atlas from './atlas.json'
import {kinds} from './model'
export const shortcuts={MD:'select',WA:'wall',DR:'door',WN:'window',CM:'sofa',CL:'column',SB:'floor',LL:'level',GR:'grid',LI:'line',RP:'ref',RM:'room',RT:'tag',TG:'categoryTag',GP:'group',UG:'ungroup',DI:'dim',EL:'spot',TX:'text',DL:'detailLine',FR:'find',MV:'move',CO:'copy',CC:'copy',RO:'rotate',MM:'mirror',DM:'mirrorLine',AR:'array',RE:'scaleEdit',SL:'split',OF:'offset',PN:'pin',UP:'unpin',DE:'delete',CS:'similar',SA:'same',PT:'paint',SF:'splitFace',LW:'linework',CP:'cope',TL:'thin',VV:'visibility',VG:'visibility',VR:'viewRange',GD:'graphics',RR:'render',RY:'render',RG:'renderGallery',UN:'units',KS:'keys',PP:'props',VP:'props',SU:'addSet_sun',CX:'revealConstraints',MS:'materials',OS:'objectstyle',ZE:'fit',ZA:'fit',ZF:'fit',ZX:'fit',ZS:'fit',ZP:'fit',ZC:'fit',ZO:'zoomOut',ZR:'zoomIn',WF:'wire',HL:'hidden',SD:'shade',HH:'hide',EH:'hide',EOH:'hide',VH:'hideCat',HC:'hideCat',HI:'isolate',IC:'isoCat',HR:'reset',RH:'reveal',EU:'reset',VU:'reset',EOD:'graphics',EOT:'visibility',BX:'box',RC:'repeat',SO:'noSnap',SS:'snap',SE:'snapEnd',SX:'snapEnd',SM:'snapMid',SI:'snapInter',SP:'snapPerp',SC:'snapCenter',SQ:'snapQuad',SN:'snapNear',SZ:'snapClose',SW:'snapGrid',AA:'adjust',BM:'beam',BR:'brace',BS:'beamSys',FT:'footing',DT:'duct',DF:'fitduct',DA:'ductaccessory',FD:'flex',AT:'air',ME:'machine',PI:'pipe',PF:'fitting',PA:'pipeaccessory',FP:'flexPipe',PX:'plumbing',SK:'sprinkler',EW:'cable',CT:'tray',CN:'conduit',TF:'trayFitting',NF:'conduitFitting',EE:'panel',LF:'light',PS:'panels',DC:'ductCheck',PC:'pipeCheck',EC:'cableCheck',LD:'loads',PB:'fabrication','3D':'three',WT:'tile',WC:'tile',TW:'single',AL:'align',TR:'trim',MA:'match',AI:'assistant'}
export const groups={
 Arquitectura:[
 ['Construir','wall*','door','window','sofa*','column*','roof*','ceiling','floor*','glass','curtain','mullion'],
 ['Circulación','rail*','ramp','stairs*'],
 ['Modelo','text','line','group*'],
 ['Habitación y área','room','separator','tag*','area*','areaBound','areaTag*'],
 ['Hueco','byface','shaft','opening','vertical','dormer'],
 ['Referencia','level','grid'],
 ['Plano de trabajo','plane*',['show','ref','viewer']]],
 Estructura:[['Estructura','beam','structwall','column','floor*','truss','brace','beamSys'],['Conexiones','joint*'],['Cimentación','footing','basewall','slab'],['Refuerzo','rebar','mesh','cover'],['Modelo','line','group'],['Hueco','opening'],['Referencia','level','grid'],['Plano de trabajo','plane','ref']],
 Acero:[['Conexión','joint','cutsteel'],['Elementos de fabricación','steel','steelcol','plate','bolts','weld'],['Cortes paramétricos','opening','split'],['Modificar','move','copy','rotate','mirror'],['Plano de trabajo','plane','show']],
 Prefabricado:[['Segmentación','structwall','slab','split'],['Armadura','rebar','mesh'],['Montajes','group','array'],['Planos de taller','sheet','schedule'],['Exportar','dxf','obj']],
 Sistemas:[['Climatización','duct','placeholder','fitduct','ductaccessory','convertFlex','flex','air'],['Fabricación','fabrication','multiRoute'],['Mecánica','machine'],['Fontanería y tuberías','pipe','pipePlace','parallel','fitting','pipeaccessory','flexPipe','plumbing','sprinkler'],['Electricidad','cable','tray','conduit','parallelC','trayFitting','conduitFitting','panel','device*','light*'],['Redes','mepView','networks','sizing']],
 Insertar:[['Vincular','link','ifc','linkcad','topo','dwf','decal*','cloud','coord','linkpdf','linkimg','links'],['Importar','import','gbxml','importpdf','importImage','importGBI'],['Cargar desde biblioteca','load','family','lib','addGroup','fromfile*']],
 Anotar:[['Cota','dim','linear','angular','radial','diameter','arc','spot','coordinate','slope'],['Detalle','detailLine','region','sofa','revision','detailGroup','insulation'],['Texto','note','spell','find'],['Etiqueta','categoryTag','allTags','multiTag','materialTag','areaTag','tag'],['Color','legend'],['Símbolo','grid','ref']],
 Analizar:[['Modelo analítico','boundary','loads','cases','combis'],['Herramientas de modelo analítico',['adjust','reset','supports'],'consistency'],['Espacios y zonas','space','spaceSep','spaceTag','zone'],['Informes y tablas',['heat','panels','schedule'],['ductReport','pipeReport']],['Comprobar sistemas','ductCheck','pipeCheck','cableCheck','ports'],['Análisis energético','energy','energyView','simulation','results']],
 'Masa y emplazamiento':[['Masa conceptual','mass','sofa','floor'],['Modelo por cara','glass','roof','wall'],['Modelar emplazamiento','site','tree','plant','pool','ramp'],['Modificar emplazamiento','split','line','ref'],['Plano de trabajo','plane','show']],
 Colaborar:[['Administrar colaboración','collab','sync','users'],['Coordinar','importGBI','audit','compare'],['Comunicar','issues','info'],['Compartir','saveas','export','print']],
 Vista:[['Gráficos','visibility','graphics','thin','darkCanvas','shadow','materials'],['Crear','three*','section','plan*','elevation*','schedule','duplicate'],['Composición de plano','sheet','print'],['Ventanas','switch','closeViews','tile','single','ui*']],
 Gestionar:[['Configuración','materials','objectstyle','snapSet','info','params','units','settings'],['Ubicación del proyecto','place','level'],['Consultar','selectId','audit','quant'],['Fases','phase'],['Personalizar','keys','theme']],
 Complementos:[['API 2027','api'],['GABI · Cerchas','truss','trussSettings','dxf'],['Intercambio','import','obj','stl','csv'],['Familias','family','load','saveFamily']],
 Modificar:[['Propiedades','props','type'],['Portapapeles','paste',['cut','clipboard','match']],['Geometría','paint','join','split'],['Modificar','move','copy','rotate','mirror','array',['align','trim','offset'],['pin','unpin','delete']],['Vista','hide','isolate','reset'],['Medir','ruler','dim'],['Crear','similar','group']]
}
export const commands={}
for(let row of `api API_2027 Database
sizing Cálculo_MEP Calculator
mirrorLine Simetría_por_eje
familyEdit Editar_familia
byface Por_cara
areaBound Contorno_de_área
areaTag Etiquetar_área
placeholder Marcador_de_conducto
convertFlex Convertir_a_flexible
multiRoute Enrutamiento_multipunto
pipePlace Marcador_de_tubería
parallel Tuberías_paralelas
flexPipe Tubería_flexible
parallelC Tubos_paralelos
trayFitting Unión_de_bandeja
conduitFitting Unión_de_tubo
dwf Marca_DWF
linkpdf Vincular_PDF
linkimg Vincular_imagen
gbxml Importar_gbXML
importpdf Importar_PDF
fromfile Insertar_desde_archivo
arc Longitud_de_arco
coordinate Coordenadas
slope Pendiente
detailGroup Grupo_de_detalle
insulation Aislamiento
spell Ortografía
categoryTag Etiqueta_por_categoría
allTags Etiquetar_todo
multiTag Multicategoría
space Espacio
spaceSep Separador_de_espacios
spaceTag Etiqueta_de_espacio
zone Zona
heat Cargas_térmicas
panels Tablas_de_paneles
ductReport Informe_de_conductos
pipeReport Informe_de_tuberías
results Comparar_resultados
boundary Condiciones_de_contorno
loads Cargas
cases Casos_de_carga
combis Combinaciones
adjust Ajustar
supports Apoyos
consistency Coherencia
mepView Coordinación_MEP Boxes
networks Sistemas_MEP Network
selectNet Seleccionar_red Network
ports Mostrar_conexiones Cable
select Modificar
editBoundary Editar_contorno floor
editMass Editar_masa mass
divideSurface Dividir_superficie Grid3X3
convertCurve Curva_Arco_NURBS wall
vectorSection Sección_vectorial_B-Rep section
attachTop Enlazar_a_cubierta roof
detachTop Desenlazar_coronación wall
splitFace Dividir_cara paint
snapInter Forzar_intersección snap
snapPerp Forzar_perpendicular snap
snapCenter Forzar_centro snap
snapQuad Forzar_cuadrante snap
snapNear Forzar_cercano snap
snapClose Cerrar_cadena snap
wall Muro
door Puerta
window Ventana
sofa Componente
column Pilar
roof Cubierta
ceiling Techo
floor Suelo
glass Sistema_de_muro_cortina
curtain Rejilla_de_muro_cortina
mullion Montante
rail Barandilla
ramp Rampa
stairs Escalera
text Texto_de_modelo
line Línea_de_modelo
ungroup Desagrupar Ungroup
group Grupo_de_modelo
room Habitación
separator Separador_de_habitación
tag Etiquetar_habitación
area Área
shaft Agujero Layers
opening Muro
vertical Vertical ArrowUpDown
dormer Buhardilla roof
level Nivel
grid Rejilla
plane Definir
show Mostrar grid
ref Plano_de_referencia
viewer Visor_de_plano ScanEye
beam Viga
structwall Muro wall
truss Celosía
brace Tornapunta Slash
beamSys Sistema_de_vigas Columns3
footing Aislada
basewall Muro wall
slab Losa
rebar Armadura Spline
mesh Mallazo Grid3X3
cover Recubrimiento Layers
joint Conexión Cable
cutsteel Corte Scissors
steel Perfil_de_acero beam
steelcol Pilar_de_acero column
plate Pletina floor
bolts Tornillos Bolt
weld Soldadura Zap
duct Conducto
fitduct Unión_de_conducto Unplug
ductaccessory Accesorio_de_conducto Settings
flex Conducto_flexible Spline
air Terminal_de_aire AirVent
fabrication Pieza_de_fabricación Component
machine Equipo_mecánico WashingMachine
pipe Tubería
fitting Unión_de_tubería Cable
pipeaccessory Accesorio_de_tubería Settings2
plumbing Aparato_sanitario Bath
sprinkler Rociador ShowerHead
tray Bandeja_de_cables
conduit Tubo pipe
cable Cable Cable
panel Equipo_eléctrico Server
device Dispositivo Plug
light Luminaria
link Vincular_GABI Link
ifc Vincular_IFC Blocks
linkcad Vincular_CAD FileSymlink
topo Vincular_topografía Map
decal Calcomanía Images
cloud Nube_de_puntos Cloud
coord Modelo_de_coordinación Boxes
links Gestionar_vínculos Link2
import Importar_CAD
importImage Importar_imagen ImagePlus
importGBI Importar_GABI import
load Cargar_familia FolderInput
family Editor_de_familias Box
lib Biblioteca BookOpen
addGroup Cargar_grupo group
dim Alineada
linear Lineal MoveHorizontal
angular Angular DraftingCompass
radial Radial Radius
diameter Diámetro Diameter
spot Cota_de_elevación level
detailLine Línea_de_detalle
region Región SquareDashed
revision Nube_de_revisión Cloud
symbol Símbolo Shapes
note Texto text
find Buscar/Reemplazar Search
materialTag Etiqueta_de_material Tag
legend Leyenda
analytical Modelo_analítico Network
nodes Nodos Workflow
schedule Tablas_de_planificación
quant Cómputo_de_materiales Calculator
csv Exportar_CSV FileSpreadsheet
ductCheck Comprobar_conductos duct
pipeCheck Comprobar_tuberías pipe
cableCheck Comprobar_cables Cable
audit Comprobar_avisos TriangleAlert
energy Configuración_energética ChartPie
energyView Mostrar_modelo_energético PanelsTopLeft
simulation Simulación Sun
mass Masa_in_situ
site Sólido_topográfico
tree Árbol TreeDeciduous
plant Jardinera Sprout
pool Piscina Waves
collab Colaborar Users
sync Sincronizar RefreshCcw
users Subproyectos UsersRound
compare Revisar_coordinación ListChecks
issues Incidencias MessageSquare
info Información_de_proyecto FilePenLine
saveas Guardar_como Save
export Exportar
print Imprimir Printer
visibility Visibilidad/Gráficos PanelsTopLeft
viewRange Rango_de_vista Layers
graphics Visualización_de_gráficos SlidersHorizontal
thin Líneas_finas
darkCanvas Tema_del_lienzo Eclipse
shadow Sombras Sun
materials Materiales
three Vista_3D
section Sección
plan Vistas_de_plano
elevation Alzado
duplicate Duplicar_vista Copy
sheet Plano
switch Cambiar_ventanas PanelsTopLeft
closeViews Cerrar_inactivas XSquare
tile Mosaico Columns2
single Vistas_en_fichas PanelTop
ui Interfaz_de_usuario PanelsTopLeft
objectstyle Estilos_de_objeto Shapes
snapSet Forzados_de_cursor Magnet
info Información_de_proyecto NotebookText
params Parámetros_de_proyecto List
units Unidades_de_proyecto Ruler
settings Configuración_adicional Settings
place Ubicación MapPin
selectId Seleccionar_por_ID Scan
phase Fases CalendarDays
keys Teclas_de_acceso_rápido Keyboard
theme Colores Palette
trussSettings Configurar_cercha Settings2
ifcOut Exportar_IFC4 Blocks
dxf Exportar_DXF
obj Exportar_OBJ
stl Exportar_STL
saveFamily Guardar_familia Save
props Propiedades
type Editar_tipo
paste Pegar ClipboardPaste
cut Cortar Scissors
clipboard Copiar Copy
match Igualar_tipo Pipette
paint Pintar Paintbrush
join Unir Blend
split Dividir ScissorsLineDashed
move Mover
copy Copiar
rotate Girar RotateCw
mirror Simetría FlipHorizontal2
array Matriz Grid2X2
align Alinear AlignStartVertical
trim Recortar/Extender Crop
offset Desfase CopyPlus
pin Bloquear Pin
unpin Desbloquear PinOff
delete Suprimir
hide Ocultar EyeOff
isolate Aislar Focus
reset Restablecer RefreshCcw
ruler Medir
similar Crear_similar CopyPlus
table Mesa table
new Nuevo
open Abrir
save Guardar
undo Deshacer Undo2
redo Rehacer Redo2
fit Ajustar_a_ventana Scan
zoomIn Ampliar ZoomIn
zoomOut Reducir ZoomOut
home Inicio House
help Ayuda CircleHelp
style Estilo_visual
detail Nivel_de_detalle
reveal Mostrar_elementos_ocultos Lightbulb
box Caja_de_selección BoxSelect
shade Colores_coherentes style
wire Estructura_alámbrica Boxes
hidden Línea_oculta Box
snap Activar_forzados Magnet
noSnap Desactivar_forzados Magnet
snapEnd Punto_final Dot
snapMid Punto_medio BetweenHorizontalStart
snapGrid Punto_de_rejilla grid
same Seleccionar_todos_los_ejemplares Copy
repeat Repetir Repeat
hideCat Ocultar_categoría EyeOff
isoCat Aislar_categoría Focus
browser Navegador_de_proyectos Network
pan Encuadre Hand
orbit Órbita Orbit
search Buscar_comando Binoculars
cancel Cancelar delete
finish Finalizar check
rectangle Rectángulo Square
straight Línea Slash
assistant Asistente_de_GABI Sparkles
tagByExample Etiquetar_por_ejemplo Tag
isolateAnnotations Aislar_anotaciones Eye
ruleNumbering Numeración_por_reglas ListOrdered`.split('\n')){
 let [key,label,ic]=row.split(' ');commands[key]={name:label.replaceAll('_',' '),ic:ic||key,key,short:Object.keys(shortcuts).find(k=>shortcuts[k]===key)||''}
}
export const descriptions={
 ifc:'Vincula la geometría de un IFC como referencia de solo lectura. Consulte la clase, el nombre y el GlobalId en Propiedades.',
 linkcad:'Vincula las entidades LINE de un DXF ASCII a la planta actual. Para retirar la referencia, abra Gestionar vínculos.',
 links:'Retira una referencia del proyecto conservando el archivo original.',link:'Incorpora una copia fijada del modelo GBI a este proyecto.',
 import:'Importa entidades LINE de un archivo DXF de texto.',load:'Carga un tipo de familia GFA y activa su colocación en el proyecto.',
 family:'Define extrusiones y cotas mediante fórmulas. Cargue el resultado para colocar ejemplares o expórtelo en GFA.',
 lib:'Muestra las familias de proyecto y los componentes disponibles para su colocación.',
 familyEdit:'Abre el editor paramétrico. Seleccione una familia de extrusiones para editar sus fórmulas.',
 group:'Agrupa una selección de elementos. Alt y clic selecciona un miembro. Con UG se desagrupa el conjunto.',
 beamSys:'Marque dos esquinas y elija la dirección de las vigas. El espaciado admite distancia máxima, distancia fija y número fijo.',
 curtain:'Seleccione una cristalera y defina el número de paneles horizontales y verticales.',
 mullion:'Modifica el perfil común de los montantes de la cristalera seleccionada.',
 shaft:'Recorta losas, techos y cubiertas intersectados por un prisma rectangular.',
 room:'Defina una habitación por dos esquinas y asígnele un nombre. La superficie se calcula en planta.',
 tag:'Seleccione una habitación en planta para añadir una etiqueta con directriz y superficie.',
 allTags:'Etiqueta los ejemplares visibles sin etiqueta. Si hay una selección, limita la operación a esa selección.',
 categoryTag:'Seleccione el elemento en planta para mostrar su marca o identificador.',
 params:'Añade parámetros de texto, número o sí/no a una o varias categorías. Los valores figuran en las tablas y en IFC.',
 mepView:'Abre la vista de coordinación con el edificio semitransparente y las redes visibles.',
 networks:'Calcula grupos por sistema, nivel, altura y distancia. Pulse una red para seleccionar sus componentes.',
 sizing:'Elija un tramo e introduzca caudal y velocidad límite. La lista muestra tamaños que cumplen el criterio geométrico.',
 ports:'Muestra puntos de conexión. El rojo indica extremos abiertos.',
 fabrication:'Abre el panel de componentes de instalación. Elija servicio, sistema y pieza antes de colocarla.',
 multiRoute:'Indique sistema, sección y elevación. Dibuje una cadena de segmentos con uniones en los giros de 90 grados.',
 pipePlace:'Dibuja ejes provisionales. Seleccione uno y convierta su red en tuberías desde Propiedades.',
 placeholder:'Dibuja ejes provisionales. Seleccione uno y convierta su red en conductos desde Propiedades.',
 parallel:'Seleccione una tubería para generar copias paralelas con una separación configurable.',
 parallelC:'Seleccione un tubo eléctrico para crear recorridos paralelos.',
 duct:'Trace segmentos rectos. Para enlazar con otro elemento, comience en su extremo con la conexión automática activa.',
 pipe:'Indique el diámetro y los extremos del tramo. La conexión automática mantiene la cota del eje en el punto de partida.',
 energy:'Define horario y potencia para la estimación de iluminación.',
 results:'Muestra áreas, volúmenes y consumo diario estimado a potencia constante.',
 api:'Consulta los comandos, clases, propiedades, enumeraciones y parámetros disponibles en las referencias públicas de la API.',
 wall:'Crea un muro arquitectónico en el modelo de construcción. Indique dos puntos y escriba una longitud si desea una medida exacta.',door:'Coloca una puerta en un muro existente. Pulse la barra espaciadora para cambiar su orientación.',window:'Inserta una ventana en un muro. Puede editar la altura del antepecho en Propiedades.',select:'Selecciona elementos para consultar o modificar sus propiedades.',floor:'Cree el perímetro rectangular del suelo indicando dos esquinas opuestas.',three:'Abre la vista ortogonal tridimensional del proyecto.',fit:'Centra todos los elementos en la ventana activa.',type:'Modifica las propiedades compartidas por los ejemplares de este tipo.',truss:'Crea una celosía entre dos puntos con el número de módulos configurado.'}
export function btn(key,size=16,title='',cls=''){
 const a=commands[key]||{name:key,ic:key}
 return `<button data-c="${key}" class="${cls}" aria-label="${title||a.name}">${icon(a.ic,size)}</button>`
}
export function ribbon(s,enabled){
 let list=[['Seleccionar','select'],...groups[s.tab]]
 if(s.tab==='Modificar'&&!s.tool)list=[['Seleccionar','select'],['Propiedades',['type','props']],['Portapapeles','paste',['cut','clipboard','match']],['Geometría',['split','paint','join']],['Modificar',['align','move'],['offset','copy'],['mirror','rotate'],['mirrorLine','trim'],['split','array','unpin'],['pin','delete']],['Vista',['hide','isolate','reset']],['Medir',['ruler','dim']],['Crear','group','similar'],['Modelo','familyEdit']]
 if(s.tab==='Modificar'&&s.tool)list=[['Seleccionar','select'],['Propiedades','props','type'],['Modo','cancel','finish'],['Dibujar','straight','rectangle'],['Medir','ruler'],['Plano de trabajo','plane','show','ref']]
 function control(raw,small=false){
  const k=raw.replace('*',''),a=commands[k],split=raw.endsWith('*')
  let name=s.en?labels[k]||a.name:a.name
 const caption=(s.en&&!small&&!['convertFlex','mepView','networks'].includes(k)&&name.includes(' ')&&name.split(' ').length<=2)?name.replace(' ','<br>'):name
  return `<div class="cmd ${small?'mini':''} ${s.tool===k||(!s.tool&&k==='select')||(['thin','darkCanvas','shadow','show'].includes(k)&&s[({shadow:'shadows',show:'grid'})[k]||k])?'checked':''} ${enabled(k)?'':'disabled'}">
  <button data-c="${k}" ${enabled(k)?'':'disabled'} aria-label="${name}">${icon(Object.hasOwn(atlas,k)?k:a.ic,small?16:32)}<span>${caption}</span></button>${split?`<button class="drop" aria-label="Opciones de ${name}" data-drop="${k}" ${enabled(k)?'':'disabled'}>▾</button>`:''}</div>`
 }
 return list.map(([name,...buttons])=>`<div class="panel" data-panel="${name}"><div class="commands">${buttons.map(a=>Array.isArray(a)?`<div class="stack">${a.map(k=>control(k,true)).join('')}</div>`:control(a)).join('')}</div><div class="caption">${s.en?english[name]||name:name}${name==='Seleccionar'?'<button data-c="filters">▾</button>':name==='Habitación y área'?'<button data-c="quant">▾</button>':''}</div></div>`).join('')
}
