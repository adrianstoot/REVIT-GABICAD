import {sheets} from './sheets'
import {sheetKeys,sheetOf} from './sheet-data'
import {applyTemplate,graphics,template,viewDialog} from './view-settings'
import {steelCommand,steelCutDialog,cutTypes} from './steel'
import {geometryCommand,hostWallDialog,splitFaceDialog,openSweepEdgeDialog,openCurveWallDialog,drawPolygonPoints,drawArcPoints,drawEllipsePoints,intersectLines} from './geometry-ops'
import {getElementBRepMeta,extractPickableEdges3D} from './brep-kernel'
import {renderVectorSectionSVG,computeVectorSectionSlice,sectionSliceToDXF} from './section-vector'
import {familyDefinition} from './family-definition.js'
import {editReferences} from './reference-editor.js'
import {defaultReferencePlanes,defaultConstraints,solveFamilyConstraints,flexFamilyTest,parseRevitTypeCatalog,exportRevitTypeCatalog,NESTED_PRESETS} from './family-solver'
import {buildVectorPDF14,buildBatchSheetSetPDF14} from './docs-executive'
import {detectBVHClashes3D,checkSlopedPipeManning,checkSteelConnectionEC3,buildRebarBendingSchedule} from './engineering-real'
import {parseRevitOLEBinary,parseLiDARPointCloud} from './interop-revit'
import {createCollabSync,defaultCollabWsUrl} from './collab-render'
import {planAbutments,unlinkRoof} from './feature-model.js'
import {connectFlights} from './multistory.js'
import {complexStairStats} from './stairs-curtain'
import {perfTelemetry,generateEnterpriseTower5000} from './perf-engine'
import {precastCommand} from './precast'
import {annotateCommand} from './annotate'
import {analyzeCommand,computePathOfTravel,buildGbXML} from './analyze'
import {siteInsertCommand} from './site-insert'
import {collaborateCommand,ensureWorksharing,renderIssuesPanel} from './collaborate'
import {viewsExtraCommand} from './views-extra'
import {manageCommand,ensureDesignOptions,applyGlobalParams} from './manage'
import {dynamoCommand} from './dynamo'
import {openMaterialBrowser} from './materials-ui'
import {openAssistant} from './assistant'
import {defaultSelToggles,filterSelectableIds,selectionCentroid,rotatePoint,mirrorPoint,applyRotation,applyMirror,offsetSide,computeOffsetSegment,renderSelectionControls,renderGhostElements,renderModifyOverlay,statusSelectionTogglesHTML} from './canvas-interact'
import {polyBounds,rectToPoly,renderSketchOverlay,stairStats} from './sketch-roof-stair'
import {defaultViewRange,initSectionBox,sectionCameraAndPlanes,renderSectionBoxHandles2D,openViewRangeDialog} from './sections'
import {steelProfileCatalog,profileOf,viewCubeTargets} from './pbr-steel-cube'
import {propagateMEP} from './fem-mep'
import {defaultSnapConfig,computeOSnap,useSnap,renderOSnapOverlay,openSnapsDialog} from './osnap'
import {findConnectedWallChain,findJoinedWallEnds} from './wall-joins'
import planos from '../examples/Planos.gbi'
import armadura from '../examples/Muro armado.gbi'
import alumbrado from '../examples/Alumbrado.gbi'
import {powerLoad,circuitFor,panelName,panelCircuits,circuitTotals} from './circuits'
import {electricalUI} from './panels'
import {changeViewer} from './changes'
import {schedule,scheduleHTML,configureTable} from './schedules'
import {acceptsBars,reinforcement} from './reinforcement'
import {editBars} from './bar-editor'
import {inspectElements,categoryOf} from './element-info'
import {editAssembly,netArea,layered} from './layers'
import {phaseFilters,inPhase,phaseDialog} from './phases'
import {setUpWeb,persist} from './workspace'
import {backstage27} from './file27'
import {selfCheck,showCheck} from './check27'
import {glyph,label27,tabs27,ribbon27} from './ribbon27'
import {bindRibbon} from './ai-ui-control.js'
bindRibbon({tabs27,label27})
import {readIFC} from './ifc'
import {english,localize,labels} from './classic'
import {inspector,codes} from './reference'
import {compileFamily,validForms,tableParts,familyDefaults,pedestal,roundParts,solve,defaultLookupTables,parseLookupCSV} from './formulas'
import {kinds,materials,make,blank,demo,validate,add,get,updateHosts,along,angle,len,dist,project,height,annotation,bounds} from './model'
import {viewport} from './scene'
import {drawFrameDiagram,frameLegend} from './frame-ui.js'
import {clearFrame,syncFrameActions} from './frame-project.js'
import {mapper,plan,esc,num,areaOf,dimension,cube} from './plan'
import {icon} from './icons'
import {btn,groups,commands,shortcuts,descriptions,ribbon} from './ribbon'
import {domain,connections,systemNames,network,pipeDrop,portLevel} from './services'
import {r2018,cadConvert,asBase64} from './cad2018.js'
import {toDXF,readDXF} from './exchange'

const $=id=>document.getElementById(id),html=(id,v)=>{$(id).innerHTML=v;if(S.en&&['properties','tree','browser','modal','popup','status','options'].includes(id))localize($(id))},hide=(id,v=true)=>$(id).toggleAttribute("hidden",!!v),clamp=(n,a,b)=>Math.max(a,Math.min(n,b)),clone=structuredClone
const multi=(values,sel)=>values.map(v=>`<option ${v===sel?'selected':''}>${esc(v)}</option>`).join('')
const cam=(yaw=.615,tilt=.385)=>({yaw,tilt,zoom:1,pan:[0,0]})
const faces={south:[0,0],east:[Math.PI/2,0],north:[Math.PI,0],west:[-Math.PI/2,0],top:[0,Math.PI/2-.0001],section:[0,0]}
const styles=['Colores coherentes','Sombreado','Línea oculta','Estructura alámbrica','Realista','Trazado de rayos','Rayos X'],details=['Bajo','Medio','Alto'],scales=['1 : 5','1 : 10','1 : 20','1 : 25','1 : 50','1 : 75','1 : 100','1 : 200','1 : 500']
const dflt=()=>({zones:false,lock:false,sunPath:false,crop:false,cropNote:false,cropShow:false,style:styles[0],detail:'Alto',thin:false,shadows:true,ambientShadows:true,bgMode:'Blanco',perspective:false,vectorSection:false,showAnalytical:false,showMass:false,isolateAnnotations:false,showHiddenLines:false,showAllDims:false,showIssuePins:true,colorScheme:null,viewRange:null,underlay:null,sectionBox:null,tempViewProps:false,revealConstraints:false,hidden:[],isolate:[],cats:[],reveal:false,section:false,cutY:3.1,cut:0,scale:'1 : 100',discipline:'Arquitectura',phase:'Nueva construcción',phaseFilter:'Mostrar todo'})
const S={...dflt(),selToggles:defaultSelToggles(),snapConfig:defaultSnapConfig(),snapCycleIdx:0,hoverChain:null,offsetDist:1,modifyCopy:true,rotateCopy:false,pivot:null,en:localStorage.gabiLanguage==='en',classic:localStorage.gabiLayout27==='classic',right:localStorage.gabiDock==='right',below:localStorage.gabiBelow==='1',omit:(localStorage.gabiQuick||'').split(',').filter(Boolean),autoJoin:true,depth:false,drawMode:'straight',splitGap:.025,lineworkStyle:'Líneas finas',cam:cam(),view:'three',tab:'Arquitectura',open:['p0','p1','three'],ids:[],hover:0,level:0,tool:'',connect:true,chain:true,snap:'auto',step:.1,grid:false,theme:localStorage.gabiTheme||'Claro',darkCanvas:false,unit:'m',rect:false,flip:false,paint:'Cedro',bays:8,showProps:true,showTree:true,showIssues:false,showAI:false,filter:[],views:{},visual(e){return graphics(D,this,e)},visible(e){if(!inPhase(D,this,e)||graphics(D,this,e)==='hide')return false;if(D.worksharing?.enabled&&e.workset){const ws=D.worksharing.worksets.find(w=>w.name===e.workset);if(ws&&!ws.visible)return false}if(D.designOptions&&e.designOption&&D.designOptions.active!=='Modelo principal'&&e.designOption!==D.designOptions.active)return false;if(e.serviceDemo&&this.discipline==='Arquitectura'&&this.view!=='mep'&&!this.reveal)return false;if(D.views[this.view]?.drafting&&!annotation(e.k))return false;if(D.views[this.view]?.legend&&e.k!=='legend'&&!annotation(e.k))return false;return this.reveal||(!this.cats.includes(e.k)&&!this.hidden.includes(e.id)&&(!this.isolate.length||this.isolate.includes(e.id)||this.isolate.includes(e.host)))},format(v){return num(v*factor(),S.unit==='m'?2:0)}}
const factor=()=>({'m':1,'cm':100,'mm':1000}[S.unit])
const parse=v=>{
 const raw=String(v).trim().replaceAll(',','.')
 if(raw.startsWith('=')){try{return solve({_x:raw.slice(1)})._x}catch{return NaN}}
 return Number(raw)
}
let snapOrigin=null,chainStart=null
let D=demo(),undo=[],redo=[],draft=null,clipboard=[],point=null,drag=null,mode='',hover=null,typed='',map,lastTool='wall',tipTimer,toastTimer,modalAction,menuFns=[],pendingFile,treeFilter='',closed=new Set(['struct','fam','leg','links','groups']),activeFile,dirty=false,prevTab='Arquitectura',lastWitness=[]
const surface=$('area'),canvas=$('canvas'),popup=$('popup'),modal=$('modal'),world=viewport(canvas)
const collabSync=createCollabSync({
 onConflict:msg=>toast(msg.error||('El elemento '+msg.id+' pertenece a '+msg.user+'. Recarga el modelo central.')),
 onRemoteDelta:msg=>{
  if(!D.worksharing?.enabled)return
  const n=collabSync.mergeCRDTDelta(D,msg.delta)
  if(n>0){refresh();toast(`Sincronización CRDT en vivo: ${n} cambio(s) de ${msg.user}.`)}
 },
 onCentralDoc:msg=>{
  if(!msg?.doc?.items)return
  const delta={upsert:msg.doc.items,removed:[]}
  const n=collabSync.mergeCRDTDelta(D,delta)
  if(n>0){refresh();toast(`Modelo central Rev. #${msg.rev||1} sincronizado (${n} elementos).`)}
 },
 onRequest:msg=>{
  if(msg.type==='BORROW_REQ'&&D.worksharing?.enabled){
   D.worksharing.requests??=[]
   D.worksharing.requests.push({id:Date.now(),from:msg.user,target:'#'+(msg.ids||[]).join(','),ids:msg.ids,status:'Pendiente'})
   toast(`Solicitud de préstamo de ${msg.user} para #${(msg.ids||[]).join(',')}`)
  }
 }
})
window.__gabiCollab=collabSync;window.__gabiPerf=perfTelemetry
const selected=()=>S.ids.map(id=>get(D,id)).filter(Boolean)
const cur=()=>get(D,S.ids[0]),isPlan=()=>/^[pcs]\d+$/.test(viewBase()),isSpecial=()=>['sheet','schedule','quant'].includes(viewBase()),viewBase=(v=S.view)=>D.views[v]?.base||v
function viewInfo(key=S.view){
 const v=viewBase(key),n=Number(v.slice(1)),l=D.levels[n]?.name
 let [ic,type,name]=({mep:['Boxes','Vista 3D','Coordinación MEP'],three:['house','Vista 3D','{3D}'],south:['elevation','Alzado','Sur'],north:['elevation','Alzado','Norte'],east:['elevation','Alzado','Este'],west:['elevation','Alzado','Oeste'],section:['section','Sección','Sección 1'],schedule:['schedule','Tabla de planificación','Elementos del proyecto'],quant:['schedule','Cómputo de materiales','Materiales'],sheet:['sheet','Plano','A101 - Planta general']})[v]||['plan',v[0]==='c'?'Plano de techo':v[0]==='s'?'Plano estructural':'Plano de planta',l]
 return {ic,type,name:D.views[key]?.name||name}
}
function toast(msg){$('toast').textContent=msg;hide('toast',false);clearTimeout(toastTimer);toastTimer=setTimeout(()=>hide('toast'),3300)}
import {syncProjectLinks,updateZoneAnchors} from './ai-project.js'
function transact(change,label=''){
 let old=clone(D)
 try{change();updateZoneAnchors(D,old);syncFrameActions(D,old);validate(D);syncProjectLinks(D)
 if(D.worksharing?.enabled){
 const {clientId,locks}=collabSync.getStatus()
 const others=locks.filter(l=>l.clientId!==clientId)
 for(const l of others)if(JSON.stringify(get(old,l.id))!==JSON.stringify(get(D,l.id)))throw Error('Elemento '+l.id+' prestado a '+l.user)
 }
 }
 catch(e){
 // A failed command restores a new document object. Dispose any editor bound to the stale one.
 D=old;if(modal.open)modal.close();toast(e.message);refresh();return false
 }
 const actionLabel=label||(S.tool?label27(S.tool,S.en):cur()?kinds[cur().k][0]:'Edición')
 if(D.worksharing?.enabled){
  if(!S._collabJoined){collabSync.connect(D.name,D.info?.autor||'Arquitecto',D.worksharing.wsUrl);S._collabJoined=true}
  collabSync.broadcastEdit(old.items,D.items,D.info?.autor||'Arquitecto',S.ids)
 }
 undo.push({doc:old,label:actionLabel});if(undo.length>90)undo.shift();redo=[];modified();return true
}
let quotaWarned=false
const web=setUpWeb({snapshot,load:doc=>{
 const openAt=doc.activeView
 resetDoc(doc,'three')
 if(openAt&&viewInfo(openAt).name)switchView(openAt)
},dialog,modal,toast,esc,download:saveBlob,replaceDoc})
const officeQA=new URLSearchParams(location.search).get('agent')==='office100'
function modified(){
 clearFrame(S);$('femLegend')?.remove()
 if(officeQA){refresh();return}
 dirty=true;S.ids=S.ids.filter(id=>get(D,id));S.hover=0
 if(!D.levels[S.level]||!viewInfo().name){S.level=0;S.view='p0';S.cam=cam();S.open=['p0','three']}
 S.open=S.open.filter(v=>viewInfo(v).name)
 const doc=snapshot()
 if(!window.gabiTest)persist(doc).catch(()=>{if(!quotaWarned){toast('No queda espacio para la copia de recuperación local. Guarda un .gbi.');quotaWarned=true}})
 try{let raw=JSON.stringify(doc);if(raw.length>1900000&&doc.renders?.length)raw=JSON.stringify({...doc,renders:[]});if(raw.length>1900000)localStorage.removeItem('gabiRecovery');else localStorage.gabiRecovery=raw}catch{localStorage.removeItem('gabiRecovery')}
 refresh()
}
function restore(from,to){if(!from.length)return;plots.reset();const entry=from.pop();const back=entry.previousState,previousState=back?{file:activeFile,view:S.view,views:S.views,level:S.level,open:S.open.slice()}:undefined;to.push({doc:D,label:entry.label||'Edición',previousState});D=entry.doc||entry;if(back){activeFile=back.file;S.views=back.views;S.open=back.open;S.level=back.level;S.view=back.view;Object.assign(S,dflt(),{cam:cam()},S.views[S.view]);S.assistantLog=D.assistantLog;S.showAI=false}cancel();modified()}
function cancel(clear=true){
 hover=null;snapOrigin=null;chainStart=null
 if(S.tab==='Modificar'&&(S.tool||S.ids.length))S.tab=prevTab
 S.refId=null;S.pivot=null;S.hoverChain=null;S.snapCycleIdx=0;S.sketch=null;$('sketchBar')?.remove();mode='';draft=null;point=null;S.tool='';S.hover=0;S.rect=false;typed='';S.flip=false
 if(clear)S.ids=[]
}
function snapshot(){
 const states={...S.views,[S.view]:S},viewSettings={}
 for(const [key,state] of Object.entries(states)){
 const {yaw,tilt,zoom,pan}=state.cam
 viewSettings[key]={cam:{yaw,tilt,zoom,pan},...Object.fromEntries(Object.keys(dflt()).filter(k=>!['hidden','isolate','reveal'].includes(k)).map(k=>[k,state[k]]))}
 }
 return {...D,viewSettings,activeView:D.startView||S.view}
}
function readSettings(saved){
 const out=Object.create(null)
 for(const [key,s] of Object.entries(saved||{})){
 if(!s||!s.cam||!viewInfo(key).name)continue
 const v=dflt()
 for(const k of Object.keys(v)){
 if(Array.isArray(v[k])){if(k==='cats'&&Array.isArray(s[k]))v[k]=s[k].filter(k=>Object.hasOwn(kinds,k))}
 else if(typeof v[k]===typeof s[k]&&(typeof v[k]!=='number'||Number.isFinite(s[k])))v[k]=s[k]
 }
 if(!scales.includes(v.scale)||!styles.includes(v.style)||!details.includes(v.detail))continue
 const {yaw,tilt,zoom,pan}=s.cam
 if(!Array.isArray(pan)||pan.length!==2||![yaw,tilt,zoom,...pan].every(Number.isFinite)||zoom<.06||zoom>70)continue
 out[key]={...v,cam:{yaw,tilt,zoom,pan:pan.slice()}}
 }
 return out
}
function agentTurn(){
 const before=D,previous=undo.slice(),oldFile=activeFile,priorViews=S.views,priorOpen=S.open.slice(),priorView=S.view,priorLevel=S.level
 let doc=D,first,changed=false,replaced=false
 const safe=()=>{if(doc!==D)throw Error('El proyecto ha cambiado durante la operación.')}
 return {
  getDoc(){safe();return D},
  lastAction(){safe();return undo.at(-1)?.label},
  transact(fn,label){
   safe()
   const ok=transact(fn,label)
   doc=D
   if(ok){changed=true;first??=undo.at(-1)}
   return ok
  },
  resetDoc(fresh,view){
   safe()
   if(replaced||changed||D.worksharing?.enabled)throw Error('Abre un proyecto independiente antes de ejecutar esta macro.')
   persist(snapshot(),'file').catch(()=>toast('No se pudo guardar la copia previa en este navegador.'))
   resetDoc(fresh,view,undefined,true);doc=D;replaced=true
  },
  finish(){
   if(doc!==D)return
   if(replaced){
    modified()
    const previousState={file:oldFile,view:priorView,views:priorViews,open:priorOpen,level:priorLevel}
    undo=[...previous,{doc:before,label:'[IA] Crear proyecto',previousState}].slice(-90)
   }else if(changed){
    const i=undo.indexOf(first)
    if(i>=0&&undo.slice(i).every(e=>e.label?.startsWith('[IA]')))undo.splice(i,undo.length-i,{...first,label:first.label+(undo.length-i>1?' · varias operaciones':'')})
   }
   if(changed||replaced)refresh()
  }
 }
}
function agentUndo(){
 if(!undo.at(-1)?.label?.startsWith('[IA]')){toast('El último cambio no corresponde al agente.');return false}
 restore(undo,redo);toast('Operación del agente deshecha.');return true
}
function resetDoc(d,v,file,agent=false){
 clearFrame(S);$('femLegend')?.remove()
 plots.reset()
 validate(d);syncFrameActions(d);syncProjectLinks(d);collabSync.disconnect();S._collabJoined=false;if(!agent){S.assistantLog=undefined;S.savedPrompts=undefined;S.showAI=false}cancel();D=d;undo=[];redo=[];dirty=false;activeFile=file;S.level=0;S.views=readSettings(d.viewSettings);delete D.viewSettings;S.open=v==='three'?['p0','p1','three'].filter(t=>viewInfo(t).name):['p0'];S.view=v;S.cam=cam();S.tab='Arquitectura';Object.assign(S,dflt(),S.views[v]);S.tile=false;refresh()
}
function switchView(v){
 plots.reset()
 cancel();if(v!==S.view){
 S.views[S.view]={cam:S.cam,...Object.fromEntries(Object.keys(dflt()).map(k=>[k,S[k]]))}
 S.view=v;const base=viewBase();Object.assign(S,dflt(),{cam:cam(...(faces[base]||[]))},S.views[v])
 if(D.views[v]?.issue&&!S.views[v]){Object.assign(S,D.views[v].issue);if(D.views[v].scale)S.scale=D.views[v].scale}
 if(base==='section'&&D.views[v]?.cutA){
  const sec=sectionCameraAndPlanes(D,S)
  S.cam=cam(sec.yaw,sec.tilt)
 }
 if(base==='mep'&&!S.views[v]){S.style='Rayos X';S.shadows=false;S.discipline='Coordinación';S.cats=['tree','plant','site','pool']}
 if(isPlan())S.level=Number(base.slice(1))
 if(!S.open.includes(v))S.open.push(v)
 }
 refresh()
}
function closeView(v){
 if(S.open.length===1)return
 S.open.splice(S.open.indexOf(v),1)
 if(S.view===v)switchView(S.open.at(-1));else shell()
}
const mapping={vertical:'shaft',areaBound:'detail',note:'text',structwall:'wall',steel:'beam',steelcol:'column',slab:'floor',plate:'floor',detailLine:'detail',area:'room',linear:'dim',separator:'detail'}
const tagTools=['categoryTag','materialTag','multiTag','tag','areaTag','spaceTag']
const drawModes=['straight','rectangle','polyIn','polyOut','circle','arcStart','arcCenter','arcTangent','arcFillet','ellipse','spline','pickLine','pickFace','pickWall','drawRect']
const planOnlyTools=['room','area','separator','note','detailLine','dim','linear','angular','radial','diameter','arc','spot','coordinate','slope','region','revision','insulation','refTag','tread','keynote','legend','symbol','span','beamAnno','stairPath','siteLabel','matchline','colorDuct','colorPipe','pathTravel','callout','linkpdf','importpdf','linkimg','importImage']
const needs='clipboard cut same box'.split(' ')
const verbNounTools='move copy rotate mirror mirrorLine offset array scaleEdit pin unpin delete hide isolate hideCat isoCat parts profile similar assembly designAdd'.split(' ')
const actions='pdfBatch perfStudio gltf splitFace tempViewProps revealConstraints sunPathToggle cropToggle lockView clearFem viewRange resetSectionBox flipSection editBoundary editMass divideSurface convertCurve vectorSection rebarSchedule checkEC3 attachTop detachTop sketchFinish sketchCancel rotate90 assistant tagByExample isolateAnnotations ruleNumbering highlightModel hostWall propagate riser wallFace sweep revealWall roofExtrude soffit fascia gutter slabEdge camera walkthrough cutsteel corner contour cope shorten notch weld holes shear bolts anchor joint jointAuto byface dormer brace basewall rebarPath rebarMorph mesh meshSheet preSplit preMount preRebar preSheet preShop preCAM preConfig preCFS member anaPanel anaLink boundary loads automation zone zoneName ductReport pipeReport colorDuct colorPipe simulation pathTravel sanitary pid spell massShow massPlace faceGlass faceRoof faceWall faceFloor parking subdivide propertyLine graded siteLabel topo dwf decal decalTypes cloud coord linkpdf importpdf linkimg importImage gbxml addGroup fromfile collab users sync reload relinquish requests workMonitor publish monitor compare coordConfig reconcile callout drafting legends scope matchline render renderGallery replicate objectstyle sharedParams globalParams parametersService transfer purge structuralSettings mepSettings panelTemplates place coordinates position designOptions designPick studyNew studyOpen macroManager macroSecurity dynamo player join unjoin switchJoin cutGeo wallJoin beamJoin linework trimSingle trimMulti splitGap activate lines startView viewTemplate viewFilter coordChange rebar rebarArea cover coverConfig rebarConfig extProps phase demolish history backup pdf upHeight depth sideIn sideOut joinMode autoJoin external createGroup params ifc linkcad ifcOut multiRoute links group detailGroup beamSys api sizing familyEdit curtain mullion parallel parallelC convertFlex energy energyView results space spaceSep panels networks mepView ports selectNet select props type level plane show viewer link import importGBI load family lib schedule quant csv audit ductCheck pipeCheck cableCheck issues info saveas export print visibility graphics thin darkCanvas shadow materials three section plan elevation duplicate sheet switch closeViews tile single ui snapSet units settings selectId keys theme trussSettings dxf obj stl paste match paint split align trim reset ruler new open save undo redo fit zoomIn zoomOut home help style detail reveal shade wire hidden snap noSnap snapEnd snapMid snapGrid snapInter snapPerp snapCenter snapQuad snapNear snapClose repeat browser pan orbit search finish cancel rectangle straight find filters template titleBlock annotation cloudOpen ifcOptions saveGroup saveView dwg dgn sat fbx usd nwc solar areaReport dwgOptions dgnOptions preview setup'.split(' ')
import {deliveryUI,auditResults,agentIDS,exportProject} from './delivery-ui.js'
const deliveryCommands=['auditIDS','classBIM','estimateBC3','axisIFC','issuesBCF','solidOC']
function enabled(k){
 if(deliveryCommands.includes(k))return true
 if(['titleBlock','guide','viewport','revisionSheet'].includes(k))return true
 if(['viewTemplate','viewFilter'].includes(k))return !isSpecial()
 if(k==='matchline')return true
 if(drawModes.includes(k))return !isSpecial()&&(S.tool&&['wall','line','detail','glass','rail','floor','roof','ceiling','site','room','mass','shaft','pool','beamSys','region','revision','subdivide','anaPanel','scope','callout'].includes(draft?.k||S.tool)||k==='drawRect')
 if(!S.classic){
 if(k==='grid'&&!isPlan()&&!faces[viewBase()])return false
 if(k==='rectangle'&&draft&&kinds[draft.k][2]==='rect')return true
 if(k==='type'&&!cur()&&!draft)return false
 }
 if(['saveSelection','selectionIds'].includes(k))return !!S.ids.length
 if(['loadSelection','editSelection'].includes(k))return !!selectionSets().length
 if(k==='review')return true
 if(k==='ungroup')return selected().some(e=>e.groupId)
 if(k==='straight')return ['wall','line','detail','glass','rail'].includes(S.tool)
 if(k==='ifcRef')return false
 if(cur()?.k==='ifcRef'&&['similar','unpin','saveFamily','type','rotate','mirror','mirrorLine','move','cut','delete'].includes(k))return false
 if(needs.includes(k))return !!cur()
 if(k==='paste')return !!clipboard.length
 if(k==='undo'||k==='redo')return !!(k==='undo'?undo:redo).length
 if(k==='rectangle')return ['wall','line','detail','glass','rail'].includes(S.tool)
 return !!kinds[mapping[k]||k]||actions.includes(k)||verbNounTools.includes(k)||tagTools.includes(k)||planOnlyTools.includes(k)||k==='allTags'||k==='saveFamily'||k.startsWith('addSet_')||k.startsWith('coord_')||k.startsWith('pos_')
}
const tr=v=>S.en?english[v]||v:v
let expandPanel, expandedSearch=false
const quickTools=['open','save','sync','undo','redo','print','pdf','|','activate','ruler','dim','categoryTag','text','|','three','section','thin','|','closeViews','switch']
function modernTop(v){
 const en=S.en,lang=(es,eng)=>en?eng:es
 document.documentElement.lang=en?'en':'es'
 document.body.style.setProperty('--ui','1')
 const quick=quickTools.map(k=>{
  if(k==='|')return '<i class="divider"></i>'
  if(S.omit.includes(k))return ''
  const off=!enabled(k),q=`<button aria-label="${label27(k,en)}" data-c="${k}" class="${k==='thin'&&S.thin?'on':''}" ${off?'disabled':''}>${glyph('q'+k,16)}</button>`
  return q+(['undo','redo','three','sync','switch','ruler'].includes(k)?`<button class="qarr" data-drop="${k}" aria-label="${label27(k,en)}…" ${off?'disabled':''}><i></i></button>`:'')
 }).join('')+`<button data-c="quick" class="qarr customize" aria-label="${lang('Personalizar barra de herramientas de acceso rápido','Customize Quick Access Toolbar')}"><i></i></button>`
 html('title',`<button class="brand" data-c="fileMenu" aria-label="GABI">${icon('logo',21)}</button><button data-c="home" aria-label="${label27('home',en)}">${glyph('qhome',16)}</button>
 <div class="qtop row">${S.below?'':quick}</div><div id="windowtitle">${esc(document.title)}</div>
 <div id="infocenter" class="row"><button data-c="openSearch" class="qarr" aria-label="${label27('search',en)}">${expandedSearch?'▶':'◀'}</button>${expandedSearch?`<input id="commandQuery" placeholder="${lang('Escriba una palabra o frase','Type a keyword or phrase')}">`:''}
 <button data-c="search" aria-label="${label27('search',en)}">${glyph('binoc')}</button>
 <button data-c="info">${glyph('user')} <span>${esc(D.info.autor||lang('Usuario','User'))}</span><i></i></button>
 <button data-c="assistant" aria-label="${lang('Asistente de GABI (Revit 2027)','GABI Assistant (Revit 2027)')}" title="Asistente BIM IA (AI)" style="display:inline-flex;align-items:center;gap:4px;padding:1px 9px;height:20px;border-radius:10px;background:${S.showAI?'#2f9e44':'#1c7ed6'};color:#fff;font-size:11px;font-weight:700;border:0;margin:0 3px;cursor:pointer">${icon('Sparkles',12)} <span>${S.showAI?'Agente IA · ON':'Agente IA'}</span></button>
 <button data-c="api" aria-label="Complementos">${glyph('cart')}</button><i class="divider"></i><button data-c="help" aria-label="${tr('Ayuda')}">${glyph('help')}</button><button data-c="helpMenu" class="qarr" aria-label="${tr('Ayuda')}…"><i></i></button>
 <div class="winbuttons row"><button class="sys" data-c="min">−</button><button class="sys" data-c="max">❐</button><button class="sys close" data-c="close">×</button></div></div>`)
 html('quickbar',S.below?quick:'');hide('quickbar',!S.below)
 if(expandedSearch)$('commandQuery').onkeydown=ev=>{if(ev.key==='Enter'){const val=ev.target.value;settings('search');$('findcmd').value=val;$('findcmd').dispatchEvent(new Event('input'))}}
 const tool=S.tool,chosen=cur(),context=tool||chosen
 const toolName=label27(tool,en),text=tool?(draft?lang('Colocar ','Place '):'')+toolName:chosen?tr(kinds[chosen.k][0]):''
 html('tabs',`<button class="file" data-c="fileMenu" aria-haspopup="menu">${tr('Archivo')}</button>`+Object.keys(tabs27).map(t=>`<button data-tab="${t}" class="${S.tab===t?'active':''} ${t==='Modificar'&&context?'context':''}" aria-pressed="${S.tab===t}">${tr(t)}${t==='Modificar'&&context?' | '+esc(text):''}</button>`).join('')+`<button class="minimize" data-c="collapse" aria-label="${lang('Minimizar cinta','Minimize ribbon')}" aria-expanded="${!S.collapse}"><b>${S.collapse?'▾':'▴'}</b></button><button class="qarr" data-c="collapseMenu" aria-label="${lang('Opciones de cinta','Ribbon options')}"><i></i></button>`)
 $('tabs').querySelector('.active')?.scrollIntoView({block:'nearest',inline:'nearest'})
 const bar=$('ribbon')
 bar.removeAttribute('style');bar.className=context&&S.tab==='Modificar'?'context':'';bar.dataset.tab=S.tab
 hide('ribbon',!!S.collapse);hide('options');html('options','')
 const ws=D.worksharing
 const inputs={workset:`<label class="workset">${lang('Subproyecto activo','Active Workset')}<select data-opt="activeWorkset" ${ws?.enabled?'':'disabled'}>${ws?.enabled?multi(ws.worksets.map(w=>w.name),ws.active):'<option>Sin compartir</option>'}</select></label>`},extras=[]
 if(S.tab==='Modificar'&&tool){
  const k=draft?.k,shape=k&&kinds[k][2]
  const line=shape==='line', sketch=shape==='rect'||['beamSys'].includes(tool)
  if(sketch||['ref','line','detail','glass','rail'].includes(k))extras.push(['Modo',['@cancel','@finish']])
  if(enabled('straight')||sketch){
   extras.push(['Dibujar',['#straight','#arcStart','#spline'],['#rectangle','#arcCenter','#pickLine'],['#polyIn','#arcTangent','#pickFace'],['#polyOut','#arcFillet','#pickWall'],['#circle','#ellipse','#drawRect'],...(k==='wall'?['joinMode']:[])])
  }
  if(k==='wall'){
   extras.push(['Colocación',['sideIn','sideOut']],['Restricción','hostWall','autoJoin'],['Niveles',['upHeight','depth'],'%height'])
   const target=draft.topLevel
   inputs.height=`<div class="heightChoices"><label>${glyph('level')}<select data-draft="top" aria-label="${lang('Restricción superior','Top Constraint')}">${multi(['No conectada',...D.levels.filter(l=>l.y>D.levels[draft.l].y).map(l=>l.name)],D.levels[target]?.name||'No conectada')}</select></label>
   <label>${glyph('upHeight')}<input data-field="${target!=null?'topOffset':'h'}" aria-label="${lang(target!=null?'Desfase superior':'Altura desconectada',target!=null?'Top Offset':'Unconnected Height')}" value="${S.format(target!=null?draft.topOffset||0:draft.h)}"></label></div>`
   if(en)localizeOptions()
   function localizeOptions(){ inputs.height=inputs.height.replace('>No conectada<',' value="No conectada">Unconnected<') }
  }else if(draft){
   let opts=[]
   if(domain(k))opts.push(`<label>${lang('Sistema','System')} <select data-draft="system">${multi(systemNames[domain(k)],network(draft))}</select></label>`,`<label><input type="checkbox" data-opt="connect" ${S.connect?'checked':''}>${lang('Conexión automática','Auto Connect')}</label>`)
   if(line)opts.push(`<label><input type="checkbox" data-opt="chain" ${S.chain?'checked':''}>${lang('Cadena','Chain')}</label>`)
   if(!annotation(k))opts.push(`<label>${tr('Altura')} <input data-draft="h" value="${num(draft.h,3)}"></label>`)
   if(shape!=='rect'&&!annotation(k))opts.push(`<label>${tr('Anchura')} <input data-draft="w" value="${num(draft.w,3)}"></label>`)
   if(k==='truss')opts.push(`<label>${lang('Paneles','Panels')} <input data-draft="bays" value="${draft.bays}"></label>`)
   if(opts.length){
    inputs.config='<div class="toolInputs">'+opts.join('')+'</div>'
    extras.push(['Opciones','%config',...(['duct','pipe','tray','conduit'].includes(k)?['riser']:[])])
   }
  }else if(tool==='paint'){
   inputs.paint=`<select data-opt="paint">${multi(Object.keys(D.colors),S.paint)}</select>`
   extras.push(['Materiales','%paint','finish'])
  }else if(tool==='offset'){
   inputs.modOpts=`<div class="toolInputs"><label>${lang('Desfase (m)','Offset (m)')} <input data-opt="offsetDist" value="${num(S.offsetDist||1,2)}"></label><label><input type="checkbox" data-opt="modifyCopy" ${S.modifyCopy?'checked':''}>${lang('Copiar','Copy')}</label></div>`
   extras.push(['Opciones','%modOpts','cancel'])
  }else if(tool==='rotate'){
   inputs.modOpts=`<div class="toolInputs"><label><input type="checkbox" data-opt="rotateCopy" ${S.rotateCopy?'checked':''}>${lang('Copiar','Copy')}</label><button type="button" class="standard" data-c="rotate90">${lang('Rotar 90°','Rotate 90°')}</button></div>`
   extras.push(['Opciones','%modOpts','cancel'])
  }else if(tool==='mirror'||tool==='mirrorLine'){
   inputs.modOpts=`<div class="toolInputs"><label><input type="checkbox" data-opt="modifyCopy" ${S.modifyCopy?'checked':''}>${lang('Copiar','Copy')}</label></div>`
   extras.push(['Opciones','%modOpts','cancel'])
  }
 }else if(S.tab==='Modificar'&&chosen){
  if(chosen.groupId)extras.push(['Grupo de modelo','ungroup'])
  if(['wall','floor','column','beam','footing'].includes(chosen.k)&&chosen.mat==='Hormigón')extras.push(['Refuerzo','rebar','rebarPath','rebarMorph','propagate','rebarArea','mesh','meshSheet'])
  if(['sofa','compound','table','door','window','column','light'].includes(chosen.k))extras.push(['Modelo','familyEdit'])
  if(chosen.k==='wall')extras.push(['Herramientas de muro','attachTop','profile','opening','wallJoin'])
  if(chosen.k==='mass')extras.push(['Masa conceptual','editMass','divideSurface','faceWall','faceGlass','faceRoof','faceFloor'])
  if(['floor','roof','ceiling','room','site','mass','pool','shaft','region'].includes(chosen.k))extras.push(['Modo','editBoundary'])
 }
 expandPanel=ribbon27(bar,S,enabled,inputs,extras)
}
function arrangeDock(){
 const left=!S.classic&&!S.right
 const browser=$('browser'),sep=$('splitY'),dock=$('dock')
 if(left&&browser.parentNode!==dock)dock.append(sep,browser)
 if(!left&&browser.parentNode===dock)$('workspace').after(sep,browser)
 const tree=S.showTree&&($('fab').hidden&&$('issuesPane').hidden&&$('aiPane').hidden||left)
 document.body.classList.toggle('stackedDock',left)
 hide('browser',!tree);hide('properties',!S.showProps);hide('issuesPane',!S.showIssues);hide('aiPane',!S.showAI)
 hide('dock',!(S.showProps||left&&tree));hide('splitX',$('dock').hidden);hide('splitY',!tree||left&&!S.showProps)
 dock.className=tree&&S.showProps?'':'one'
 const aiFab=$('aiFab')
 if(aiFab){aiFab.innerHTML=icon('Sparkles',19);aiFab.classList.toggle('on',!!S.showAI);aiFab.title=S.showAI?'Agente BIM IA activo (clic para ocultar)':'Abrir Agente BIM IA (GPU local · AI)'}
 if(S.showIssues)renderIssuesPanel(D,S,{transact,dialog,input,choose,switchView,refresh,toast})
}


function top(){
 const v=viewInfo()
 document.title=`GABI 2027 - ${D.name}${dirty?' *':''} - ${tr(v.type)}: ${tr(v.name)}`
 if(!S.classic)return modernTop(v)
 hide('options',false)
 const qbtn=k=>`<button data-c="${k}" class="${k==='thin'&&S.thin?'on':''}" ${(['undo','redo'].includes(k)&&!enabled(k)||k==='sync'||k==='tag'&&!isPlan())?'disabled':''}>${icon('q'+k,17)}</button>`
 const quick=['open','save','sync','undo','redo','|','ruler','dim','tag','text','|','three','thin','closeViews','switch'].map(k=>k==='|'?'<i class="divider"></i>':k==='ruler'?btn(k):qbtn(k)+(['undo','redo','three','sync'].includes(k)?`<button class="qarr" ${k==='three'?'data-drop="three"':'data-c="quick"'}>▾</button>`:'')).join('')+'<button data-c="quick" class="qarr">⏷</button>'
 const brand=`<button class="brand" data-c="fileMenu" aria-label="${tr('Archivo')}">${icon('logo',25)}<small>▾</small></button>`
 html('title',brand+`<div class="qtop row">${S.classic?'':quick}</div><div id="windowtitle">${esc(document.title)}</div><div id="infocenter" class="row"><button data-c="search" class="qarr">◂</button><input id="commandQuery" placeholder="${S.en?'Type a keyword or phrase':'Escriba una palabra o frase'}">${btn('search',15)}<button data-c="keys">${icon('KeyRound',15)}</button><button data-c="home">${icon('Star',15)}</button><button data-c="info">${icon('user',16)} ${esc(D.info.autor||(S.en?'Sign In':'Usuario'))}　　 ▾</button>${btn('help')}<button data-c="helpMenu">▾</button><div class="winbuttons row"><button class="sys" data-c="min">−</button><button class="sys" data-c="max">❐</button><button class="sys close" data-c="close">×</button></div></div>`)
 html('quickbar',quick)
 hide('quickbar',!S.classic)
 $('commandQuery').onkeydown=ev=>{if(ev.key==='Enter'){let val=ev.target.value;settings('search');$('findcmd').value=val;$('findcmd').dispatchEvent(new Event('input'))}}
 let context=S.tool||cur(),contextText=S.tool?'Colocar '+(commands[S.tool]?.name||draft?.type||S.tool):cur()?kinds[cur().k][0]:''
 html('tabs',(S.classic?'':`<button class="file" data-c="fileMenu">${tr('Archivo')}</button>`)+Object.keys(groups).filter(t=>!S.classic||!['Acero','Prefabricado'].includes(t)).map(t=>`<button data-tab="${t}" class="${S.tab===t?'active':''} ${t==='Modificar'&&context?'context':''}">${tr(t)}${t==='Modificar'&&context?' | '+esc(contextText):''}</button>`).join('')+`<button data-c="collapse" aria-label="Minimizar cinta">${S.collapse?'▿':'▴'}⌄</button>`)
 $('tabs').querySelector('.active')?.scrollIntoView({block:'nearest',inline:'nearest'})
 hide('ribbon',!!S.collapse);$('ribbon').className=S.tab==='Modificar'&&context?'context':''
 html('ribbon',ribbon(S,enabled))
 const bar=$('ribbon')
 bar.dataset.tab=S.tab
 bar.classList.toggle('exact',S.en)
 bar.style.zoom='1'
 const ui=Math.max(.78,Math.min(1,innerWidth/1600))
 document.body.style.setProperty('--ui',String(ui))
 if(S.tab==='Arquitectura'&&S.en){
 const px=[[44],[38,30,40,65,50,37,35,34,40,34,38],[47,34,36],[35,34,38],[34,42,45,36,45,37],[32,30,30,37,36],[31,33],[33,65]]
 Array.from(bar.children).forEach((group,i)=>{
 const widths=px[i]
 group.style.width=widths.reduce((a,b)=>a+b)*1.25+'px'
 Array.from(group.firstElementChild.children).forEach((el,j)=>{el.style.width=widths[j]*1.25+'px'})
 })
 }
 let size=ui
 if(!S.collapse){
 const natural=Array.from(bar.children).reduce((a,c)=>a+c.getBoundingClientRect().width,0)
 size=Math.min(ui,(window.innerWidth-3)/natural)
 bar.style.zoom=String(size)
 for(let i=0;i<3&&bar.scrollWidth>bar.clientWidth+1;i++){size*=bar.clientWidth/bar.scrollWidth*.996;bar.style.zoom=String(size)}
 }
 bar.style.height=96*ui/size+'px'
 $('options').className=context?'context':''
 let opts=''
 if(context)opts=`<span>Modificar | ${esc(contextText)}</span>`
 if(draft){
 const k=draft.k,md=kinds[k][2]
 opts+=`<label>Nivel　<select data-opt="level">${multi(D.levels.map(l=>l.name),D.levels[S.level].name)}</select></label>`
 if(!annotation(k))opts+=`<label>Altura (m)　<input data-draft="h" value="${num(draft.h)}"></label>`
 if(md==='line')opts+=`<label><input type="checkbox" data-opt="chain" ${S.chain?'checked':''}> Cadena</label>`
 if(md!=='rect'&&!annotation(k))opts+=`<label>Anchura (m)　<input data-draft="w" value="${num(draft.w,3)}"></label>`
 if(domain(k))opts+=`<label>Sistema　<select data-draft="system">${multi(systemNames[domain(k)],network(draft))}</select></label>`
 if(domain(k))opts+=`<label><input type="checkbox" data-opt="connect" ${S.connect?'checked':''}> Conexión automática</label>`
 if(['wall','column','glass'].includes(k))opts+=`<label>Hasta　<select data-draft="top">${multi(['No conectada',...D.levels.map(l=>l.name)],D.levels[draft.topLevel]?.name||'No conectada')}</select></label>`
 if(k==='wall')opts+=`<label>Línea de ubicación　<select data-opt="justify">${multi(['Eje del muro','Cara exterior','Cara interior'],S.justify)}</select></label>`
 if(k==='truss')opts+=`<label>Paneles　<input data-draft="bays" value="${draft.bays}"></label>`
 }
 if(S.tool==='paint')opts+=`<select data-opt="paint">${multi(Object.keys(D.colors),S.paint)}</select>`
 if(S.tool)opts+=`<button data-c="finish" class="push">${icon('check')} Finalizar</button>${btn('cancel')}`
 html('options',opts)
}
function shell(){
 top()
 hide('views',S.classic)
 hide('corner',!S.classic)
 html('corner','<button data-c="switch">−</button><button data-c="layout">❐</button><button data-close="'+esc(S.view)+'">×</button>')
 html('views',S.open.map(key=>{let v=viewInfo(key);return `<div class="viewtab ${S.view===key?'active':''}" data-view="${esc(key)}">${icon(v.ic,15)}<span class="clip">${esc(v.name)}</span><button data-close="${esc(key)}" aria-label="Cerrar vista">×</button></div>`}).join('')+'<button class="push" data-c="switch">▾</button>')
 $('views').querySelector('.active')?.scrollIntoView({block:'nearest',inline:'nearest'})
 html('controls',`<button data-c="scale">${esc(S.scale)}</button>`+['detail','style','sunPathToggle','shadow','render','cropToggle','lockView','reset','reveal','tempViewProps','revealConstraints','visibility','section','thin','fit','tile','darkCanvas'].map(k=>{
  const icName=({sunPathToggle:'Sun',render:'Camera',cropToggle:'Crop',lockView:'Lock',tempViewProps:'Layers',revealConstraints:'Anchor'})[k]||'v'+k
  const lbl=({sunPathToggle:'Trayectoria solar',render:'Renderizar',cropToggle:'Recortar vista',lockView:'Bloquear vista 3D',tempViewProps:'Propiedades de vista temporales',revealConstraints:'Mostrar restricciones'})[k]||commands[k]?.name||k
  const active=(k==='sunPathToggle'&&S.sunPath)||(k==='shadow'&&S.shadows)||(k==='cropToggle'&&S.crop)||(k==='lockView'&&S.lock)||(k==='reveal'&&S.reveal)||(k==='tempViewProps'&&S.tempViewProps)||(k==='revealConstraints'&&S.revealConstraints)||(k==='thin'&&S.thin)||(k==='darkCanvas'&&S.darkCanvas)
  return `<button data-c="${k}" class="${active?'on':''}" title="${esc(lbl)}" aria-label="${esc(lbl)}">${icon(icName,16)}</button>`
 }).join('')+'<div id="hscroll"><span>◀</span><i></i><span>▶</span></div>')
 if(viewBase()==='sheet')html('controls',plots.toolbar())
 html('nav','<button data-c="navHide" style="align-self:end;width:12px;height:12px">⊗</button>'+btn('orbit',21)+'<button data-c="pan" style="height:14px">▾</button><hr>'+btn('fit',16)+'<button data-c="zoomMenu" style="height:14px">▾</button>')
 const opt=D.designOptions
 const optList=opt?['Modelo principal',...opt.sets.flatMap(s=>s.options.map(o=>`${s.name} : ${o.name}`))]:['Modelo principal']
 html('status',`<span id="message"></span><span id="coordsReadout" class="optional" style="font-family:Consolas,monospace;font-size:11px;color:var(--muted);margin-right:8px;white-space:nowrap"></span>${btn('snapSet',15)}<select data-opt="level">${multi(D.levels.map(l=>l.name),D.levels[S.level].name)}</select><select data-opt="designOption" class="optional" style="width:136px;margin-right:4px" aria-label="Opción de diseño">${multi(optList,opt?.active||'Modelo principal')}</select>${statusSelectionTogglesHTML(S)}<i class="divider"></i><button data-c="filters">${icon('ListFilter',16)} : ${S.ids.length}</button>`)
 status()
}
function status(msg){
 const tip=mode==='pan'?'Arrastre para encuadrar.':mode==='orbit'?'Arrastre para girar la vista.':S.tool==='rotate'?(point?'Indique el ángulo final o escriba los grados + Intro. Arrastre el centro ⊕ para mover pivote.':'Haga clic en el rayo inicial de rotación (o arrastre el centro ⊕).'):S.tool==='mirror'?'Haga clic en un muro, rejilla o línea existente como eje de simetría.':S.tool==='mirrorLine'?(point?'Indique el segundo punto del eje de simetría.':'Indique el primer punto del eje de simetría.'):S.tool==='offset'?'Pase el cursor junto a un muro o línea y haga clic para desfasar '+S.format(S.offsetDist||1)+' '+S.unit+'.':draft&&kinds[draft.k][2]==='host'?'Seleccione el muro anfitrión. ESPACIO cambia la orientación.':S.tool?['paint','split','trim','align','match'].includes(S.tool)?'Seleccione un elemento.':point?'Indique el punto final o escriba la longitud. Esc para finalizar.':'Indique el punto inicial. Esc para cancelar.':'Haga clic para seleccionar, TAB alterna, CTRL añade, MAYÚS elimina de la selección.'
 $('message').textContent=msg||(S.en&&!mode&&!S.tool?'Click to select, TAB for alternates, CTRL adds, SHIFT unselects.':tip)
 surface.style.cursor=mode?'grab':S.tool?'crosshair':'default'
}
function props(){
 arrangeDock()
 if(!S.showProps)return
 const e=draft||cur(),v=viewInfo(),key=e?.k,cat=e?kinds[key][0]:v.type,ic=e?key:v.ic
 const scroll=$('propGrid')?.scrollTop||0
 let rows=''
 const group=(t,fields)=>{rows+=`<details ${closed.has(t)?'':'open'} data-propgroup="${t}"><summary>${t}</summary>${fields}</details>`}
 const row=(t,val,key,choices)=>{
 const a=`data-field="${key}" aria-label="${t}"`
 const field=!key?`<span class="muted">${esc(val)}</span>`:choices==='button'?`<button data-c="${key}">${val}</button>`:choices?`<select ${a}>${multi(choices,val)}</select>`:typeof val==='boolean'?`<label><input type="checkbox" ${a} ${val?'checked':''}></label>`:`<input ${a} value="${esc(val)}">`
 const gp=e&&['h','w','off'].includes(key)?`<button type="button" class="gpBtn ${e.globalLinks?.[key]?'linked':''}" data-gp="${key}" title="${e.globalLinks?.[key]?'Parámetro global: '+esc(e.globalLinks[key]):'Asociar parámetro global (=)'}">=</button>`:''
 return `<div class="field"><span title="${esc(t)}">${esc(t)}</span>${field}${gp}</div>`
 }
 if(!e&&viewBase()==='sheet')plots.propertyGrid(group,row)
 else if(e?.k==='ifcRef'){
 group('IFC',row('Clase',e.ifcClass)+row('GlobalId',e.globalId)+row('ID IFC',e.mark)+row('Nombre',e.type)+row('Origen','Administrar vínculos','links','button')+row('Metadatos','Examinar…','extProps','button'))
 }else if(!e&&['schedule','quant'].includes(viewBase())){
 group('Datos',row('Campos','Editar…','scheduleEdit','button')+row('Filtro','Editar…','scheduleEdit','button')+row('Clasificación/Agrupación','Editar…','scheduleEdit','button'))
 group('Proceso por fases',row('Filtro de fases',S.phaseFilter,'phaseFilter',phaseFilters)+row('Fase',S.phase,'phase',D.phases))
 group('Datos de identidad',row('Nombre de vista',v.name,'viewName')+row('Archivo','Exportar CSV','csv','button'))
 }else if(!e){
 group('Gráficos',row('Escala de vista',S.scale,'scale',scales)+row('Valor de escala 1:',S.scale.split(' ').at(-1))+row('Nivel de detalle',S.detail,'detail',details)+row('Estilo visual',S.style,'style',styles)+row('Visibilidad de piezas','Mostrar original')+row('Modificaciones de visibilidad/gráficos','Editar...','visibility','button')+row('Opciones de visualización de gráficos','Editar...','graphics','button')+row('Disciplina',S.discipline,'discipline',['Arquitectura','Estructura','Mecánica','Electricidad','Fontanería','Coordinación'])+row('Mostrar líneas ocultas','Por disciplina')+row('Estilo de visualización de análisis','<Ninguno>')+row('Trayectoria solar',!!S.sunPath,'sunPath'))
 const sb=S.section?(S.sectionBox||initSectionBox(D,S.cutY)):null
 const curSecView=D.views[S.view]?.cutA?D.views[S.view]:null
 group('Extensión',row('Recortar vista',!!S.crop,'crop')+row('Región de recorte visible',!!S.cropShow,'cropShow')+row('Recorte de anotación',!!S.cropNote,'cropNote')+(isPlan()?row('Rango de vista (VR)','Editar…','viewRange','button')+row('Subyacente (Underlay)',S.underlay!=null&&D.levels[S.underlay]?D.levels[S.underlay].name:'<Ninguno>','underlay',['<Ninguno>',...D.levels.map(l=>l.name)]):'')+row('Caja de sección (6 caras)',S.section,'section')+(sb?row('X mín (m)',num(sb.minX,2),'sb_minX')+row('X máx (m)',num(sb.maxX,2),'sb_maxX')+row('Y mín (m)',num(sb.minY,2),'sb_minY')+row('Y máx / Corte (m)',num(sb.maxY,2),'sb_maxY')+row('Z mín (m)',num(sb.minZ,2),'sb_minZ')+row('Z máx (m)',num(sb.maxZ,2),'sb_maxZ')+row('Caja de sección','Restablecer 6 caras','resetSectionBox','button'):'')+(viewBase()==='section'?row('Corte vectorial B-Rep (Poché)',!!S.vectorSection,'vectorSection')+(!curSecView?row('Plano de sección (m)',S.cut,'cut'):''):'')+(curSecView?row('Profundidad recorte (m)',num(curSecView.farClip||12,1),'farClip')+row('Dirección de corte','Voltear sección','flipSection','button'):''))
 if(!isPlan())group('Cámara',row('Configuración de renderización','Editar...','graphics','button')+row('Orientación bloqueada',!!S.lock,'lock')+row('Tipo de proyección','Ortogonal')+row('Altura del ojo',num(260*Math.sin(S.cam.tilt)))+row('Altura del destino',num(S.cam.base?.center?.[1]||0)))
 group('Datos de identidad',row('Plantilla de vista',esc(template(D,S.view)?.name||'Sin plantilla'),'viewTemplate','button')+row('Filtros','Editar…','viewFilter','button')+row('Nombre de vista',v.name,'viewName')+row('Dependencia','Independiente'))
 group('Proceso por fases',row('Filtro de fases',S.phaseFilter,'phaseFilter',phaseFilters)+row('Fase',S.phase,'phase',D.phases))
 }else{
 const md=kinds[key][2],f=val=>num(val*factor(),S.unit==='m'?3:1)
 if(draft&&!S.classic&&key==='wall'){
 group('Opciones',row('Línea de ubicación',S.justify||'Eje del muro','justify',['Eje del muro','Cara exterior','Cara interior'])+row('Cadena',S.chain,'chain')+row('Unión automática',S.autoJoin,'autoJoin'))
 }
 group('Restricciones',row('Nivel de base',D.levels[e.l].name,'l',D.levels.map(l=>l.name))+(['wall','column','glass'].includes(key)?row('Restricción superior',D.levels[e.topLevel]?.name||'No conectada','top',['No conectada',...D.levels.map(l=>l.name)])+(e.topLevel!=null?row('Desfase superior',f(e.topOffset||0),'topOffset'):''):'')+row(key==='window'?'Altura de antepecho':'Desfase de base',f(e.off),'off')+(!annotation(key)?row('Altura desconectada',f(e.h),'h'):'')+(e.host?row('Distancia al inicio',f(e.t),'t')+row('Anfitrión','Muro '+e.host):''))
 group('Cotas ('+S.unit+')',(md!=='rect'&&!annotation(key)?row('Anchura',f(e.w),'w'):'')+(e.b&&md==='line'?row('Longitud',f(len(e)),'length'):'')+(e.b&&md==='rect'?row('Longitud',f(Math.abs(e.a[0]-e.b[0])),'dx')+row('Anchura',f(Math.abs(e.a[1]-e.b[1])),'dz')+row(e.occt?.recipe?.op==='pitch'?'Proyección neta':'Área',num(e.occt?.area??areaOf(e))+' m²'):'')+(key==='wall'&&e.b?e.occt?row('Superficie neta',num(netArea(D,e))+' m²'):row('Área bruta',num(len(e)*e.h)+' m²'):'')+(key==='truss'?row('Paneles',e.bays||8,'bays'):''))
 if(['pipePlace','placeholder'].includes(key)&&e.id)group('Marcador de posición',row('Red provisional','Convertir en tramos','convertRoute','button'))
 if(domain(key)){
  const prop=e.id?propagateMEP(D).get(e.id):null
  const isElec=domain(key)==='Electricidad'
  group('Sistemas MEP',row('Tipo de sistema',network(e),'system',systemNames[domain(key)])+row(isElec?'Potencia local (W)':'Caudal local (l/s)',e.load||0,'load')+(prop?row(isElec?'Potencia acumulada (red)':'Caudal propagado (red)',num(prop.flow,1)+(isElec?' W':' l/s'))+(isElec?row('Intensidad / ΔV',`${num(prop.currentA,1)} A · ${num(prop.vDropPct,2)} %`):row('Velocidad / ΔP',`${num(prop.velocity,2)} m/s · ${num(prop.dpTotal,1)} Pa`)):'' )+row('Conexiones',e.id?connections(D).edges.get(e.id)?.size:0)+row('Sistema','Seleccionar red','selectNet','button')+row('Inspector','Mostrar conexiones','ports','button'))
 }
 if(e.id&&powerLoad(e)){
 const c=circuitFor(D,e)
 group('Electricidad',row('Circuito',c?.name||'Sin asignar')+row('Cuadro',panelName(get(D,c?.panel)))+row('Sistema lógico',c?'Editar circuito…':'Crear circuito…','editCircuit','button')+row('Tabla de paneles','Abrir…','panels','button'))
 }
 if(e.id&&key==='panel'){
 const list=panelCircuits(D,e.id)
 group('Cuadro de distribución',row('Nombre del cuadro',panelName(e),'mark')+row('Circuitos',list.length)+row('Potencia conectada',num(list.reduce((t,c)=>t+circuitTotals(D,c).watts,0),1)+' W')+row('Tabla de paneles','Abrir…','panels','button'))
 }
 if(key==='roof'&&e.occt?.recipe?.op==='pitch'){
  const r=e.occt.recipe
  group('Cubierta multipendiente',row('Faldones',e.occt.facets.length)+row('Pendientes (%)',r.percent.join(' / '))+row('Altura de cumbrera',f(e.roofRise+e.h))+row('Huecos de buhardilla',r.holes.length)+row('Geometría','Editar faldones…','solidOC','button'))
 }else if(key==='roof'){
  const slopeDeg=Number(e.roofSlope)||0
  group('Cubierta inclinada (Revit)',row('Estilo de cubierta',e.roofStyle||'Plana','roofStyle',['Plana','Dos aguas','Cuatro aguas','Un agua'])+row('Pendiente (°)',num(slopeDeg,1),'roofSlope')+row('Pendiente (%)',Math.round(Math.tan(slopeDeg*Math.PI/180)*100)+' %')+row('Alero (m)',num(e.roofOverhang||0,2),'roofOverhang')+row('Eje de cumbrera',e.ridgeAxis||'X','ridgeAxis',['X','Z'])+(e.id?row('Contorno poligonal','Editar contorno…','editBoundary','button'):''))
 }
 if(key==='mass'&&e.id){
  group('Masa conceptual y Superficie dividida',row('Forma Loft',e.massForm?.profile||'Prisma rectangular','editMass','button')+row('Dividir superficie / Lamas',e.divided?.pattern||'Sin dividir','divideSurface','button')+row('Muro por cara','Crear…','faceWall','button')+row('Muro cortina por cara','Crear…','faceGlass','button')+row('Cubierta por cara','Crear…','faceRoof','button')+row('Suelo por cara','Crear…','faceFloor','button'))
 }
 if(key==='tree'){
  group('Vegetación (Estilo 3D)',row('Especie / Porte',e.treeStyle||'Frondoso','treeStyle',['Frondoso','Ciprés / Conífera','Arbusto']))
 }
 if(['floor','ceiling','room','site','mass','pool','shaft','region'].includes(key)&&e.id){
  group('Boceto poligonal',row('Vértices',e.poly?.length||4)+row('Modo Boceto (#FF00FF)','Editar contorno…','editBoundary','button')+( ['site','floor'].includes(key)?row('Puntos de elevación',e.topoPoints?.length?e.topoPoints.length+' puntos':'Plano','editSubElements','button'):'' ))
 }
 if(['fabrication','duct'].includes(key)&&e.id){
  group('Fabricación MEP (Edit Part · 2027)',row('Costura / Unión',e.fabSeam||'Pittsburgh','fabSeam',['Pittsburgh','Snaplock','Brida TDC','Soldada'])+row('Rigidizadores',e.fabStiffener||'Ninguno','fabStiffener',['Ninguno','Ángulo exterior','Varilla interior'])+row('Álabes directores (Airturns)',!!e.fabAirturn,'fabAirturn')+row('Compuerta regulación',!!e.fabDamper,'fabDamper'))
 }
 if(key==='wall'){
  const attached=e.attachRoofId&&get(D,e.attachRoofId)
  if(e.occt?.recipe?.bands?.length>1)group('Muro apilado',e.occt.recipe.bands.map(([h,w],i)=>row('Tramo '+(i+1),f(h)+' × '+f(w)+' '+S.unit)).join(''))
  group('Muro inclinado / Curvo / Enlace',row('Inclinación (°)',num(e.slant||0,1),'slant')+row('Perfil superior',e.wallProfile||'Rectangular','wallProfile',['Rectangular','Hastial / Dos aguas','Inclinado izquierda','Inclinado derecha','Arco superior'])+(e.id?row('Geometría curva',e.curve?(e.curve.type==='nurbs'?'Spline NURBS':'Arco exacto'):'Recto')+row('Curva B-Rep','Editar Arco / NURBS…','convertCurve','button')+row('Barrido 3D','Barrido por arista…','sweep','button')+row('Telar CSG','Telar por arista…','revealWall','button')+row('Enlace a cubierta',attached?'Cubierta #'+attached.id:'Enlazar…','attachTop','button'):'')+(attached?row('Restablecer coronación','Desenlazar','detachTop','button'):''))
 }
 if(key==='beam'||key==='column'){
  const prof=profileOf(e)
  group('Perfil estructural (EN 10365)',row('Sección de acero',e.steelProfile||(prof?prof.name:'<Hormigón rectangular>'),'steelProfile',['<Hormigón rectangular>',...Object.keys(steelProfileCatalog)])+(prof?row('Área A / Masa',`${prof.A} cm² · ${prof.kgM} kg/m`)+row('Inercia Iy / Iz',`${prof.Iy} / ${prof.Iz} cm⁴`)+row('Módulo Wy',`${prof.Wy} cm³`):''))
 }
 if(key==='door'){
  group('Hoja 3D',row('Ángulo de apertura 3D',String(e.openAngle||0)+'°','openAngle',['0°','30°','45°','90°']))
 }
 if(key==='stairs'){
  const st=complexStairStats(e)
  group('Escalera paramétrica (Blondel)',
   row('Trazado',e.stairShape||'Recta','stairShape',['Recta','En L','En U','Caracol'])+
   row('Sentido de giro',e.stairTurn||'Derecha','stairTurn',['Derecha','Izquierda'])+
   row('Estructura / Zancas',e.stairStringer||'Zancas laterales','stairStringer',['Zancas laterales','Zanca central','Losa armada'])+
   row('Balaustres 3D',e.stairBalusters!==false,'stairBalusters')+
   ((e.stairShape||'Recta')==='Caracol'?row('Ángulo caracol (°)',String(e.spiralAngle||360),'spiralAngle'):'')+
   row('Contrahuellas (N)',st.n)+
   row('Tabica × Huella',`${Math.round(st.R*1000)} × ${Math.round(st.H*1000)} mm`)+
   row('Ley Blondel (2R+H)',`${Math.round(st.blondel*100)} cm · ${st.ok?'OK':'Revisar'}`)
  )
 }
 if(key==='glass'){
  group('Muro cortina complejo (Fase X)',
   row('Inclinación (°)',num(e.slantedDeg||0,1),'slantedDeg')+
   row('Ángulo rejilla U (°)',num(e.gridAngleU||0,1),'gridAngleU')+
   row('Ángulo rejilla V (°)',num(e.gridAngleV||0,1),'gridAngleV')+
   row('Patrón de paneles',e.panelPattern||'Vidrio continuo','panelPattern',['Vidrio continuo','Alterno opaco (Spandrel)','Franja forjado (Spandrel)','Diagrid acristalado'])+
   row('Rejilla / Montantes',`${e.panels||Math.max(1,Math.round(len(e)/1.26))} × ${e.rows||1} · Editar…`,'curtain','button')+
   row('Trazado curvo',e.curve?`${e.curve.type} · Editar…`:'Recto · Convertir a curva…','convertCurve','button')
  )
 }
 if(layered(key))group('Construcción',row('Estructura','Editar montaje…','editAssembly','button')+row('Grosor total',num((key==='wall'?e.w:e.h)*1000,1)+' mm')+(e.b?row('Superficie neta',num(netArea(D,e))+' m²')+row('Volumen neto',num(e.occt?.volume??netArea(D,e)*(key==='wall'?e.w:e.h),3)+' m³'):''))
 if(e.id&&acceptsBars(e)){
 const stats=e.bars?reinforcement(D,e):null
 group('Refuerzo',row('Recubrimiento',(e.cover??D.barDefaults?.cover??30)+' mm…','cover','button')+row('Armadura',stats?'Editar conjunto…':'Colocar…','rebar','button')+(stats?row('N.º de barras',stats.count)+row('Longitud total',num(stats.total)+' m')+row('Masa total',num(stats.mass)+' kg')+row('Planilla EC2','Ver despiece ferralla…','rebarSchedule','button'):''))
 }
 if(['pipe','flexPipe'].includes(key)&&!e.b)group('Saneamiento',row('Pendiente (%)',num(e.slopePct||0,2),'slopePct'))
 if((key==='pipe'||key==='flexPipe')&&e.b){
  const mCheck=checkSlopedPipeManning(e)
  group('Saneamiento con pendiente (Manning)',row('Pendiente (%)',num(e.slopePct||0,2),'slopePct')+row('Llenado y/D (%)',num(e.fillPct??75,1),'fillPct')+row('Rugosidad n',num(e.manningN??.011,4),'manningN')+(mCheck?row('Batea inicial',num(D.levels[e.l].y+mCheck.invertStart,3)+' m')+row('Batea final',num(D.levels[e.l].y+mCheck.invertEnd,3)+' m')+row('Caudal uniforme',num(mCheck.capacityLs,2)+' l/s')+row('Desnivel extremo',num(mCheck.dropM*100,1)+' cm')+row('Vel. autolimpieza',`${mCheck.velocityMs} m/s · ${mCheck.status}`):''))
 }
 if(['joint','bolts','weld','plate'].includes(key)&&e.id){
  group('Comprobación estructural EC3',row('EN 1993-1-8','Calcular unión EC3…','checkEC3','button'))
 }
 if(!annotation(key))group('Proceso por fases',row('Fase de creación',D.phases[e.created??1],'created',D.phases)+row('Fase de derribo',D.phases[e.demolished]||'Ninguna','demolished',['Ninguna',...D.phases]))
 if(!annotation(key))group('Materiales y acabados',(e.layers?row('Material','Por capa','editAssembly','button'):row('Material',e.mat,'mat',Object.keys(D.colors)))+row('Explorador','Editar...','materials','button'))
 const fields=(D.parameters||[]).filter(p=>p.categories.includes(e.k))
 if(fields.length)group('Parámetros de proyecto',fields.map(p=>row(p.name,e.values?.[p.id]??(p.kind==='Sí/No'?false:''),p.computed?null:'param_'+p.id)).join(''))
 if(e.groupId)group('Grupo de modelo',row('Nombre',e.groupName)+row('Ejemplar','Desagrupar','ungroup','button'))
 if(e.tags?.[S.view])group('Etiqueta',row('Línea directriz',!!e.tags[S.view].leader,'leader')+row('Quitar de vista','Eliminar','removeTag','button'))
 if(e.id&&!annotation(key)){
  const bm=getElementBRepMeta(D,e)
  if(bm){
   group('Geometría B-Rep y Topología (Fase IV)',
    row('Sólido hermético',bm.manifold?'Manifold cerrado':'Abierto ('+bm.openBoundaryEdges+')')+
    row('Topología (V/E/F · χ)',`${bm.vertexCount}/${bm.edgeCount}/${bm.triangleCount} · χ=${bm.eulerCharacteristic}`)+
    row('Volumen neto B-Rep',num(bm.volumeNet,4)+' m³')+
    row('Volumen bruto B-Rep',num(bm.volumeGross,4)+' m³')+
    (bm.voidVolume>1e-5?row('Sustraído CSG / Vacíos',num(bm.voidVolume,4)+' m³'):'')+
    row('Área superficial',num(bm.surfaceArea,3)+' m²')+
    (bm.booleanHistory?.length?row('Operaciones CSG',bm.booleanHistory.length+' cortes'):'')+
    (extractPickableEdges3D(D,e).length&&key!=='wall'?row('Aristas 3D','Barrido 3D por arista…','sweep','button'):'')
   )
  }
 }
 if(e.id)group('Metadatos',row('Categoría API',categoryOf(e).key)+row('ID de categoría',categoryOf(e).id??'')+row('Parámetros y B-Rep','Examinar…','extProps','button'))
 group('Datos de identidad',(annotation(key)?row('Texto',e.label||'','label'):'')+row('Marca',e.mark||'','mark')+row('Código montaje (Uniformat)',e.assemblyCode||'','assemblyCode')+row('Comentarios',e.notes||'','notes')+row('ID de elemento',e.id||'Nuevo')+row('Bloqueado',!!e.pin,'pin'))
 }
 const selAll=draft?[draft]:selected()
 const multiSame=(getter)=>{
  if(selAll.length<=1)return getter(e)
  const first=getter(selAll[0])
  return selAll.every(x=>getter(x)===first)?first:'«varios»'
 }
 const typeSub=selAll.length>1&&new Set(selAll.map(x=>x.type)).size>1?'Múltiples tipos seleccionados':e?.type
 html('properties',`<div class="bar">Propiedades<button data-c="props">×</button></div><button id="typeSelect" data-c="typeSelect"><span class="thumb">${icon(ic,39)}</span><span class="clip">${esc(e?cat:v.type)}${e?'<br>'+esc(typeSub):''}</span><span class="push">▾</span></button><div class="row filter"><select data-opt="selectFilter">${multi([e?cat+' ('+(draft?'Nuevo':S.ids.length)+')':tr(v.type)+': '+tr(v.name),...new Set(selected().map(i=>kinds[i.k][0]))])}</select><button data-c="type">${icon('type',16)}Editar tipo</button></div><div id="propGrid">${rows}</div><div class="apply row"><button class="link" data-c="help">Ayuda de propiedades</button><button class="standard" data-c="apply" disabled>Aplicar</button></div>`)
 $('propGrid').scrollTop=scroll
}
function tree(){
 let scroll=$('tree')?.scrollTop||0
 html('browser',`<div class="bar"><span>${tr('Navegador de proyectos')} - ${esc(D.name)}</span><span><button type="button" data-c="toggleExpandSheets" title="Auto-expandir vistas de planos (Revit 2027)" style="font-size:11px;padding:0 4px;margin-right:2px;${S.autoExpandSheets?'background:#1c7ed6;color:#fff':''}">⊞</button><button data-c="browser">×</button></span></div><label class="searchbox" ${S.classic&&!S.findTree?'hidden':''}>${icon('Search',14)}<input id="query" type="search" placeholder="Buscar..." value="${esc(treeFilter)}"></label><div id="tree"></div>`)
 treeContent();$('tree').scrollTop=scroll
}
function treeContent(){
 const query=treeFilter.toLowerCase(),match=t=>!query||t.toLowerCase().includes(query)
 function branch(key,label,items,ic=''){
 let shut=closed.has(key)&&!query
 if(query&&!items&&!match(label))return ''
 return `<div class="treeLine" data-branch="${key}" style="padding-left:5px"><button class="node">${shut?'+':'−'}</button>${ic?icon(ic,15):''}<span>${label}</span></div>${shut?'':`<div class="branch">${items}</div>`}`
 }
 function leaf(key){
 let {name}=viewInfo(key)
 return name&&match(name)?`<div draggable="${viewBase()==='sheet'&&viewBase(key)!=='sheet'}" data-leaf="${esc(key)}" class="treeLine ${key===S.view?'selected':''}" style="padding-left:6px"><i class="badge ${(viewBase(key)==='sheet'||sheetOf(D,key))?'placed':''}"></i><span>${esc(name)}</span></div>`:''
 }
 const levels=p=>D.levels.map((_,i)=>leaf(p+i)).join('')
 const legendViews=Object.keys(D.views).filter(v=>D.views[v].legend).map(leaf).join('')
 const draftingViews=Object.keys(D.views).filter(v=>D.views[v].drafting).map(leaf).join('')
 const calloutViews=Object.keys(D.views).filter(v=>D.views[v].callout).map(leaf).join('')
 const customSections=Object.keys(D.views).filter(v=>D.views[v].base==='section').map(leaf).join('')
 const otherViews=Object.keys(D.views).filter(v=>D.views[v].base&&!['quant','schedule','sheet','section'].includes(D.views[v].base)&&!D.views[v].legend&&!D.views[v].drafting&&!D.views[v].callout).map(leaf).join('')
 const fam=(D.families||[]).map((f,i)=>match(f.type)?`<div class="treeLine" data-family="${i}">${icon('group')} ${esc(f.type)}</div>`:'').join('')+Object.keys(kinds).filter(k=>k!=='ifcRef').map(k=>match(kinds[k][0])?`<div class="treeLine" data-c="${k}">${icon(k)} ${kinds[k][0]}</div>`:'').join('')
 const asms=(D.assemblies||[]).map(a=>`<div class="treeLine" data-asm="${a.id}">${icon('assembly')} ${esc(a.name)} (${a.ids.length})</div>`).join('')
 const sheetTree=sheetKeys(D).map(sk=>{
  const ports=D.views[sk]?.layout?.ports||[]
  if(S.autoExpandSheets&&ports.length)return leaf(sk)+`<div class="branch" style="padding-left:14px">${ports.map(p=>leaf(p.view)).join('')}</div>`
  return leaf(sk)
 }).join('')
 html('tree',branch('views','Vistas (todo)',branch('plans','Planos de planta',levels('p'))+branch('techos','Planos de techo',levels('c'))+branch('struct','Planos estructurales',levels('s'))+branch('3d','Vistas 3D',leaf('three')+leaf('mep'))+branch('elev','Alzados (Alzado de edificio)',['east','north','west','south'].map(leaf).join(''))+branch('sections','Secciones (Sección de edificio)',leaf('section')+customSections)+(calloutViews?branch('callouts','Llamadas',calloutViews):'')+(draftingViews?branch('drafts','Vistas de diseño',draftingViews):'')+otherViews,'plan')+branch('leg','Leyendas',legendViews,'legend')+branch('schedules','Tablas de planificación/Cantidades',leaf('schedule')+leaf('quant')+Object.keys(D.views).filter(v=>['schedule','quant'].includes(D.views[v].base)).map(leaf).join(''),'schedule')+branch('sheets','Planos (todo)',sheetTree,'sheet')+branch('fam','Familias',fam,'type')+branch('groups','Grupos',groupList().map(([name,fn,ic,id])=>`<div class="treeLine" data-group="${id}">${icon(ic)} ${esc(name)}</div>`).join('')+asms,'group')+branch('links','Vínculos de GABI',(D.links||[]).map(x=>esc(x.name)).join('<br>'),'Link2'))
}
function cameraMap(){
 const w=surface.clientWidth,h=surface.clientHeight
 return mapper(D,w,h,S.cam)
}
function special(){
 const v=viewBase()
 if(v==='sheet')return plots.page()
 return scheduleHTML(currentTable(),viewInfo().name,S)
}
const currentTable=()=>schedule(D,S,viewBase()==='quant',isSpecial()&&viewBase()!=='sheet'?S.view:'schedule')
function sheetData(){
 const t=currentTable()
 return [t.head,...t.values.map(x=>x.cells),...(t.total?[t.total]:[])]
}
function draw(rebuild=false){
 let p=isPlan(),t=isSpecial(),v=viewBase(),tile=S.tile&&!t
 if(!$('cropBorder'))surface.insertAdjacentHTML('beforeend','<div id="cropBorder"></div>')
 hide('cropBorder',!S.cropShow)
 for(const el of [canvas,$('plan')])el.style.clipPath=S.crop?'inset(5% 7%)':'none'
 $('overlay').style.clipPath=S.cropNote?'inset(5% 7%)':'none'
 const isVecSec=v==='section'&&!!S.vectorSection
 hide('special',!t);hide('canvas',p||t||isVecSec);hide('plan',(!p&&!isVecSec)||t);hide('cube',p||t||!!faces[v]);hide('nav',t);hide('vscroll',t)
 if(v!=='sheet')$('sheetPrintStyle')?.remove()
 if(t){html('special',special());html('overlay','');$('tile')?.remove();$('femLegend')?.remove();hide('mode');hide('cropBorder');surface.style.outline='none';if(v==='sheet')plots.afterDraw();return}
 hide('mode',false);$('special').replaceChildren()
 if(tile&&!p){
 if(!$('tile'))surface.insertAdjacentHTML('beforeend','<svg id="tile"></svg>')
 html('tile',plan(D,S,mapper(D,surface.clientWidth/2,surface.clientHeight,cam()),S.level))
 }else $('tile')?.remove()
 canvas.style.width=tile?'50%':'100%';canvas.style.left=tile?'50%':'0'
 if(p){
 map=cameraMap()
 html('plan',plan(D,S,map,S.level))
 }else if(isVecSec){
 if(rebuild){world.resize();world.rebuild(D,S,{noInstancing:true})}
 const vec=renderVectorSectionSVG(D,S,world.getWorld(),surface.clientWidth||1100,surface.clientHeight||680)
 html('plan',vec.svg)
 map={screen:(q,y)=>world.screen(q,y),scale:world.scale}
 }else{
 if(rebuild){world.resize();world.rebuild(D,S)}
 world.render()
 map={three:true,snapItems:world.snapItems,snapMiters:world.snapMiters,clipped:world.clipped,parameter3D:world.parameter3D,W:surface.clientWidth,H:surface.clientHeight,screen:(q,y)=>{let r=world.screen(q,y);if(tile)r[0]+=surface.clientWidth/2;return r},scale:world.scale}
 html('cube',cube(S.cam.yaw,S.cam.tilt))
 }
 const badge=S.reveal?'Mostrar elementos ocultos':S.revealConstraints?'Mostrar restricciones':S.tempViewProps?'Propiedades de vista temporales':S.isolate.length||S.hidden.length?'Ocultar/Aislar temporalmente':''
 $('mode').textContent=badge
 const badgeCol=S.reveal?'#e6007e':S.revealConstraints?'#e62020':S.tempViewProps?'#9b4dca':'#00a4d5'
 $('mode').style.background=badge?badgeCol:'transparent'
 surface.style.outline=badge?'3px solid '+badgeCol:'none';surface.style.outlineOffset='-3px'
 if(S.femHeatmap&&!isPlan()&&!isSpecial()){
  if(S.frameDiagram){
  $('femLegend')?.remove()
  surface.insertAdjacentHTML('beforeend',frameLegend(S.frameDiagram))
  $('framePlot').onchange=e=>{S.frameDiagram.kind=e.target.value;overlay()}
 }else if(!$('femLegend')||$('framePlot')){
  $('femLegend')?.remove()
  surface.insertAdjacentHTML('beforeend',`<div id="femLegend" style="position:absolute;bottom:34px;left:12px;background:rgba(24,30,38,.92);color:#fff;padding:7px 10px;border-radius:4px;font-size:11px;z-index:7;box-shadow:0 2px 10px #0005"><div style="font-weight:700;margin-bottom:4px">Estimación por barra · η orientativa</div><div style="display:flex;gap:3px;margin-bottom:4px"><span style="background:#1c7ed6;padding:1px 5px">0-25%</span><span style="background:#15aabf;padding:1px 5px">25-50%</span><span style="background:#40c057;padding:1px 5px">50-70%</span><span style="background:#fab005;color:#111;padding:1px 5px">70-92%</span><span style="background:#e03131;padding:1px 5px">&gt;95%</span></div><button type="button" data-c="clearFem" style="background:#fff;color:#111;border:0;border-radius:2px;padding:2px 8px;font-size:10.5px;cursor:pointer">Cerrar estimación</button></div>`)
 }
 }else $('femLegend')?.remove()
 overlay()
}
function overlay(){
 if(!map||isSpecial())return
 const screen=map.screen,level=D.levels[S.level].y
 let out=''
 if(S.frameDiagram&&!isPlan()&&!S.vectorSection)out+=drawFrameDiagram(S.frameDiagram,screen)
 if(S.sunPath&&!isPlan()){
 let [x,y]=screen([0,0]),w=map.scale*8
 out+=`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${w*Math.sin(S.cam.tilt)}" stroke="#ad9025" stroke-dasharray="6 3" fill="none"/><path d="M${x-w} ${y} Q${x} ${y-2*w} ${x+w} ${y}" stroke="#d7a12d" fill="none"/><circle cx="${x}" cy="${y-w}" r="8" fill="#ffca37"/>`
 }
 if(S.grid||S.tool&&isPlan()&&!D.items.length){
 for(let i=-25;i<=25;i++)for(let axis of [0,1]){
 const a=screen(axis?[i,-25]:[-25,i],level),b=screen(axis?[i,25]:[25,i],level)
 out+=`<path d="M${a} L${b}" stroke="#4582b7" opacity=".21" stroke-width=".75"/>`
 }}
 if(faces[viewBase()]&&!isPlan()&&!(viewBase()==='section'&&S.vectorSection)){
 let {a,b}=bounds(D)
 for(let l of D.levels){
 const y=screen([0,0],l.y)[1],x=surface.clientWidth-80
 out+=`<path d="M34 ${y}H${x}" stroke="#5983a3" stroke-dasharray="14 5 2 5"/><circle cx="${x}" cy="${y}" r="6" stroke="#3175a3" fill="var(--paper)"/><text x="${x-10}" y="${y-4}" text-anchor="end" fill="#387ab3">${esc(l.name)}　${num(l.y)}</text>`
 }
 // Vertical architectural Grid datum lines & bubbles on Elevation/Section views!
 const topY=screen([0,0],b[1]+1.2)[1],botY=screen([0,0],a[1]-.4)[1]
 for(const g of D.items.filter(i=>i.k==='grid')){
  const isN_S=Math.abs(Math.sin(S.cam.yaw))<.5
  const isVertGrid=Math.abs(g.a[0]-g.b[0])<.1
  if(isN_S!==isVertGrid&&viewBase()!=='section')continue
  const mid=[(g.a[0]+g.b[0])/2,(g.a[1]+g.b[1])/2],gx=screen(mid,a[1])[0]
  if(gx<30||gx>surface.clientWidth-90)continue
  out+=`<line x1="${gx}" y1="${Math.max(24,topY)}" x2="${gx}" y2="${botY}" stroke="#6e7c86" stroke-dasharray="12 4 2 4" opacity=".65"/><circle cx="${gx}" cy="${Math.max(16,topY-10)}" r="9" fill="var(--paper)" stroke="#3175a3"/><text x="${gx}" y="${Math.max(16,topY-10)+3.5}" font-size="9.5" font-weight="600" text-anchor="middle" fill="#3175a3">${esc(g.label)}</text>`
 }
 }
 if(!isPlan()&&S.section&&S.sectionBox&&!faces[viewBase()]){
  out+=renderSectionBoxHandles2D(S.sectionBox,screen)
 }
 const e=cur()
 if(e?.b&&(S.ids.length===1||S.showAllDims)&&!S.tool&&kinds[e.k][2]==='line'){
 const targets=S.showAllDims?selected().filter(x=>x.b&&kinds[x.k][2]==='line'):[e]
 for(const item of targets){
  const y=height(D,item)+item.h,a=screen(item.a,y),b=screen(item.b,y)
  out+=dimension(a,b,S.format(len(item)),item===e)
 }
 }
 const ctrl=renderSelectionControls(D,S,map,isPlan())
 out+=ctrl.svg;lastWitness=ctrl.witness
 if(S.tool){
  out+=renderModifyOverlay(D,S,map,level,S.tool,point,hover,typed,selected(),S.pivot)
 }
 if(drag?.grip&&drag.previewPt&&cur()){
  const g=cur(),p=drag.previewPt,gripY=workPlaneY()
  if(drag.grip==='a'||drag.grip==='b'){
   const o=drag.grip==='a'?g.b:g.a
   const sa=screen(p,gripY),sb=screen(o,gripY)
   out+=`<line x1="${sa[0]}" y1="${sa[1]}" x2="${sb[0]}" y2="${sb[1]}" stroke="#0055cc" stroke-width="${Math.max(2,(g.w||.15)*map.scale)}" stroke-dasharray="6 3"/>`
   out+=dimension(sa,sb,S.format(dist(p,o))+' '+S.unit,false,-20,'#0055cc')
   if(drag.joinedEnds?.length){
    for(const j of drag.joinedEnds){
     const otherEnd=j.e[j.end==='a'?'b':'a']
     const js=screen(p,gripY),je=screen(otherEnd,gripY)
     out+=`<line x1="${js[0]}" y1="${js[1]}" x2="${je[0]}" y2="${je[1]}" stroke="#1c7ed6" stroke-width="${Math.max(1.5,(j.e.w||.15)*map.scale)}" stroke-dasharray="5 3" opacity=".65"/>`
    }
   }
  }else if(drag.grip==='host'||drag.grip==='pt'){
   const sa=screen(p,gripY)
   out+=`<circle cx="${sa[0]}" cy="${sa[1]}" r="7" fill="#1677ff33" stroke="#0055cc" stroke-width="2"/>`
  }else if(drag.grip.startsWith('rect:')||drag.grip.startsWith('poly:')){
   const sa=screen(p,gripY)
   out+=`<circle cx="${sa[0]}" cy="${sa[1]}" r="6" fill="#e6007e33" stroke="#e6007e" stroke-width="2"/>`
  }
  if(drag.snapHover)out+=renderOSnapOverlay(drag.snapHover,null,null,S,map,gripY,'',null)
 }
 if(drag?.directMove&&drag.delta){
  if(drag.snapHover)out+=renderOSnapOverlay(drag.snapHover,null,null,S,map,level,'',null)
  out+=renderGhostElements(D,selected(),pt=>[pt[0]+drag.delta[0],pt[1]+drag.delta[1]],map,level,'#1677ff')
 }
 if((S.tool||(S.sketch&&!S.sketch.closed))&&hover&&!['rotate','mirror','mirrorLine','offset'].includes(S.tool)){
  out+=renderOSnapOverlay(hover,point,draft,S,map,workPlaneY(),typed,(a,b,lbl)=>dimension(a,b,lbl))
 }
 if(drag?.box)out+=`<rect x="${Math.min(drag.x,drag.u)}" y="${Math.min(drag.y,drag.v)}" width="${Math.abs(drag.u-drag.x)}" height="${Math.abs(drag.v-drag.y)}" fill="#1888df20" stroke="#2c79b6" stroke-dasharray="4 2"/>`
 if(S.ports){
 const {links,unconnected}=connections(D)
 for(let list of [links,unconnected])for(let n of list){
 const e=get(D,n.id);if(!S.visible(e)||isPlan()&&e.l!==S.level)continue
 let [x,y]=screen(n.p,n.y);out+=`<circle cx="${x}" cy="${y}" r="4.3" stroke="#fff" fill="${list===links?'#25965d':'#e84b33'}"/>`
 }}
 if(S.revealConstraints){
  for(const c of D.items){
   if(!S.visible(c)||(isPlan()&&c.l!==S.level))continue
   if(!c.pin&&c.topLevel==null&&!c.attachRoofId&&!Object.keys(c.globalLinks||{}).length)continue
   const p=screen(c.b?[(c.a[0]+c.b[0])/2,(c.a[1]+c.b[1])/2]:c.a,height(D,c)+c.h)
   const lbl=[c.pin?'🔒':'',c.topLevel!=null?'↑N':'',c.attachRoofId?'⌂':'',Object.keys(c.globalLinks||{}).length?'=':''].filter(Boolean).join('')
   out+=`<g pointer-events="none" transform="translate(${p[0]} ${p[1]})"><rect x="-15" y="-10" width="30" height="17" rx="3" fill="#e62020" stroke="#fff"/><text y="2.5" font-size="9" font-weight="700" text-anchor="middle" fill="#fff">${lbl}</text></g>`
  }
 }
 if(S.sketch){
  out+=renderSketchOverlay(S.sketch,map,hover,level)
  if(!$('sketchBar'))surface.insertAdjacentHTML('beforeend',`<div id="sketchBar" class="sketchBadge"><span>Modo Boceto (#FF00FF) · ${S.sketch.pts.length} vértices</span><button type="button" data-c="sketchFinish">✓ Finalizar</button><button type="button" class="cancelBtn" data-c="sketchCancel">× Cancelar</button></div>`)
  else $('sketchBar').querySelector('span').textContent=`Modo Boceto (#FF00FF) · ${S.sketch.pts.length} vértices`
 }else $('sketchBar')?.remove()
 html('overlay',out)
}
function refresh(){
 applyTemplate(D,S)
 if(!D.phases.includes(S.phase))S.phase=D.phases.at(-1)
 document.body.className=(S.classic?'classic ':'')+(S.theme==='Oscuro'?'dark ':S.theme==='Cabecera gris'?'charcoal ':'')+(S.darkCanvas?'night':'')
 shell();props();tree();draw(true)
}
function choose(ids,show=true){
 if(!S.tool&&S.tab!=='Modificar')prevTab=S.tab
 cancel();S.ids=ids.filter(id=>get(D,id))
 if(show&&S.ids.length)S.tab='Modificar'
 shell();props();draw()
}
function begin(k,custom){
 if(isSpecial()||faces[viewBase()]||['note','text','dim','detail','detailLine','grid','ref','room'].includes(k)&&!isPlan())switchView('p'+S.level)
 if(S.tab!=='Modificar')prevTab=S.tab
 cancel();S.tool=k;S.tab='Modificar'
 if(kinds[k]){
 const wsPatch=D.worksharing?.enabled?{workset:D.worksharing.active}:{}
 const optPatch=D.designOptions?.active&&D.designOptions.active!=='Modelo principal'?{designOption:D.designOptions.active}:{}
 draft=make(k,S.level,{...D.types[k],...wsPatch,...optPatch,...custom,created:Math.max(0,D.phases.indexOf(S.phase))})
 const first=D.items.find(e=>e.type===draft.type&&e.k===k)
 for(const p of D.parameters||[])if(p.shared&&first?.values?.[p.id]!=null)draft.values={...draft.values,[p.id]:first.values[p.id]}
 if(k==='truss')draft.bays=S.bays
 if(k==='wall')S.depth=false
 
 if(k==='grid')draft.label=String(1+D.items.filter(e=>e.k==='grid').length)
 lastTool=k
 }
 shell();props();draw()
}
function setField(key,v){
 if(plots.field(key,v))return
 if(draft&&['chain','justify','autoJoin'].includes(key)){S[key]=v;top();props();return}
 const target=draft||cur()
 if(!target){
 if(template(D,S.view)&&['style','detail','scale','discipline','thin','shadows','crop','cropShow'].includes(key)){toast('Esta propiedad depende de la plantilla de vista.');return props()}
 if(key==='viewName')return rename(S.view,v)
 if(key==='underlay'){S.underlay=v==='<Ninguno>'?null:D.levels.findIndex(l=>l.name===v);refresh();return}
 if(key==='farClip'&&D.views[S.view]?.cutA){const n=parse(v);if(n>0&&n<500)transact(()=>{D.views[S.view].farClip=n},'Profundidad de sección');return}
 if(key.startsWith('sb_')){
  const axis=key.slice(3),n=parse(v);if(!Number.isFinite(n))return props()
  S.sectionBox??=initSectionBox(D,S.cutY)
  S.sectionBox[axis]=n
  if(axis==='maxY')S.cutY=n
  refresh();return
 }
 if(key==='section'){S.section=!!v;if(S.section&&!S.sectionBox)S.sectionBox=initSectionBox(D,S.cutY);refresh();return}
 if(['cutY','cut'].includes(key)){v=parse(v);if(!isFinite(v))return props();if(key==='cutY'&&S.sectionBox)S.sectionBox.maxY=v}
 S[key]=v;refresh();return
 }
 const apply=e=>{
 if(key==='leader'){if(e.tags?.[S.view])e.tags[S.view].leader=v;return}
 if(e.pin&&key!=='pin')throw Error('El elemento está bloqueado.')
 if(D.worksharing?.enabled&&e.workset){
  const wsRec=D.worksharing.worksets?.find(w=>w.name===e.workset)
  const me=D.info.autor||'Usuario'
  if(wsRec&&(wsRec.readonly||(wsRec.owner&&wsRec.owner!==me)))throw Error(`El subproyecto «${e.workset}» no es editable (${wsRec.owner||'Solo lectura'}). Hazlo editable en Colaborar → Subproyectos.`)
  if(wsRec&&!wsRec.editable){wsRec.editable=true;wsRec.owner=me}
 }
 if(key==='created'||key==='demolished'){
 const idx=D.phases.indexOf(v)
 if(idx===-1)delete e[key]
 else e[key]=idx
 if(e.id&&key==='demolished'&&idx!==-1)for(const child of D.items.filter(i=>i.host===e.id))child.demolished=Math.min(idx,child.demolished??Infinity)
 return
 }
 if(e.layers&&key===(e.k==='wall'?'w':'h'))throw Error('El espesor total se define en Editar montaje.')
 if(key.startsWith('param_')){
 const id=key.slice(6),def=D.parameters.find(t=>t.id===id)
 if(!def||!def.categories.includes(e.k))return
 const value=def.kind==='Número'&&v!==''?parse(v):v
 if(def.kind==='Número'&&v!==''&&!Number.isFinite(value))throw Error('Introduzca un valor numérico.')
 const list=def.shared&&!draft?D.items.filter(i=>i.k===e.k&&i.type===e.type):[e]
 for(const item of list){item.values={...item.values,[id]:value}}
 return
 }
 if(key==='top'){
 const idx=D.levels.findIndex(l=>l.name===v)
  if(e===draft&&S.depth&&e.k==='wall'&&(idx===-1||D.levels[idx].y>D.levels[e.l].y))e.off=0
 if(idx===-1){delete e.topLevel;delete e.topOffset}
 else if(D.levels[idx].y>D.levels[e.l].y){e.topLevel=idx;e.topOffset=0;e.h=D.levels[idx].y-D.levels[e.l].y-e.off}
 else throw Error('Elija un nivel superior al nivel de base.')
 return
 }
 if(key==='steelProfile'){
  if(v==='<Hormigón rectangular>'){delete e.steelProfile}
  else{
   const p=steelProfileCatalog[v]
   if(p){e.steelProfile=v;e.mat='Acero';e.w=p.b;if(e.k==='beam')e.h=p.h;e.type=(e.k==='column'?'Pilar ':'Viga ')+v}
  }
  return
 }
 if(key==='openAngle'){e.openAngle=Number(String(v).replace('°',''))||0;return}
 if(key==='fillPct'||key==='manningN'){
  const n=parse(v);if(!(n>0&&n<=(key==='fillPct'?100:1)))throw Error('Valor de saneamiento fuera de rango.')
  e[key]=n;return
 }
 if(key==='roofSlope'||key==='roofOverhang'||key==='slant'||key==='slopePct'||key==='slantedDeg'||key==='gridAngleU'||key==='gridAngleV'||key==='spiralAngle'){
  const n=parse(v)
  if(!Number.isFinite(n))throw Error('Indique un valor numérico válido.')
  if(key==='roofSlope')e.roofSlope=clamp(n,0,60)
  else if(key==='roofOverhang')e.roofOverhang=clamp(n,0,5)
  else if(key==='slant')e.slant=clamp(n,-45,45)
  else if(key==='slopePct')e.slopePct=clamp(n,0,15)
  else if(key==='slantedDeg')e.slantedDeg=clamp(n,-45,45)
  else if(key==='gridAngleU')e.gridAngleU=clamp(n,-60,60)
  else if(key==='gridAngleV')e.gridAngleV=clamp(n,-60,60)
  else if(key==='spiralAngle')e.spiralAngle=clamp(n,90,720)
  return
 }
 if(key==='roofStyle'){
  e.roofStyle=v
  if(v!=='Plana'&&!(Number(e.roofSlope)>0))e.roofSlope=30
  return
 }
 if(['length','dx','dz','off','h','w','t','bays','topOffset'].includes(key)){
 let n=parse(v)/(key==='bays'?1:factor())
 if(!isFinite(n)||Math.abs(n)>10000||(!['off','topOffset'].includes(key)&&n<=0))throw Error('Medida no válida.')
 if(key==='h'){delete e.topLevel;delete e.topOffset}
 if(e.k==='compound'&&['w','h'].includes(key)){
 Object.assign(e,compileFamily({...e.params,[key==='w'?'W':'H']:String(n)},e.parts,e.lookupTables,e));return
 }
 if(['pipe','flexPipe','conduit','flex','pipePlace'].includes(e.k)&&['w','h'].includes(key)){e.off+=(e.h-n)/2;e.h=e.w=n;return}
 if(key==='length')e.b=along(e,n)
 else if(key==='dx'||key==='dz'){let j=key==='dx'?0:1;e.b[j]=e.a[j]+Math.sign(e.b[j]-e.a[j])*n}
 else if(key==='bays')e.bays=clamp(Math.round(n),1,100)
 else e[key]=n
 }else if(key==='l'){if(e.host)throw Error('Cambie el nivel del muro anfitrión.');e.l=D.levels.findIndex(l=>l.name===v);if(draft)S.level=e.l}
 else if(key==='load'){const n=parse(v);if(!Number.isFinite(n)||n<0)throw Error('Indique una demanda no negativa.');e.load=n}else e[key]=v
 }
 if(draft){try{apply(draft);if(draft.k==='wall'){if(key==='top'||key==='off')S.depth=false;if(S.depth)draft.off=-draft.h}}catch(e){toast(e.message)}top();props()}
 else transact(()=>selected().filter(e=>e.k===target.k).forEach(apply))
}
function rename(key,name){
 if(!name.trim())return
 if(viewBase(key)==='sheet')return transact(()=>{D.views[key].layout.title=name.trim()})
 transact(()=>D.views[key]={...D.views[key],name:name.trim()})
}
function changeRibbon(mode){
 S.collapse=mode==='tabs'
 S.presentation=['titles','buttons'].includes(mode)?mode:''
 top()
}
function ribbonModes(el){
 const names=S.en?['Full Ribbon','Minimize to Tabs','Minimize to Panel Titles','Minimize to Panel Buttons']:['Cinta completa','Minimizar a fichas','Minimizar a títulos de panel','Minimizar a botones de panel']
 const mode=S.collapse?'tabs':S.presentation||'full'
 menu(['full','tabs','titles','buttons'].map((m,i)=>[(mode===m?'✓   ':'      ')+names[i],()=>changeRibbon(m)]),el)
}
function selectionSets(){
 return Array.isArray(D.selectionSets)?D.selectionSets.filter(x=>x&&typeof x.name==='string'&&Array.isArray(x.ids)):[]
}
function selectionCommand(k){
 const list=selectionSets()
 if(k==='selectionIds')return dialog('ID de selección','<p>'+S.ids.map(x=>esc(String(x))).join(', ')+'</p>')
 if(k==='saveSelection')return ask('Guardar selección','Nombre','Selección '+(list.length+1),raw=>{
  const name=raw.trim()
  if(!name||list.some(t=>t.name===name))throw Error('Indique un nombre nuevo.')
  transact(()=>D.selectionSets=[...list,{name,ids:[...S.ids]}])
 })
 if(!list.length)return
 const edit=k==='editSelection'
 dialog(edit?'Editar selección':'Cargar selección',input('Conjunto','name',list[0].name,list.map(t=>t.name))+(edit?input('Acción','op','Añadir selección',['Añadir selección','Quitar selección','Eliminar conjunto']):''),v=>{
  const selected=list.find(t=>t.name===v.name)
  if(!selected)return
  if(!edit)return choose(selected.ids.filter(id=>get(D,id)))
  transact(()=>{
   D.selectionSets=list
   if(v.op==='Eliminar conjunto')D.selectionSets=list.filter(t=>t!==selected)
   else if(v.op==='Quitar selección')selected.ids=selected.ids.filter(id=>!S.ids.includes(id))
   else selected.ids=[...new Set([...selected.ids,...S.ids])]
  })
 })
}
function enhancedMenu(k,el){
 const en=S.en,lang=(es,eng)=>en?eng:es
 const execute=(c,es,eng,ic=c,fn=()=>run(c,el))=>[lang(es,eng),enabled(c)?fn:null,ic,commands[c]?.short]
 const off=(es,en,ic='Settings')=>[lang(es,en),null,ic]
 const map={
  wall:[execute('wall','Muro arquitectónico','Wall: Architectural'),execute('structwall','Muro estructural','Wall: Structural'), execute('wallFace','Muro por cara','Wall by Face','faceWall'),execute('hostWall','Muro alojado en muro (2027)','Host Wall on Wall','wall'),null,execute('sweep','Barrido de muro','Wall Sweep','wall'),execute('revealWall','Telar de muro','Wall Reveal','wall')],
 structwall:[execute('structwall','Muro estructural','Wall: Structural'),execute('wall','Muro arquitectónico','Wall: Architectural'),execute('wallFace','Muro por cara','Wall by Face','faceWall')],
 column:[execute('steelcol','Pilar estructural','Structural Column','column'),execute('column','Pilar arquitectónico','Column: Architectural')],
 sofa:[execute('sofa','Colocar un componente','Place a Component'),execute('family','Modelar in situ','Model In-Place')],
 floor:[execute('floor','Suelo arquitectónico','Floor: Architectural'),execute('slab','Suelo estructural','Floor: Structural','floor'),execute('faceFloor','Suelo por cara','Floor by Face','floor'),null,execute('slabEdge','Borde de losa','Slab Edge','slab')],
 roof:[execute('roof','Cubierta por perímetro','Roof by Footprint'),execute('roofExtrude','Cubierta por extrusión','Roof by Extrusion','roof'),execute('faceRoof','Cubierta por cara','Roof by Face','roof'),null,execute('soffit','Cielo raso','Roof Soffit','ceiling'),execute('fascia','Imposta','Fascia','roof'),execute('gutter','Canalón','Gutter','pipe')],
 rail:[execute('rail','Boceto de camino','Sketch Path'),execute('stairs','Colocar en escalera/rampa','Place on Stair/Ramp','stairs')],
 tree:['tree','plant','pool'],three:[execute('three','Vista 3D por defecto','Default 3D View','qthree'),execute('camera','Cámara (Perspectiva)','Camera (Perspective)','camera'),execute('walkthrough','Recorrido 3D','Walkthrough','walkthrough')],
 area:['area','areaBound'],ruler:['ruler','dim'],schedule:['schedule','quant','panels'],duplicate:['duplicate'],fromfile:['importGBI','load','import','fromfile'],
 paste:['paste'],hide:['hide','hideCat','isolate','isoCat',execute('isolateAnnotations','Aislar anotaciones (2027.3)','Isolate Annotations (2027.3)','categoryTag'),null,'reset','reveal'],paint:['paint',execute('splitFace','Dividir cara (SF)','Split Face (SF)','paint'),'materials'],detailGroup:['detailGroup','ungroup'],
 tag:['tag','allTags',execute('tagByExample','Etiquetar por ejemplo (2027.2)','Tag by Example (2027.2)','categoryTag'),execute('ruleNumbering','Numeración por reglas (2027)','Rule-Based Numbering (2027)','ListOrdered')],
 external:[execute('assistant','Asistente de GABI (Revit 2027)','GABI Assistant (Revit 2027)','Sparkles'),execute('ruleNumbering','Numeración basada en reglas (2027)','Rule-Based Numbering (2027)','ListOrdered'),execute('tagByExample','Etiquetar por ejemplo (2027.2)','Tag by Example (2027.2)','categoryTag'),null,'api','family','trussSettings'],
  settings:[execute('addSet_fill','Patrones de relleno (2027.1)','Fill Patterns','Grid3X3'),execute('materials','Activos de material','Material Assets'),execute('addSet_analysis','Estilos de visualización de análisis','Analysis Display Styles','ChartColumn'),null,
   execute('addSet_revisions','Versiones/Revisiones de plano','Sheet Issues/Revisions','revision'),null,
   execute('addSet_lineStyles','Estilos de línea','Line Styles','line'),execute('addSet_weights','Grosores de línea','Line Weights','thin'),execute('addSet_linePatterns','Patrones de línea','Line Patterns','lines'),execute('addSet_halftone','Tramado/Subyacente','Halftone/Underlay','Layers'),null,
   execute('addSet_sun','Configuración de sol','Sun Settings','Sun'),null,execute('addSet_calloutTag','Etiquetas de llamada','Callout Tags','callout'),execute('addSet_elevTag','Etiquetas de alzado','Elevation Tags','elevation'),execute('addSet_secTag','Etiquetas de sección','Section Tags','section'),execute('addSet_arrowheads','Puntas de flecha','Arrowheads','MoveRight'),execute('addSet_tempDims','Cotas temporales','Temporary Dimensions','dim'),null,
   [lang('Nivel de detalle','Detail Level'),()=>run('detail',el),'Layers'],null,execute('addSet_assemblyCode','Código de montaje','Assembly Code','List')],
  coordinates:[execute('coord_acquire','Adquirir coordenadas','Acquire Coordinates','coordinates'),execute('coord_publish','Publicar coordenadas','Publish Coordinates','coordinates'),execute('coord_specify','Especificar coordenadas en punto','Specify Coordinates at Point','coordinates'),execute('coord_report','Informe de coordenadas compartidas','Report Shared Coordinates','coordinates'),execute('coord_reset','Restablecer coordenadas compartidas','Reset Shared Coordinates','coordinates')],
  position:[execute('pos_relocate','Volver a ubicar proyecto','Relocate Project','position'),execute('pos_rotTrue','Rotar norte real','Rotate True North','rotate'),execute('pos_rotProj','Rotar norte de proyecto','Rotate Project North','rotate'),execute('pos_mirror','Reflejar proyecto','Mirror Project','mirror')],
 ui:[[ (S.showProps?'✓   ':'      ')+tr('Propiedades'),()=>run('props'),'props','Ctrl+1'],[(S.showTree?'✓   ':'      ')+tr('Navegador de proyectos'),()=>run('browser'),'plan'],[(S.showIssues?'✓   ':'      ')+tr('Incidencias'),()=>run('issues'),'issues'],['    '+label27('networks',en),()=>run('networks'),'Network'],null,execute('perfStudio','Rendimiento WebGL / Instancing 5000+','WebGL Performance / GPU Instancing','ChartColumn'),execute('pdfBatch','PDF multipágina (Juego de planos)','Batch Multi-Page Sheet Set PDF','print'),execute('assistant','Asistente de GABI (2027)','GABI Assistant (2027)','Sparkles'),'keys','theme'],
 }
 if(k==='switch')return run('switch',el)
 if(k==='undo'||k==='redo'){
  const history=k==='undo'?undo:redo
  return menu(history.slice(-20).reverse().map((entry,i)=>[label27(k,en)+' '+(i+1)+' · '+(entry.label||entry.name||'Edición'),()=>{for(let n=0;n<=i;n++)run(k)},'q'+k]),el)
 }
 if(map[k]){
  menu(map[k],el.closest('.unit')||el)
  popup.classList.toggle('gallery',!!el.closest('#ribbon')&&!['ui','hide','settings','coordinates','position'].includes(k))
  positionMenu(el.closest('.unit')||el)
  return true
 }
 return false
}
function customQuick(el){
 const lang=(es,en)=>S.en?en:es
 const tools=quickTools.filter(k=>k!=='|').map(k=>[(S.omit.includes(k)?'      ':'✓   ')+label27(k,S.en),()=>{
  S.omit=S.omit.includes(k)?S.omit.filter(t=>t!==k):[...S.omit,k]
  localStorage.gabiQuick=S.omit.join(',');top()
 },'q'+k])
 menu([...tools,null,[S.below?lang('Mostrar encima de la cinta de opciones','Show Above the Ribbon'):lang('Mostrar debajo de la cinta de opciones','Show Below the Ribbon'),()=>{S.below=!S.below;localStorage.gabiBelow=+S.below;top()}]],el)
}
function positionMenu(el,x,y){
 const b=el?.getBoundingClientRect()
 popup.style.left=clamp(x??b?.left??15,0,Math.max(0,innerWidth-popup.offsetWidth-5))+'px'
 popup.style.top=clamp(y??b?.bottom??50,0,Math.max(0,innerHeight-popup.offsetHeight-4))+'px'
}


function menu(list,el,x,y){
 popup.className=''
 hide('hint');menuFns=[]
 html('popup',list.map(item=>{
 if(!item)return '<hr>'
 let [label,fn,ic,short]=typeof item==='string'?[label27(item,S.en),enabled(item)?()=>run(item,el):null,S.classic?commands[item]?.ic:item,commands[item]?.short]:item
 menuFns.push(fn)
 return `<button class="entry" data-menu="${menuFns.length-1}" ${!fn?'disabled':''}>${ic?(S.classic?icon(ic,17):glyph(ic,16)):''} ${esc(label)}${short?`<small>${esc(short)}</small>`:''}</button>`
 }).join(''))
 hide('popup',false)
 positionMenu(el,x,y)
}
function dialog(title,body,ok,accept='Aceptar',width=470){
 hide('popup');hide('hint')
 html('modal',`<form><div class="bar"><span>${icon('logo',16)}　${esc(title)}</span><button type="button" class="close" data-dismiss>×</button></div><div class="content">${body}</div><div class="actions">${ok?`<button class="standard primary" type="submit">${accept}</button>`:''}<button type="button" data-dismiss class="standard">${ok?'Cancelar':'Cerrar'}</button></div></form>`)
 modal.style.width=width+'px';modalAction=ok
 if(!modal.open)modal.showModal()
 modal.querySelector('[autofocus]')?.select?.()
}
modal.onsubmit=event=>{
 event.preventDefault()
 let fn=modalAction,values=Object.fromEntries(new FormData(event.target))
 if(!fn)return
 try{if(fn(values,event.target)!==false)modal.close()}catch(e){toastModal(e.message)}
}
function toastModal(text){
 modal.querySelector('.error')?.remove()
 modal.querySelector('.content').insertAdjacentHTML('beforeend',`<p class="error" style="color:#d54b32">${esc(text)}</p>`)
}
const input=(label,key,v='',options)=>`<label><span>${label}</span>${options?`<select name="${key}">${multi(options,v)}</select>`:`<input name="${key}" value="${esc(v)}">`}</label>`
const check=(label,key,val)=>`<label><input type="checkbox" name="${key}" ${val?'checked':''}> ${esc(label)}</label>`
const action=(label,key)=>`<button class="standard" type="button" data-c="${key}">${label}</button>`
const ask=(title,label,value,fn)=>dialog(title,`<label><span>${label}</span><input autofocus required name="val" value="${esc(value)}"></label>`,v=>fn(v.val))
function replaceDoc(fn){if(dirty)dialog('GABI','Hay cambios sin guardar en '+esc(D.name)+'. ¿Desea continuar sin guardarlos?',()=>{setTimeout(fn,0)},'Continuar');else fn()}
function saveBlob(data,name,type='application/octet-stream'){
 let url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=name.replace(/[\\/:*?"<>|]/g,'-');a.click();setTimeout(()=>URL.revokeObjectURL(url),20000)
}
async function save(as=false){
 let raw=JSON.stringify(snapshot(),null,2),name=D.name+'.gbi'
 try{
 if(window.desktop){
 let out=await window.desktop.save(raw,name,as?null:activeFile)
 if(!out)return
 activeFile=out
 }else if(window.showSaveFilePicker&&window.self===window.top){
 if(as||!activeFile)activeFile=await showSaveFilePicker({suggestedName:name,types:[{description:'Proyecto GABI',accept:{'application/octet-stream':['.gbi']}}]})
 const f=await activeFile.createWritable();await f.write(raw);await f.close()
 }else saveBlob(raw,name)
 try{if(raw.length<1900000)localStorage.gabiRecent=raw;else localStorage.removeItem('gabiRecent')}catch{localStorage.removeItem('gabiRecent')}
 persist(JSON.parse(raw),'file').catch(()=>{})
 if(JSON.stringify(snapshot(),null,2)===raw)dirty=false
 top();toast('Proyecto guardado.')
 }catch(err){if(err.name!=='AbortError')toast('No se pudo guardar. '+err.message)}
}
function read(accept,fn){pendingFile=fn;$('file').value='';$('file').accept=accept;$('file').click()}
$('file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return
 try{
  const header=new Uint8Array(await file.slice(0,2).arrayBuffer())
  const enc=header[0]===255&&header[1]===254?'utf-16le':header[0]===254&&header[1]===255?'utf-16be':null
  const dwg=/\.dwg$/i.test(file.name)
  if(dwg&&file.size>64000000)throw Error('El DWG supera 64 MB.')
  await pendingFile(dwg?new Uint8Array(await file.arrayBuffer()):enc?new TextDecoder(enc).decode(await file.arrayBuffer()):await file.text(),file.name)
 }catch(e){toast('Error de lectura. '+e.message)}
}
function importItems(list,link){
 const ids=new Map()
 transact(()=>{
 let added=[],groups=new Map()
 for(let a of list){
 let old=a.id,e=add(D,{...clone(a),l:D.levels[a.l]?a.l:S.level})
 if(link)e.pin=true
 if(a.groupId){if(!groups.has(a.groupId))groups.set(a.groupId,e.id);e.groupId=groups.get(a.groupId)}
 ids.set(old,e.id);added.push(e)
 }
 for(let e of added)if(e.host)e.host=ids.get(e.host)||e.host
 if(link)(D.links??=[]).push({name:link,ids:added.map(i=>i.id),schema:list.schema,offset:list.offset,coords:list.coords,originalIFC:list.originalIFC})
 S.ids=link?[]:added.map(e=>e.id);S.cam=cam()
 })
}
async function exportCAD(k){
 const doc=D,section=['section','north','south','east','west'].includes(viewBase())
 if(section)world.rebuild(doc,S,{noInstancing:true})
 const raw=section?sectionSliceToDXF(computeVectorSectionSlice(doc,S,world.getWorld()),doc):toDXF(doc,S.level)
 const data=r2018(raw,doc.cadOptions),filename=doc.name+(section?'-'+viewBase():'')+'.'+k
 if(k==='dwg'){
  const converted=await cadConvert('dwg',data)
  const bytes=Uint8Array.from(atob(converted.data),c=>c.charCodeAt(0))
  saveBlob(bytes,filename,'image/vnd.dwg')
  return {filename,version:converted.version,stats:converted.stats,units:converted.units}
 }
 saveBlob(data,filename,'application/dxf')
 return {filename,version:'AC1032'}
}
function output(k){
 if(k==='svg'&&viewBase()==='sheet')return plots.run('saveSheet')
 if(k==='csv')saveBlob('\ufeff'+sheetData().map(row=>row.map(v=>'"'+String(v).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(';')).join('\r\n'),D.name+'.csv','text/csv')
 else if(k==='dxf'||k==='dwg')return exportCAD(k).then(r=>toast('Exportado · '+r.filename+' · R2018')).catch(e=>toast(e.message))
 else if(k==='ifcOut'){
 try{world.rebuild(D,S);saveBlob(world.export('ifcOut'),D.name+'.ifc','application/x-step')}catch(e){toast(e.message)}
 }else if(k==='gltf'){
  world.rebuild(D,S)
  world.exportGLB().then(buf=>{saveBlob(buf,D.name+'.glb','model/gltf-binary');toast('Modelo 3D glTF/GLB exportado.')}).catch(e=>toast('Error GLB: '+e.message))
 }else if(['obj','stl'].includes(k)){
 world.rebuild(D,S)
 saveBlob(world.export(k),D.name+'.'+k)
 }else if(k==='svg'){
 if(['north','south','east','west'].includes(viewBase())||viewBase()==='section'&&S.vectorSection){
  world.rebuild(D,S,{noInstancing:true})
  const vec=renderVectorSectionSVG(D,S,world.getWorld(),1400,900)
  saveBlob(`<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="900" style="font:12px Arial">${vec.svg}</svg>`,D.name+'-seccion.svg','image/svg+xml')
 }else{
  const data=plan(D,{...S,ids:[],hover:0},mapper(D,1400,950,cam()),S.level).replaceAll('var(--paper)','white')
  saveBlob(`<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="950" style="font:12px Arial">${data}</svg>`,D.name+'.svg','image/svg+xml')
 }
 }else {if(isPlan()||isSpecial())switchView('three');canvas.toBlob(b=>saveBlob(b,D.name+'.png'))}
}
function settings(k){
 if(k==='type'){
 const e=draft||cur()
 if(e?.k==='ifcRef')return run('links')
 if(e?.k==='compound')return familyEditor(e)
 if(!e)return settings('graphics')
 const same=D.items.filter(i=>i.k===e.k&&i.type===e.type)
 dialog('Propiedades de tipo',`<div class="row"><span class="thumb">${icon(e.k,43)}</span>　${esc(kinds[e.k][0])}</div>`+input('Tipo','name',e.type)+(layered(e.k)?'<div class="band">Construcción</div>'+action('Editar montaje…','editAssembly'):'')+check('Duplicar como tipo nuevo','new',false)+'<div class="band">Materiales y acabados</div>'+input('Material','mat',e.mat,Object.keys(D.colors))+'<div class="band">Cotas</div>'+input('Altura (m)','h',e.h)+(e.w?input('Anchura (m)','w',e.w):'')+`<p>${same.length} ejemplares del tipo en el proyecto.</p>`,v=>{
 const h=parse(v.h),w=parse(v.w||0);if(!(h>0)||e.w&&!(w>0)||!v.name.trim())throw Error('Revise el nombre y las dimensiones.')
 let patch={h,w,type:v.name,mat:v.mat}
 if(e.layers){
 if(e.mat!==v.mat||(e.k==='wall'?w!==e.w:h!==e.h))throw Error('Cambie materiales y espesor desde Editar montaje.')
 patch.layers=clone(e.layers)
 }
 if(draft){delete draft.topLevel;Object.assign(draft,patch);top();props();return}
 return transact(()=>{for(let i of v.new?[e]:same){if(i.h!==patch.h)delete i.topLevel;Object.assign(i,patch)}D.types[e.k]=patch})
 },'Aceptar',530)
 }else if(k==='graphics'){
 dialog('Opciones de visualización de gráficos (GD)','<div class="band">Visualización del modelo</div>'+input('Estilo','style',S.style,styles)+input('Nivel de detalle','detail',S.detail,details)+check('Líneas finas','thin',S.thin)+'<div class="band">Iluminación y Fondo (Revit 2027)</div>'+check('Proyectar sombras','shadows',S.shadows)+check('Sombras ambientales / Oclusión ambiental (2027.2)','ambient',S.ambientShadows!==false)+input('Fondo de vista acelerada (2027.1)','bgMode',S.bgMode||'Blanco',['Blanco','Cielo','Degradado'])+check('Fondo oscuro','night',S.darkCanvas),v=>{Object.assign(S,{style:v.style,detail:v.detail,thin:!!v.thin,shadows:!!v.shadows,ambientShadows:!!v.ambient,bgMode:v.bgMode,darkCanvas:!!v.night});refresh()})
 }else if(k==='visibility'){
 const allCats=Object.entries(kinds).sort((a,b)=>a[1][0].localeCompare(b[1][0]))
 const anaKeys=['member','anaPanel','anaLink','boundary','loads']
 dialog('Modificaciones de visibilidad/gráficos para '+viewInfo().name,
  `<div class="vgTabs"><button type="button" class="standard active" data-vgt="model">Categorías de modelo</button><button type="button" class="standard" data-vgt="anno">Anotación</button><button type="button" class="standard" data-vgt="ana">Modelo analítico</button><button type="button" class="standard" data-c="viewFilter">Filtros…</button><button type="button" class="standard" data-c="objectstyle">Estilos de objeto…</button></div>
  <input id="vgSearch" placeholder="Buscar categoría por nombre…" style="width:100%;margin-bottom:6px">
  <div class="list" id="vgList">`+allCats.map(([ck,a])=>{
   const grp=anaKeys.includes(ck)?'ana':annotation(ck)?'anno':'model'
   return `<div data-vgg="${grp}">${check(a[0],ck,!S.cats.includes(ck))}</div>`
  }).join('')+'</div>',
  v=>{S.cats=Object.keys(kinds).filter(ck=>!v[ck]);S.reveal=false;S.ids=[];refresh()},'Aceptar',640)
 let curTab='model'
 const filterVg=()=>{
  const q=modal.querySelector('#vgSearch').value.toLowerCase()
  modal.querySelectorAll('#vgList [data-vgg]').forEach(row=>{
   const matchTab=row.dataset.vgg===curTab||!!q
   row.hidden=!matchTab||!row.textContent.toLowerCase().includes(q)
  })
 }
 modal.querySelectorAll('[data-vgt]').forEach(b=>b.onclick=()=>{
  curTab=b.dataset.vgt
  modal.querySelectorAll('[data-vgt]').forEach(x=>x.classList.toggle('active',x===b))
  filterVg()
 })
 modal.querySelector('#vgSearch').oninput=filterVg
 filterVg()
 }else if(k==='materials'){
 openMaterialBrowser(D,S,draft||cur(),{dialog,modal,transact,toast,draft,selected})
 }else if(k==='info'){
 dialog('Información de proyecto',input('Nombre del proyecto','name',D.name)+input('Número de proyecto','numero',D.info.numero)+input('Autor','autor',D.info.autor)+input('Dirección','direccion',D.info.direccion),v=>transact(()=>{D.name=v.name||D.name;D.info=v}))
 }else if(k==='level'){
 dialog('Niveles del proyecto','<div class="band">Nombre y elevación (m)</div>'+D.levels.map((l,i)=>`<label><input name="name${i}" value="${esc(l.name)}"><input name="y${i}" value="${l.y}"></label>`).join('')+'<hr>'+input('Nuevo nivel','name')+input('Elevación (m)','y',Math.max(...D.levels.map(l=>l.y))+3.3),v=>{
 let levels=D.levels.map((l,i)=>({name:v['name'+i].trim(),y:parse(v['y'+i])}))
 if(v.name.trim())levels.push({name:v.name.trim(),y:parse(v.y)})
 if(levels.some(l=>!l.name||!isFinite(l.y))||new Set(levels.map(l=>l.name)).size!==levels.length)throw Error('Revise los nombres y las elevaciones.')
 return transact(()=>D.levels=levels)
 })
 }else if(k==='trussSettings'){
 dialog('GABI · Cercha Warren',input('Número de paneles','n',S.bays)+input('Canto (m)','h',D.types.truss?.h||1.3)+input('Sección cuadrada (m)','w',D.types.truss?.w||.12)+input('Elevación de base (m)','off',D.types.truss?.off||3),v=>{
 if(!(parse(v.h)>0&&parse(v.w)>0&&isFinite(parse(v.off))&&parse(v.n)>0))throw Error('Parámetros no válidos.')
 S.bays=clamp(Math.round(parse(v.n)),1,100);begin('truss',{bays:S.bays,h:parse(v.h),w:parse(v.w),off:parse(v.off)})
 },'Dibujar')
 }else if(k==='issues'){
 dialog('Incidencias del proyecto','<div class="list">'+D.notes.map(n=>`<p>${esc(n)}</p>`).join('')+'</div>'+input('Nueva incidencia','note'),v=>{if(v.note)transact(()=>D.notes.push(v.note))},'Añadir')
 }else if(k==='find'){
 dialog('Buscar y reemplazar',input('Buscar en textos','a')+input('Reemplazar por','b'),v=>{if(v.a)transact(()=>D.items.forEach(e=>{if(e.label)e.label=e.label.replaceAll(v.a,v.b)}))})
 }else if(k==='search'||k==='keys'){
 dialog(k==='search'?'Buscar comando':'Teclas de acceso rápido','<label><input id="findcmd" autofocus placeholder="Buscar por nombre o atajo"></label><div class="list">'+Object.entries(commands).filter(([a,b])=>k==='keys'?b.short:enabled(a)).sort((a,b)=>a[1].name.localeCompare(b[1].name)).map(([key,a])=>`<button type="button" class="entry" style="display:flex;width:100%;justify-content:start;padding:5px" data-c="${key}">${icon(a.ic)}　${a.name}<small>${a.short}</small></button>`).join('')+'</div>')
 $('findcmd').oninput=e=>modal.querySelectorAll('.entry').forEach(b=>b.hidden=!b.textContent.toLowerCase().includes(e.target.value.toLowerCase()))
 }else if(k.endsWith('Check')||k==='audit'){
 let problems=[]
 if(k==='cableCheck')for(const e of D.items.filter(powerLoad)){
 const c=circuitFor(D,e)
 if(!c||!c.panel)problems.push([e,c?'Circuito sin cuadro':'Sin circuito eléctrico'])
 }
 for(let e of D.items){
 if(k==='audit'&&e.b&&D.items.some(o=>o.id<e.id&&e.l===o.l&&o.k===e.k&&o.b&&dist(e.a,o.a)+dist(e.b,o.b)<.001))problems.push([e,'Geometría duplicada'])
  }
 for(let u of connections(D).unconnected){let e=get(D,u.id);if(k==='audit'||domain(e.k)===domain(k.replace('Check','')))problems.push([e,'Extremo sin conexión'])}
 // Exact 3D Triangle-Mesh BVH Hard Clash Detection (three-mesh-bvh!) + AABB fallback
 const clashes=[]
 if(k==='audit'){
  try{
   world.rebuild(D,S)
   clashes.push(...detectBVHClashes3D(D,world.getWorld(),40))
  }catch{}
  if(!clashes.length){
   const aabb=e=>{
    const y0=height(D,e),y1=y0+(e.h||.2)
    if(e.b&&kinds[e.k][2]==='rect')return [Math.min(e.a[0],e.b[0]),Math.max(e.a[0],e.b[0]),y0,y1,Math.min(e.a[1],e.b[1]),Math.max(e.a[1],e.b[1])]
    const r=(e.w||.2)/2
    const x0=e.b?Math.min(e.a[0],e.b[0])-r:e.a[0]-r,x1=e.b?Math.max(e.a[0],e.b[0])+r:e.a[0]+r
    const z0=e.b?Math.min(e.a[1],e.b[1])-r:e.a[1]-r,z1=e.b?Math.max(e.a[1],e.b[1])+r:e.a[1]+r
    return [x0,x1,y0,y1,z0,z1]
   }
   const ov=(a,b)=>a[0]<b[1]-.02&&a[1]>b[0]+.02&&a[2]<b[3]-.02&&a[3]>b[2]+.02&&a[4]<b[5]-.02&&a[5]>b[4]+.02
   const mepItems=D.items.filter(e=>['duct','pipe','tray','conduit','flex','flexPipe'].includes(e.k)&&e.b)
   const strItems=D.items.filter(e=>['beam','column','wall','truss','brace'].includes(e.k))
   for(const m of mepItems){
    const bm=aabb(m)
    for(const st of strItems){
     if(m.l!==st.l&&Math.abs(m.l-st.l)>1)continue
     if(ov(bm,aabb(st))){
      clashes.push({a:m,b:st,pt:[(m.a[0]+m.b[0])/2,(m.a[1]+m.b[1])/2]})
      if(clashes.length>=40)break
     }
    }
    if(clashes.length>=40)break
   }
  }
 }
 dialog(k==='audit'?'Comprobar interferencias y coordinación (Clash 3D)':'Comprobación de modelo',
  `<div class="band">Avisos de red/duplicados: ${problems.length} · Colisiones 3D (MEP ↔ Estructura/Muros): ${clashes.length}</div>
  <div class="list" style="max-height:130px">${problems.map(([e,m])=>`<p style="margin:3px 6px">${e.id}　${kinds[e.k][0]}　${m}</p>`).join('')||'<p style="padding:6px">Sin extremos sueltos ni geometría duplicada.</p>'}</div>`+
  (k==='audit'?`<div class="band">Interferencias 3D detectadas (${clashes.length})</div><div class="list" style="max-height:165px">${clashes.map((c,i)=>`<div style="display:flex;justify-content:space-between;align-items:center;padding:4px 6px;border-bottom:1px solid var(--border)"><span><b>#${i+1}</b> ${esc(kinds[c.a.k][0])} ${c.a.id} ↔ ${esc(kinds[c.b.k][0])} ${c.b.id}</span><span><button type="button" class="standard" data-clashsel="${i}">Ver 3D</button> <button type="button" class="standard" data-clashissue="${i}">+ Incidencia</button></span></div>`).join('')||'<p style="padding:6px">Sin interferencias 3D detectadas entre MEP y Estructura.</p>'}</div>`:''),
  problems.length||clashes.length?()=>{choose([...new Set([...problems.map(a=>a[0].id),...clashes.flatMap(c=>[c.a.id,c.b.id])])])}:null,'Seleccionar todos',680)
 modal.querySelectorAll('[data-clashsel]').forEach(b=>b.onclick=()=>{
  const c=clashes[+b.dataset.clashsel];modal.close();switchView('three');choose([c.a.id,c.b.id])
 })
 modal.querySelectorAll('[data-clashissue]').forEach(b=>b.onclick=()=>{
  const c=clashes[+b.dataset.clashissue]
  transact(()=>{
   D.issues??=[]
   D.issues.push({id:(D.issues.at(-1)?.id||0)+1,title:`Interferencia: ${kinds[c.a.k][0]} #${c.a.id} ↔ ${kinds[c.b.k][0]} #${c.b.id}`,status:'Abierta',priority:'Alta',assignee:D.info.autor||'Coordinador BIM',l:c.a.l,p:c.pt,ids:[c.a.id,c.b.id],created:new Date().toLocaleDateString('es-ES')})
  },'Crear incidencia desde interferencia')
  S.showIssues=true;modal.close();switchView('three');choose([c.a.id,c.b.id]);toast('Incidencia Forma 2027 creada desde interferencia 3D.')
 })
 }else{
 dialog('Opciones de GABI','<div class="band">Interfaz de usuario</div>'+input('Idioma','language',S.en?'English':'Español',['Español','English'])+input('Cinta de opciones','layout',S.classic?'Classic':'2027',['2027','Classic'])+input('Navegador de proyectos','dock',S.right?'Derecha':'Izquierda',['Izquierda','Derecha'])+input('Tema de la interfaz','theme',S.theme,['Claro','Cabecera gris','Oscuro'])+check('Lienzo oscuro','night',S.darkCanvas)+'<div class="band">Unidades y forzados de cursor</div>'+input('Longitud','unit',S.unit,['m','cm','mm'])+input('Incremento (m)','step',S.step)+check('Forzar puntos de referencia','snap',S.snap!=='off')+check('Mostrar plano de trabajo','grid',S.grid),v=>{
 if(!(parse(v.step)>0))throw Error('Indique un incremento positivo.')
 S.snapConfig.enabled=!!v.snap
 Object.assign(S,{theme:v.theme,darkCanvas:!!v.night,unit:v.unit,step:parse(v.step),snap:v.snap?'auto':'off',grid:!!v.grid});localStorage.gabiTheme=v.theme
 if(v.layout){S.classic=v.layout==='Classic';localStorage.gabiLayout27=S.classic?'classic':'tabs';if(!groups[S.tab]||!tabs27[S.tab]||S.classic&&S.tab==='Acero')S.tab='Arquitectura'}
 if(v.language){S.en=v.language==='English';localStorage.gabiLanguage=S.en?'en':'es'}
 if(v.dock){S.right=v.dock==='Derecha';localStorage.gabiDock=S.right?'right':'left'}
 refresh()
 })
 }
}
function fileMenu(el){
 popup.className=''
 if(!S.classic)return backstage27(popup,S.en,enabled)
 const lang=(a,b)=>S.en?a:b
 let entries=['new','open','save','saveas','export','print','close']
 const sub={new:['new','family'],open:['open','load','demo','recover'],saveas:['saveas','saveFamily'],export:['ifcOut','dxf','obj','stl','csv','svg','png','print'],print:['print']}
 const names={demo:lang('Sample Project','Proyecto de ejemplo'),recover:lang('Recover Last Edit','Recuperar última edición'),recent:lang('Last saved project','Último guardado'),svg:lang('Floor plan · SVG','Planta · SVG'),png:lang('3D View · PNG','Vista 3D · PNG'),saveFamily:lang('Family · GFA','Familia · GFA'),family:lang('Family','Familia'),load:lang('Open Family','Abrir familia'),close:lang('Exit GABI','Salir de GABI'),api:'API 2027.4',language:'Español / English',layout:S.classic?'GABI 2027 · Ribbon':'GABI · Classic',theme:tr('Opciones')}
 const label=k=>names[k]||tr(commands[k]?.name||k)
 const item=(k,i=false)=>`<button data-c="${k}" ${k==='saveFamily'&&!cur()?'disabled':''}>${icon(commands[k]?.ic||({layout:'PanelsTopLeft',language:'Languages',close:'LogOut',demo:'house',recover:'history'})[k]||'plan',i?18:25)}<span>${label(k)}</span>${!i&&sub[k]?'<small class="push">▶</small>':''}</button>`
 function section(title,list){
 html('recentFiles',`<b>${title}</b>${list.filter(k=>!(k==='recover'&&!localStorage.gabiRecovery||k==='recent'&&!localStorage.gabiRecent)).map(k=>item(k,true)).join('')}`)
 }
 html('popup',`<div id="backstage"><div class="fileItems">${entries.map(k=>item(k)).join('')}</div><div id="recentFiles"></div><div class="fileBottom">${['language','layout','api','theme'].map(k=>item(k,true)).join('')}</div></div>`)
 section(tr('Proyectos recientes'),['recent','recover','demo'])
 $('backstage').querySelectorAll('.fileItems button').forEach(t=>t.onpointerenter=()=>{
 let k=t.dataset.c
 if(sub[k])section(label(k),sub[k])
 })
 hide('popup',false);popup.style.left='0px';popup.style.top=(S.classic?31:el.getBoundingClientRect().bottom)+'px'
}
function drop(k,el){
 if(!S.classic&&(enhancedMenu(k,el)||['undo','redo','switch'].includes(k)))return
 const options={
 group:[['Crear grupo',()=>manageGroup('group'),'group'],...(selected().some(e=>e.groupId)?['ungroup']:[]),...groupList()],
 tag:['tag','allTags'],areaTag:['areaTag','allTags'],area:['area','areaBound'],stairs:[['Tramo recto',()=>begin('stairs')],['Escalera de 1,20 m',()=>begin('stairs',{type:'Tramo de 1200 mm',w:1.2})],['Conectar niveles…',()=>{
 const e=cur()
 if(e?.k!=='stairs'||S.ids.length!==1)return toast('Selecciona una escalera.')
 const options=D.levels.slice(e.l+1).map(l=>l.name)
 if(!options.length)return toast('Crea un nivel superior.')
 dialog('Escalera multipiso',input('Hasta el nivel','top',options.at(-1),options)+'<p>Se vincularán los tramos y se abrirán los forjados de llegada. Requiere una escalera recta o en U paralela a los ejes.</p>',v=>{connectFlights({D,S,choose,transact},{id:e.id,to:D.levels.findIndex(l=>l.name===v.top)});switchView('three')},'Conectar niveles',475)
}]],device:['device','panel'],light:['light',['Panel LED 1200',()=>begin('light',{type:'Panel LED 1200',w:1.2})]],
 wall:[['Muro arquitectónico',()=>begin('wall')],['Muro estructural',()=>run('structwall')],['Muro cortina',()=>begin('glass')]],
 sofa:['sofa','table','tree','plant','family','load'],column:['column','steelcol'],roof:['roof','ceiling'],floor:['floor','slab'],rail:['rail','stairs'],plane:['plane','ref','show'],three:['three','plan','section','elevation'],plan:D.levels.map((l,i)=>[l.name,()=>switchView('p'+i)]),elevation:['east','north','west','south'].map(v=>[viewInfo(v).name,()=>switchView(v)]),ui:['props','browser',['Español / English',()=>run('language'),'Languages'],['Ribbon 2017 / 2027',()=>run('layout'),'PanelTop'],'theme','keys']
 }
 menu(options[k]||[k],el)
}
function run(k,el){
 hide('popup');hide('hint');clearTimeout(tipTimer)
 if(modal.open)modal.close()
 if(deliveryCommands.includes(k))return deliveryUI(k,{d:D,doc:()=>D,S,world,modal,dialog,input,check,saveBlob,transact,choose,switchView,toast,refresh})
 if(['titleBlock','guide','viewport','revisionSheet'].includes(k)&&viewBase()!=='sheet'){
  const sk=sheetKeys(D)[0]||'sheet'
  switchView(sk)
 }
 if((planOnlyTools.includes(k)||k==='allTags'||k==='areaBound')&&!isPlan()){
  switchView('p'+S.level)
 }
 if(k==='offset'){begin('offset');status('Desfasar (OF): haga clic junto a un muro, viga o línea.');return}
 if(k==='saveFamily'&&!cur()){return familyEditor(undefined)}
 if(verbNounTools.includes(k)&&!cur()){
  begin('pickMod_'+k)
  status(`Seleccione un elemento en el lienzo para ${label27(k,S.en)}…`)
  return
 }
 if(plots.run(k))return
 if(k==='assistant')return openAssistant(D,S,{dialog,modal,transact,choose,refresh,switchView,toast,run,world,canvas,viewBase,saveBlob,arrangeDock,top,resetDoc,agentTurn,agentUndo,getDraft:()=>draft,agentIDS,exportProject,exportCAD,audit:()=>auditResults(D),getDoc:()=>D})
 if(k==='highlightModel'){const e=cur();if(!e)return toast('Seleccione una fila de la tabla para resaltarla en el modelo.');switchView('three');choose([e.id]);return}
 if(k==='issues'){S.showIssues=!S.showIssues;arrangeDock();refresh();return}
 if(drawModes.includes(k)&&k!=='straight'&&k!=='rectangle'){
  if(k==='drawRect'){S.tool='';cancel();toast('Arrastre una ventana en planta para selección múltiple.');return}
  S.drawMode=k;S.rect=false;point=null;top();status('Modo de dibujo activo: '+label27(k,S.en));return
 }
 const modCtx={doc:()=>D,dialog,modal,transact,input,check,toast,begin,status,choose,refresh,switchView,saveBlob,read,importItems,isPlan,viewInfo,viewBase,snapshot,canvas,collabSync}
 if(steelCommand(k,D,selected(),S,modCtx))return
 if(geometryCommand(k,D,selected(),S,modCtx))return
 if(precastCommand(k,D,selected(),S,modCtx))return
 if(annotateCommand(k,D,selected(),S,modCtx))return
 if(analyzeCommand(k,D,selected(),S,modCtx))return
 if(siteInsertCommand(k,D,selected(),S,modCtx))return
 if(collaborateCommand(k,D,selected(),S,modCtx))return
 if(viewsExtraCommand(k,D,selected(),S,modCtx))return
 if(manageCommand(k,D,selected(),S,modCtx))return
 if(dynamoCommand(k,D,S,modCtx))return
 if(['template','titleBlock','annotation','cloudOpen','ifcOptions','saveGroup','saveView','dwg','dgn','sat','fbx','usd','nwc','solar','areaReport','dwgOptions','dgnOptions','preview','setup'].includes(k))return backstageAction(k)
 if(['saveSelection','selectionIds','loadSelection','editSelection'].includes(k))return selectionCommand(k)
 if(['viewTemplate','viewFilter','startView'].includes(k))return viewDialog(k,D,S,{dialog,modal,transact,input,check,viewInfo})
 if(k==='coordChange')return changeViewer(D,{dialog,modal,viewport,cam,dflt,choose,switchView,versions:localCopies.filter(v=>v.items.length!==D.items.length)})
 if(k==='scheduleEdit')return configureTable(D,S,viewBase()==='quant',S.view,{dialog,input,check,transact,modal})
 if(k==='extProps'){
 if(!D.items.length)return toast('El proyecto no tiene elementos.')
 return inspectElements(D,selected(),{dialog,modal,saveBlob,choose})
 }
 if(['rebar','rebarArea','cover','coverConfig','rebarConfig'].includes(k)){
 const config=k.endsWith('Config')
 if(!config&&!acceptsBars(cur())){begin(k);status('Seleccione un muro, pilar, suelo, viga o zapata de hormigón.');return}
 if(!config&&cur().pin)return toast('Desbloquee el elemento antes de cambiar la armadura.')
 return editBars(k,D,config?null:cur(),{dialog,modal,transact,input,check,toast,refresh,S})
 }
 if(k==='phase')return phaseDialog(D,S,{dialog,modal,esc,transact})
 if(k==='demolish'){
 if(!cur()){begin('demolish');status('Seleccione un elemento que derribar en la fase de la vista.');return}
 return demolish(selected())
 }
 if(k==='rebarSchedule'){
  const sch=buildRebarBendingSchedule(D)
  dialog('Planilla de ferralla · Despiece normativo (EN 1992-1-1 EC2 / ISO 3766)',
   `<div class="band">${sch.totalBars} barras · Longitud total ${num(sch.totalLengthM,2)} m · Peso total ${num(sch.totalMassKg,2)} kg</div>
   <div class="list"><table><thead><tr><th>Pos</th><th>Anfitrión</th><th>Forma ISO</th><th>Ø mm</th><th>Mandril mm</th><th>Long. corte (m)</th><th>N.º</th><th>Masa (kg)</th></tr></thead><tbody>
   ${sch.rows.map(r=>`<tr><td>${r.pos}</td><td>#${r.hostId} ${esc(r.hostType)}</td><td>${esc(r.shapeCode)}</td><td>Ø${r.dia}</td><td>${r.mandrelMm}</td><td>${num(r.unitLen,3)}</td><td>${r.count}</td><td>${num(r.massKg,2)}</td></tr>`).join('')||'<tr><td colspan="8">No hay elementos con armadura en el proyecto.</td></tr>'}
   </tbody></table></div>`,
   ()=>{
    const csv=['Pos;Anfitrion;Forma;Dia_mm;Mandril_mm;Long_m;Cantidad;Masa_kg',...sch.rows.map(r=>[r.pos,r.hostId,r.shapeCode,r.dia,r.mandrelMm,r.unitLen,r.count,r.massKg].join(';'))].join('\r\n')
    saveBlob('\ufeff'+csv,D.name+'-planilla-ferralla.csv','text/csv');toast('Planilla de ferralla CSV exportada.')
   },'Exportar Planilla CSV',820)
  return
 }
 if(k==='checkEC3'){
  const e=cur()
  const res=checkSteelConnectionEC3({grade:e?.steel?.grade||'S275',boltClass:'8.8',boltDiaMm:20,nBolts:4,plateThickMm:12,weldThroatMm:6,weldLenMm:240,shearKN:120})
  dialog('Comprobación de unión metálica · '+res.code,
   `<div class="band">Acero ${res.grade} · ${res.nBolts} tornillos M${res.boltDiaMm} (${res.boltClass}) · Cortante V_Ed = ${res.shearKN} kN</div>
   <table><tr><td>Resistencia a cortante tornillos (F_v,Rd)</td><td><b>${res.FvRd_kN} kN</b></td></tr>
   <tr><td>Resistencia a aplastamiento chapa (F_b,Rd)</td><td><b>${res.FbRd_kN} kN</b></td></tr>
   <tr><td>Resistencia cordón soldadura (F_w,Rd)</td><td><b>${res.FwRd_kN} kN</b></td></tr>
   <tr><td>Capacidad determinante (R_d)</td><td><b>${res.governingRd_kN} kN</b></td></tr>
   <tr><td>Aprovechamiento η = V_Ed / R_d</td><td style="color:${res.ok?'#2b8a3e':'#c92a2a'}"><b>${num(res.util*100,1)} % · ${res.ok?'CUMPLE EC3':'NO CUMPLE'}</b></td></tr></table>`,
   null,'',520)
  return
 }
 if(k==='convertCurve'){
  const w=(cur()?.k==='wall'||cur()?.k==='glass')&&cur().b?cur():null
  if(!w){toast('Seleccione un muro o muro cortina para convertir o editar su curva (Arco / NURBS).');return}
  return openCurveWallDialog(D,w,S,{dialog,transact,input,toast})
 }
 if(k==='pdfBatch'){
  const keys=sheetKeys(D)
  dialog('Exportar juego de planos PDF multipágina (Vectorial 1:1 · PDF 1.4)',
   `<div class="band">${keys.length} plano(s) disponibles · Cada hoja conserva su formato ISO (A0–A4), ventanas vectoriales y tabla de revisiones.</div>
   <div class="list" style="max-height:220px">${keys.map(sk=>{
    const l=D.views[sk]?.layout||{}
    return check(`${l.number||sk} - ${l.title||sk} · ISO ${l.paper||'A3'} (${(l.ports||[]).length} vistas · ${(l.revisions||[]).length} rev.)`,'sh_'+sk,true)
   }).join('')||'<p style="padding:8px">Se exportará la vista actual en formato ISO A2.</p>'}</div>`+
   input('Escala de impresión','scale',S.scale||'1 : 100'),
   v=>{
    const chosen=keys.filter(sk=>v['sh_'+sk])
    const res=buildBatchSheetSetPDF14(D,chosen,{states:S.views,scale:v.scale||S.scale,level:S.level,sheetName:viewInfo().name})
    saveBlob(res.pdf,`${D.name}-JuegoPlanos-${res.pageCount}pag.pdf`,'application/pdf')
    toast(`PDF multipágina vectorial (${res.pageCount} hoja(s): ${res.sheets.join(', ')}) exportado.`)
   },'Exportar PDF multipágina',580)
  return
 }
 if(k==='perfStudio'){
  const pt=perfTelemetry
  dialog('Motor WebGL Instanciado + QuadTree 2D (Proyectos de 5 000+ elementos)',
   `<div class="band">Elementos: <b>${D.items.length}</b> · Instanciados GPU: <b>${pt.instancedElements}</b> · Draw Calls GPU: <b>${pt.totalDrawCalls}</b> · Triángulos: <b>${pt.triangles.toLocaleString('es-ES')}</b> · Rebuild: <b>${pt.buildMs} ms</b></div>
   <table>
    <tr><td>Estado GPU Instancing (<code>THREE.InstancedMesh</code>)</td><td><b>${pt.active?'ACTIVO ('+pt.instancedDrawCalls+' lotes GPU)':'Automático (se activa ≥ 250 elem. o forzado)'}</b></td></tr>
    <tr><td>Grupos individuales 3D</td><td>${pt.rawGroups}</td></tr>
    <tr><td>Índice espacial 2D (QuadTree)</td><td>${pt.quadTreeNodes} nodos · ${pt.culled2D} elementos recortados fuera de encuadre</td></tr>
   </table>`+
   check('Forzar GPU Instancing en proyectos pequeños (< 250 elementos)','forceInst',S.instancing===true)+
   check('Generar Torre Empresarial de 25 plantas (5 200+ elementos BIM) para prueba de carga','genTower',false),
   v=>{
    S.instancing=v.forceInst?true:undefined
    if(v.genTower){
     const info=generateEnterpriseTower5000(D,25)
     S.ids=[];S.level=0;S.cam=cam()
     switchView('three')
     toast(`Torre de ${info.levels} niveles · ${info.elements} elementos generados con GPU Instancing (${perfTelemetry.totalDrawCalls} draw calls, ${perfTelemetry.buildMs} ms).`)
     return
    }
    refresh(true)
    toast('Configuración de rendimiento WebGL actualizada.')
   },'Aplicar',620)
  return
 }
 if(k==='vectorSection'){
  S.vectorSection=!S.vectorSection
  refresh();toast(S.vectorSection?'Corte vectorial B-Rep (Poché) activado.':'Vista 3D recortada activada.')
  return
 }
 if(k==='editAssembly'&&(draft||cur()))return editAssembly(D,draft||cur(),{dialog,modal,transact,draft,redraw:refresh})
 if(k==='history'||k==='backup')return web.history(k==='history')
 if(k==='quickDownload')return saveBlob(JSON.stringify(snapshot()),D.name+'.gbi')
 if(k==='review')k='audit'
 if(k==='createGroup')k='group'
 if(!S.classic&&k==='settings'&&el?.closest('.unit'))return enhancedMenu('settings',el)
 if(k==='pdf'){
  const keys=sheetKeys(D)
  if(keys.length>1){
   const res=buildBatchSheetSetPDF14(D,keys,{states:S.views,scale:S.scale,level:S.level})
   saveBlob(res.pdf,`${D.name}-JuegoPlanos-${res.pageCount}pag.pdf`,'application/pdf')
   toast(`PDF multipágina vectorial (${res.pageCount} planos · PDF 1.4) exportado.`)
  }else{
   const pdfStr=buildVectorPDF14(D,{format:'A2',sheetName:viewInfo().name,scale:S.scale,level:S.level})
   saveBlob(pdfStr,D.name+'-vectorial.pdf','application/pdf')
   toast('PDF vectorial 1:1 (ISO A2 · PDF 1.4) exportado con cajetín y tabla de revisiones.')
  }
  return
 }
 if(k==='external')k='api'
 if(tagTools.includes(k)) {
 if(!isPlan())switchView('p'+S.level)
 begin(k);status('Seleccione el elemento que desee etiquetar.');return
 }
 if(k==='allTags')return tagAll()
 if(k==='group'||k==='detailGroup'||k==='ungroup')return manageGroup(k)
 if(k==='beamSys'){begin('beamSys');status('Marque dos esquinas opuestas del sistema de vigas.');return}
 if(k==='area')return begin('room',{type:'Área'})
 if(k==='ifcRef')return
 if(cur()?.k==='ifcRef'&&['type','typeSelect','similar','unpin','saveFamily','familyEdit'].includes(k))return run('links')
 if(k==='params')return parameterDialog()
 if(k==='api')return inspector(dialog,modal,enabled,run)
 if(k==='fabrication')return fabrication()
 if(k==='family'||k==='familyEdit'||k==='compound')return familyEditor(cur()?.k==='compound'?cur():undefined)
 if(k==='curtain'||k==='mullion'||k==='parallel'||k==='parallelC'||k==='convertFlex'||k==='sizing'){
 if(cur()&&compatible(k,cur()))return subtool(k,cur())
 begin(k);status('Seleccione un elemento compatible en el modelo.');return
 }
 if(k==='multiRoute')return dialog('Enrutamiento multipunto',input('Componente','kind','Conducto',['Conducto','Tubería','Bandeja de cables','Tubo eléctrico'])+input('Anchura o diámetro (mm)','w',250)+input('Altura rectangular (mm)','h',150)+input('Elevación del eje (m)','off',2.6),v=>{
 const kind=['duct','pipe','tray','conduit'][['Conducto','Tubería','Bandeja de cables','Tubo eléctrico'].indexOf(v.kind)]
 const w=parse(v.w)/1000,h=['pipe','conduit'].includes(kind)?w:parse(v.h)/1000,off=parse(v.off)-h/2
 if(!kind||!(w>0&&h>0)||![w,h,off].every(Number.isFinite))throw Error('Indique dimensiones positivas y una elevación válida.')
 S.chain=true;begin(kind,{w,h,off,route:true})
 },'Dibujar')
 if(k==='convertRoute')return convertRoute()
 if(k==='space')return begin('room',{type:'Espacio'})
 if(k==='spaceSep')return begin('detail',{type:'Separador de espacios'})
 if(k==='panels'||k==='editCircuit')return electricalUI(D,selected(),{dialog,modal,transact,input,check,saveBlob,run,choose,switchView},k)
 if(k==='energy'||k==='results'||k==='energyView')return energy(k)
 if(kinds[mapping[k]||k]||k==='ruler'){
 const extra=({structwall:{mat:'Hormigón',type:'Muro estructural',w:.3},steel:{mat:'Acero'},steelcol:{mat:'Acero'},plate:{mat:'Acero',h:.04,off:-.04},slab:{mat:'Hormigón'},conduit:{mat:'Aluminio'},separator:{type:'Separador de habitación'}})[k]
 begin(mapping[k]||k,extra);return
 }
 if(needs.includes(k)&&!cur()){toast('Seleccione primero uno o varios elementos.');return}
 if(k==='snapSet')return openSnapsDialog(S,{dialog,input,check,refresh,toast})
 if(['theme','info','level','units','settings','graphics','search','keys','type','materials','trussSettings','family','audit','ductCheck','pipeCheck','cableCheck','issues','visibility','find'].includes(k))return settings(k)
 if(k==='tempViewProps'){
  S.tempViewProps=!S.tempViewProps
  if(S.tempViewProps){S._savedViewProps={style:S.style,detail:S.detail,thin:S.thin,shadows:S.shadows};toast('Propiedades de vista temporales activadas (marco violeta).')}
  else if(S._savedViewProps){Object.assign(S,S._savedViewProps);delete S._savedViewProps;toast('Propiedades de vista originales restauradas.')}
  refresh();return
 }
 if(k==='revealConstraints'){S.revealConstraints=!S.revealConstraints;refresh();toast(S.revealConstraints?'Mostrando restricciones activas (bloqueos, enlaces a nivel y cubierta).':'Modo Mostrar restricciones desactivado.');return}
 if(k==='sunPathToggle'){S.sunPath=!S.sunPath;refresh();return}
 if(k==='cropToggle'){S.crop=!S.crop;S.cropShow=S.crop;refresh();return}
 if(k==='lockView'){S.lock=!S.lock;refresh();toast(S.lock?'Orientación de vista 3D bloqueada.':'Orientación de vista 3D desbloqueada.');return}
 if(k==='clearFem'){clearFrame(S);refresh();return}
 if(k==='viewRange'){openViewRangeDialog(D,S,{dialog,input,refresh,toast},viewBase().startsWith('c'));return}
 if(k==='resetSectionBox'){S.sectionBox=initSectionBox(D);S.cutY=S.sectionBox.maxY;refresh();toast('Caja de sección restablecida a los límites del modelo.');return}
 if(k==='flipSection'&&D.views[S.view]?.cutA){
  transact(()=>{D.views[S.view].flip=!D.views[S.view].flip},'Voltear sección')
  const sec=sectionCameraAndPlanes(D,S);S.cam=cam(sec.yaw,sec.tilt);refresh();return
 }
 if(k==='section'&&isPlan()){
  begin('drawSection')
  status('Sección (corte libre): haga clic en el punto inicial y final de la línea de corte en planta.')
  return
 }
 if(['schedule','quant','three','section'].includes(k))return switchView(k)
 if(['ifcOut','dxf','obj','stl','gltf','csv','svg','png'].includes(k))return output(k)
 if(k==='editBoundary'){
  const target=cur()
  if(!target||!['floor','roof','ceiling','room','site','mass','pool','shaft','region'].includes(target.k))return toast('Seleccione un suelo, cubierta, techo, habitación o sólido topográfico.')
  if(target.pin)return toast('El elemento está bloqueado.')
  if(!isPlan()||S.level!==target.l)switchView('p'+target.l)
  S.ids=[target.id];S.sketch={targetId:target.id,k:target.k,pts:rectToPoly(target),closed:true};S.tool=''
  status('Modo Boceto (#FF00FF): arrastre vértices, pulse + en una arista para insertar vértice, clic derecho para borrar, o pulse ✓ Finalizar.')
  refresh();return
 }
 if(k==='sketchFinish'){
  if(!S.sketch)return
  const sk=S.sketch
  if(sk.pts.length<3)return toast('El boceto necesita al menos 3 vértices para formar un contorno cerrado.')
  const bb=polyBounds(sk.pts)
  const target=get(D,sk.targetId)
  S.sketch=null;$('sketchBar')?.remove()
  if(target){
   transact(()=>{target.poly=sk.pts.map(p=>p.slice());target.a=bb.a;target.b=bb.b},'Editar contorno (Boceto)')
   choose([target.id])
  }else if(draft){
   const item={...draft,poly:sk.pts.map(p=>p.slice()),a:bb.a,b:bb.b}
   cancel()
   transact(()=>{const added=add(D,item);S.ids=[added.id]},'Crear por boceto poligonal')
  }
  return
 }
 if(k==='sketchCancel'){S.sketch=null;$('sketchBar')?.remove();refresh();return}
 if(k==='attachTop'){
  const walls=selected().filter(e=>e.k==='wall')
  if(!walls.length)return toast('Seleccione uno o varios muros para enlazar su parte superior a una cubierta.')
  const roofs=D.items.filter(e=>e.k==='roof')
  if(!roofs.length)return toast('No hay ninguna cubierta en el proyecto.')
  return dialog('Enlazar parte superior de muro a cubierta (Attach Top/Base)',
   `<p>Muros seleccionados: <b>${walls.length}</b>. Sus coronaciones se adaptarán dinámicamente a la pendiente de la cubierta.</p>`+
   input('Cubierta destino','roofId',String(roofs[0].id),roofs.map(r=>`${r.id} · ${r.type} (${r.roofStyle||'Plana'} ${r.roofSlope||0}°)`)),
   v=>{
    const rid=Number(String(v.roofId).split(' ')[0])
    const roof=get(D,rid)
    if(roof.occt?.recipe?.op==='pitch'){
     toast('Calculando contactos con la cubierta…')
     planAbutments(D,walls,roof).then(plan=>{
      if(transact(()=>plan.apply(D),'Enlazar coronaciones OCCT'))toast(walls.length+' coronaciones enlazadas.')
     }).catch(err=>toast(err.message))
     return
    }
    if(!transact(()=>{for(const w of walls){if(w.pin||w.occt)throw Error('Muro bloqueado o con sólido propio.');w.attachRoofId=rid}},'Enlazar muro a cubierta'))return
    toast(`${walls.length} muro(s) enlazados dinámicamente a la cubierta #${rid}.`)
   },'Enlazar',480)
 }
 if(k==='detachTop'){
  const walls=selected().filter(e=>e.k==='wall'&&e.attachRoofId)
  if(!walls.length)return
  transact(()=>{for(const w of walls)unlinkRoof(w)},'Desenlazar muro')
  return
 }
 if(k==='rotate90'){rotate(false);return}
 if(['move','copy','offset','rotate','mirror','mirrorLine','split','paint','align','trim','match'].includes(k)){
 const ids=S.ids.slice();begin(k)
 if(['move','copy','offset','rotate','mirror','mirrorLine'].includes(k)){
  S.ids=ids
  if(k==='rotate')S.pivot=selectionCentroid(D,ids)
  props();draw()
 }
 return
 }
 switch(k){
 case 'removeTag':transact(()=>selected().forEach(e=>{if(e.tags)delete e.tags[S.view]}));break
 case 'mepView':switchView('mep');break
 case 'ports':S.ports=!S.ports;draw();break
 case 'selectNet':{const net=connections(D).nets.find(n=>n.ids.includes(cur()?.id));if(net)choose(net.ids);break}
 case 'networks':{
 const nets=connections(D).nets
 dialog('Navegador de sistemas',`<p>${nets.length} redes detectadas por posición, cota y tipo de sistema.</p><div class="list"><table><tr><th>Sistema</th><th>Nivel</th><th>Elementos</th><th>Longitud</th><th>Demanda</th><th>Extremos libres</th></tr>${nets.map((n,i)=>`<tr><td><button class="link" type="button" data-net="${i}">${esc(n.name)}</button></td><td>${esc(D.levels[n.level].name)}</td><td>${n.ids.length}</td><td>${num(n.length)} m</td><td>${num(n.load)} ${n.domain==='Electricidad'?'W':'l/s'}</td><td>${n.open}</td></tr>`).join('')}</table></div><p>Seleccione el nombre de una red para verla en el modelo.</p>${action('Mostrar conexiones','ports')} ${action('Coordinación MEP','mepView')}`,null,'',710)
 modal.querySelectorAll('[data-net]').forEach(t=>t.onclick=()=>{modal.close();switchView('mep');choose(nets[+t.dataset.net].ids)})
 break}
 case 'select':case 'finish':case 'cancel':cancel();refresh();break
 case 'straight':S.drawMode='straight';S.rect=false;point=null;top();break
 case 'rectangle':S.drawMode='rectangle';S.rect=true;point=null;top();status('Indique la primera esquina del rectángulo.');break
 case 'layout':S.classic=!S.classic;S.tab='Arquitectura';localStorage.gabiLayout27=S.classic?'classic':'tabs';refresh();break
 case 'openSearch':expandedSearch=!expandedSearch;top();$('commandQuery')?.focus();break
 case 'autoJoin':case 'joinMode':S.autoJoin=!S.autoJoin;top();props();break
 case 'sideIn':case 'sideOut':{const v=k==='sideIn'?'Cara interior':'Cara exterior';S.justify=S.justify===v?'Eje del muro':v;top();props();break}
 case 'depth':case 'upHeight':if(draft?.k==='wall'){S.depth=k==='depth';delete draft.topLevel;delete draft.topOffset;draft.off=S.depth?-draft.h:0;top();props()}break
 case 'collapseMenu':ribbonModes(el);break
 case 'closeDoc':replaceDoc(()=>{resetDoc(blank('Proyecto1'),'p0');run('home')});break
 case 'language':S.en=!S.en;localStorage.gabiLanguage=S.en?'en':'es';refresh();break
 case 'navHide':hide('nav');break
 case 'zoomMenu':menu(['fit','zoomIn','zoomOut'],el);break
 case 'fileMenu':fileMenu(el);break
 case 'home':return web.history()
 case 'homeLegacy':dialog('GABI 2027 · Inicio','<h3>Modelos</h3>'+action('Nuevo...','new')+action('Abrir...','open')+action('Casa del Lago','demo')+'<h3>Recientes</h3>'+(localStorage.gabiRecent?action('Último proyecto guardado','recent'):'')+(localStorage.gabiRecovery?action('Recuperar última edición','recover'):'')+'<h3>Familias</h3>'+action('Abrir familia','load')+action('Nueva familia','family'));break
 case 'new':replaceDoc(()=>dialog('Proyecto nuevo',input('Nombre','name','Proyecto1')+input('Plantilla','template','Arquitectura',['Arquitectura','Estructura','Sistemas']),v=>{resetDoc(blank(v.name||'Proyecto1'),'p0');S.tab=v.template;top()}));break
 case 'planos':case 'armadura':case 'alumbrado':replaceDoc(()=>sample(k));break
 case 'demo':case 'recent':case 'recover':replaceDoc(()=>{
 const doc=k==='demo'?demo():JSON.parse(localStorage[k==='recent'?'gabiRecent':'gabiRecovery'])
 resetDoc(doc,'three')
 if(doc.activeView&&viewInfo(doc.activeView).name)switchView(doc.activeView)
 });break
 case 'open':replaceDoc(()=>{
  const picker=document.createElement('input');picker.type='file';picker.accept='.gbi,.json,.rvt,.rfa'
  picker.onchange=async()=>{
   const f=picker.files[0];if(!f)return
   const low=f.name.toLowerCase()
   if(low.endsWith('.rvt')||low.endsWith('.rfa')){
    const buf=await f.arrayBuffer()
    const info=parseRevitOLEBinary(buf,f.name)
    dialog('Puente de Importación Autodesk Revit (.rvt / .rfa · Lector OLE2)',
     `<div style="display:flex;gap:12px;align-items:flex-start">
      ${info.previewPngDataUrl?`<img src="${info.previewPngDataUrl}" style="width:150px;height:150px;object-fit:contain;border:1px solid var(--border);background:#fff">`:''}
      <div style="flex:1">
       <div class="band">${esc(info.kind)} · ${esc(info.fileName)} (${num(info.fileSizeBytes/1024,1)} KB)</div>
       <table>
        <tr><td>Firma binaria OLE2/CFBF</td><td><b>${info.isRevitOLE?'Válida (Autodesk Revit)':'No reconocida'}</b></td></tr>
        <tr><td>Versión / Build Revit</td><td>${esc(info.revitVersion||'Detectado')} ${esc(info.build)}</td></tr>
        <tr><td>GUID de documento</td><td style="font-family:Consolas,monospace;font-size:11px">${esc(info.projectGuid||'—')}</td></tr>
        <tr><td>Worksharing / Usuario</td><td>${esc(info.worksharing||'Local')} · ${esc(info.username||'—')}</td></tr>
        <tr><td>Ruta Modelo Central</td><td style="font-size:11px">${esc(info.centralPath||'—')}</td></tr>
        <tr><td>Streams OLE internos</td><td style="font-size:11px">${esc(info.streams.slice(0,10).join(', ')||'BasicFileInfo')}</td></tr>
        ${info.linkedFiles.length?`<tr><td>Vínculos externos</td><td>${esc(info.linkedFiles.join(', '))}</td></tr>`:''}
       </table>
       <p class="muted" style="margin-top:6px">Los metadatos de cabecera y vista previa se han leído directamente del binario propietario. Para traer el 100 % de la geometría 3D + PropertySets/Cantidades del proyecto Revit, pulse <b>Vincular IFC4 / IFC4.3</b> o importe su <b>SharedParameters.txt</b>.</p>
      </div>
     </div>`,
     ()=>{run('ifc')},'Cargar geometría IFC4/4.3 del proyecto…',740)
    return
   }
   try{
    const raw=await f.text(),doc=validate(JSON.parse(raw)),at=doc.activeView
    resetDoc(doc,'three',f.name)
    if(typeof at==='string'&&viewInfo(at).name)switchView(at)
   }catch(e){toast(e.message)}
  }
  picker.click()
 });break
 case 'save':case 'saveas':save(k==='saveas');break
 case 'export':menu(['ifcOut',['IFC 4.3 (IFC4X3_ADD2)',()=>{world.rebuild(D,S);saveBlob(world.export('ifc43'),D.name+'-4.3.ifc','application/x-step');toast('Modelo IFC 4.3 exportado.')},'ifcOut'],['DWG R2018',()=>output('dwg'),'import'],'dxf','obj','stl','gltf','csv',['Planta / Sección vectorial (SVG)',()=>output('svg'),'plan'],['PDF vectorial 1:1 (ISO A2)',()=>run('pdf'),'print'],['PDF multipágina (Juego de planos por lotes)…',()=>run('pdfBatch'),'sheet'],['Vista 3D (PNG)',()=>output('png'),'Image'],['Imprimir',()=>run('print'),'Printer']],el);break
 case 'print':window.print();break
 case 'link':case 'importGBI':read('.gbi',(raw,name)=>importItems(validate(JSON.parse(raw)).items,k==='link'?name:null));break
 case 'import':case 'linkcad':read('.dxf,.dwg',async(raw,name)=>{
  const doc=D,level=S.level
  if(raw instanceof Uint8Array)raw=(await cadConvert('read',asBase64(raw))).data
  if(doc!==D||level!==S.level)throw Error('Se ha cambiado de nivel o de proyecto durante la importación.')
  const list=readDXF(raw,level)
  switchView('p'+level);importItems(list,k==='linkcad'?name:null)
  toast('Importadas '+list.length+' primitivas CAD.'+(list.ignored?' Omitidas · '+list.ignored:''))
 });break
 case 'ifc':read('.ifc',async(raw,name)=>{
 const doc=D
 toast('Procesando la referencia IFC…')
 const list=await readIFC(raw,D.levels)
 list.originalIFC=raw
 if(D!==doc)throw Error('El proyecto ha cambiado.')
 switchView('three');importItems(list,name)
 if(D.links?.at(-1)?.name===name)toast('Referencia IFC · '+list.length+' elementos')
 });break
 case 'saveFamily':{if(cur()?.k==='compound'){const f=familyDefinition(cur());saveBlob(JSON.stringify({...f,format:'GBF/1'},null,2),f.type+'.gbf','application/json');break}const {k,type,w,h,off,mat,parts,params,category,depth,system,load}=cur();saveBlob(JSON.stringify({k,type,w,h,off,mat,parts,params,category,depth,system,load}),type+'.gfa');break}
 case 'load':read('.gfa,.gbf',raw=>{let data=JSON.parse(raw),{k,type,w,h,off,mat}=data;if(k==='compound'){const f=familyDefinition(data);if(storeFamily(f))begin(k,f);return}if(k==='ifcRef'||!Object.hasOwn(kinds,k)||![h,w,off].every(Number.isFinite)||w<0||h<=0)throw Error('Familia no válida.');begin(k,{type,w,h,off,mat})});break
 case 'checkMenus':return showCheck(dialog,modal)
 case 'help':dialog('Ayuda de GABI',`<h3>Modelado y navegación</h3><p>Abra una vista con doble clic en el Navegador. Use la rueda para acercar, el botón central para encuadrar y arrastre sobre el modelo para orbitar. El doble clic central ajusta la vista.</p><p>En planta, WA dibuja muros por puntos. Escriba una distancia y pulse Intro. DR coloca puertas y WN coloca ventanas sobre un muro. Escape interrumpe la cadena y un segundo Escape sale del comando.</p><p>Seleccione un elemento para editar sus propiedades. Supr lo elimina, Espacio lo gira y Ctrl+Z deshace. Las vistas y tablas comparten el modelo.</p><p>El proyecto se guarda como .gbi. Los comandos atenuados no están disponibles en esta versión o vista.</p>${action('Teclas de acceso rápido','keys')} ${window.desktop?.checkMenus?action('Diagnóstico de la interfaz','checkMenus'):''} ${action('Opciones','theme')}`);break
 case 'quick':if(!S.classic)return customQuick(el)
 case 'helpMenu':if(!S.classic)return menu(['help','keys','search','api',['Español / English',()=>run('language'),'Languages'],'theme'],el)
 menu(['api',['Español / English',()=>run('language'),'Languages'],[S.classic?'Ribbon 2027 · File':'Ribbon 2017',()=>run('layout'),'PanelsTopLeft'],['Steel',()=>{S.classic=false;S.tab='Acero';refresh()}],['Concrete',()=>{S.classic=false;S.tab='Hormigón';refresh()}],['Project Browser · Search',()=>{S.findTree=!S.findTree;tree()}],'help','keys','search','settings'],el);break
 case 'undo':restore(undo,redo);break
 case 'redo':restore(redo,undo);break
 case 'collapse':if(S.classic){S.collapse=!S.collapse;top()}else changeRibbon(S.collapse?'titles':S.presentation==='titles'?'buttons':S.presentation==='buttons'?'full':'tabs');break
 case 'props':S.showProps=!S.showProps;props();break
 case 'browser':S.showTree=!S.showTree;props();tree();break
 case 'toggleExpandSheets':S.autoExpandSheets=!S.autoExpandSheets;tree();toast(S.autoExpandSheets?'Auto-expansión de vistas en planos activada.':'Auto-expansión de vistas en planos desactivada.');break
 case 'ui':case 'elevation':drop(k,el);break
 case 'plan':switchView('p'+S.level);break
 case 'plane':case 'viewer':menu(D.levels.map((l,i)=>[l.name+'　'+num(l.y)+' m',()=>{S.level=i;if(draft)draft.l=i;if(isPlan()||k==='viewer')switchView('p'+i);else refresh()}]),el);break
 case 'duplicate':ask('Duplicar vista','Nombre',viewInfo().name+' - Copia',name=>{const key='v'+(D.seq+1);transact(()=>{D.seq++;D.views[key]={...clone(D.views[S.view]||{}),base:viewBase(),name}});switchView(key)});break
 case 'switch':menu(S.open.map(v=>[viewInfo(v).name,()=>switchView(v),viewInfo(v).ic]),el);break
 case 'closeViews':S.open=[S.view];shell();break
 case 'tile':case 'single':S.tile=k==='tile'&&!S.tile;if(S.tile)switchView('three');else refresh();break
 case 'show':S.grid=!S.grid;top();overlay();break
 case 'thin':case 'shadow':case 'darkCanvas':case 'reveal':{let p=k==='shadow'?'shadows':k;S[p]=!S[p];refresh();break}
 case 'detail':case 'style':case 'scale':menu((k==='style'?styles:k==='scale'?scales:details).map(t=>[(S[k]===t?'✓　':'　　')+t,()=>{S[k]=t;refresh()}]),el);break
 case 'wire':case 'hidden':case 'shade':S.style=styles[{wire:3,hidden:2,shade:0}[k]];refresh();break
 case 'fit':S.cam={...S.cam,zoom:1,pan:[0,0],base:null};draw();break
 case 'zoomIn':case 'zoomOut':zoom(k==='zoomIn'?1.5:1/1.5);break
 case 'orbit':case 'pan':if(k==='orbit'&&!['three','mep'].includes(viewBase()))switchView('three');mode=mode===k?'':k;status();break
 case 'hide':case 'isolate':case 'hideCat':case 'isoCat':case 'box':{
 const cats=selected().map(e=>e.k)
 if(k==='hide')S.hidden.push(...S.ids)
 else if(k==='hideCat')S.cats.push(...cats)
 else S.isolate=k==='isoCat'?D.items.filter(e=>cats.includes(e.k)).map(e=>e.id):S.ids.slice()
 if(k==='box')S.cam.base=null
 cancel();refresh();break}
 case 'reset':S.hidden=[];S.isolate=[];S.reveal=false;S.cats=[];S.cam.base=null;refresh();break
 case 'apply':{
  const active=$('properties')?.querySelector(':focus')
  if(active?.dataset?.field)active.dispatchEvent(new Event('change',{bubbles:true}))
  const btnApply=$('properties')?.querySelector('[data-c=apply]')
  if(btnApply)btnApply.disabled=true
  refresh();toast('Propiedades aplicadas.');break
 }
 case 'snap':case 'noSnap':case 'snapEnd':case 'snapMid':case 'snapGrid':case 'snapInter':case 'snapPerp':case 'snapCenter':case 'snapQuad':case 'snapNear':case 'snapClose':
  if(k==='snapClose'){
   if(!point||!chainStart||!S.chain||dist(point,chainStart)<.01)return toast('Dibuja los primeros lados de la cadena antes de cerrar.')
   place({p:chainStart.slice()});point=null;chainStart=null;overlay();break
  }
  S.snap=k==='snap'?'auto':k==='noSnap'?'off':k
  if(k==='noSnap')S.snapConfig.enabled=false
  else S.snapConfig.enabled=true
  S.snapCycleIdx=0
  status('Forzado: '+(commands[k]?.name||k));break
 case 'similar':{const e=cur();begin(e.k,{...typeFields(e),off:e.off,system:e.system,load:e.load});break}
 case 'same':choose(D.items.filter(e=>e.k===cur().k&&e.type===cur().type).map(e=>e.id));break
 case 'pin':case 'unpin':transact(()=>selected().filter(e=>e.k!=='ifcRef').forEach(e=>e.pin=k==='pin'));break
 case 'delete':case 'cut':case 'clipboard':{
 if(k!=='delete')clipboard=clone(dependencies())
 if(k!=='clipboard'){let ids=dependencies().filter(e=>!e.pin).map(e=>e.id);cancel();transact(()=>D.items=D.items.filter(e=>!ids.includes(e.id)))}
 break}
 case 'paste':if(clipboard.length)duplicateBy(clipboard,[.6,.6]);break
 case 'rotate':case 'mirror':rotate(k==='mirror');break
 case 'array':{
  const list=dependencies(),c=selectionCentroid(D,S.ids)
  dialog('Matriz paramétrica (Lineal / Radial · AR)',
   input('Tipo de matriz','kind','Lineal',['Lineal','Radial'])+
   input('Número total','n',3)+
   input('Separación X (m) · o Radio (m)','step',3)+
   input('Separación Z (m) · o Ángulo total (°)','stepZ',0)+
   input('Referencia (Lineal)','moveTo','Segundo elemento',['Segundo elemento','Último elemento'])+
   check('Agrupar y asociar elementos de la matriz','group',true),
   v=>{
    const n=clamp(Math.round(parse(v.n)),2,100)
    if(v.kind==='Radial'){
     const totalDeg=parse(v.stepZ)||180,radStep=(totalDeg*Math.PI/180)/(n-1),radius=parse(v.step)||0
     const center=[c[0]+radius,c[1]]
     transact(()=>{
      const gid=D.seq+1,allIds=[]
      for(let i=1;i<n;i++){
       const hostMap=new Map(),ordered=[...list].sort((a,b)=>Number(!!a.host)-Number(!!b.host))
       const batch=[]
       for(const orig of ordered){
        const e=add(D,clone(orig));e.pin=false;hostMap.set(orig.id,e.id);allIds.push(e.id);batch.push(e)
        if(v.group){e.groupId=gid;e.groupName='Matriz radial'}
        if(e.host&&hostMap.has(e.host))e.host=hostMap.get(e.host)
       }
       applyRotation(D,batch,center,radStep*i)
      }
      if(v.group)for(const orig of list){orig.groupId=gid;orig.groupName='Matriz radial'}
      S.ids=[...S.ids,...allIds]
     },'Matriz radial')
    }else{
     const dx=parse(v.step)||0,dz=parse(v.stepZ)||0
     const div=v.moveTo==='Último elemento'?(n-1):1
     duplicateBy(list,[dx/div,dz/div],n-1,!!v.group)
    }
   },'Crear matriz',500)
  break}
 case 'selectId':ask('Seleccionar por ID','ID de elemento','',v=>{if(!get(D,Number(v)))throw Error('ID no encontrado.');choose([Number(v)])});break
 case 'typeSelect':case 'lib':{
 let e=draft||cur()
 if(k==='lib'){library();break}
 if(!e)menu(['wall','window','door','floor','column','sofa','table','tree','family'],el)
 else typePicker(e,el)
 break}
 case 'filters':dialog('Filtros de selección','<div class="list">'+Object.entries(kinds).map(([k,a])=>check(a[0],k,!S.filter.includes(k))).join('')+'</div>',v=>{S.filter=Object.keys(kinds).filter(k=>!v[k]);choose(selected().filter(e=>v[e.k]).map(e=>e.id))});break
 case 'repeat':begin(lastTool);break
 case 'close':if(!window.desktop)return run('closeDoc');replaceDoc(()=>{dirty=false;window.desktop.control('close')});break
 case 'min':case 'max':if(window.desktop)window.desktop.control(k);else if(k==='min')run('home');else if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen();break
 case 'links':{
 const links=D.links||[]
 dialog('Administrar vínculos',links.length?'<div class="list">'+links.map((l,i)=>check(l.name+'　·　'+l.ids.length+' elementos','link'+i,false)).join('')+'</div><p>Seleccione los vínculos que desee retirar del proyecto. Los archivos originales se conservarán.</p>':'Sin modelos vinculados.',links.length?v=>transact(()=>{
 const ids=new Set(links.filter((l,i)=>v['link'+i]).flatMap(l=>l.ids))
 D.items=D.items.filter(e=>!ids.has(e.id)&&!ids.has(e.host))
 D.links=links.filter((l,i)=>!v['link'+i])
 S.cam.base=null
 }):null,'Retirar seleccionados',550)
 break}
 }
}
const plots=sheets({doc:()=>D,S,viewInfo,viewBase,cam,dflt,faces,scales,dialog,modal,transact,input,check,switchView,refresh,props,toast,saveBlob,icon})
const localCopies=JSON.parse($('gabiLocalProjects')?.textContent||'[]')
const query=new URLSearchParams(location.search)
function sample(key){
 const doc=clone(key==='armadura'?armadura:key==='planos'?planos:alumbrado)
 doc.ifcKey=crypto.randomUUID().slice(-12)
 resetDoc(doc,'three')
 if(key==='planos'){S.tab='Vista';switchView(doc.activeView);return}
 if(key==='alumbrado')switchView('mep')
 S.tab=key==='armadura'?'Hormigón':'Analizar'
 top()
}
function restoreCopy(){
 const pick=location.hash==='#219'||query.get('copia')==='219'?0:localCopies.length-1
 const recovered=clone(localCopies[pick])
 recovered.revision=String(recovered.items.length)
 resetDoc(recovered,'three')
 S.cam=cam();refresh()
}
if(localCopies.length){
 restoreCopy()
 window.addEventListener('hashchange',()=>replaceDoc(restoreCopy))
}else if(['alumbrado','armadura','planos'].includes(query.get('ejemplo')))sample(query.get('ejemplo'))
else refresh()
if(['1','demo','bench100','benchpro100','session','office100','engineering'].includes(query.get('agent'))&&!window.gabiTest){
 const benchMode=query.get('agent')==='engineering'?'engineering':officeQA?'office100':query.get('agent')==='session'?'session':query.get('agent')==='benchpro100'||query.get('benchpro100')==='1'?'pro100':(query.get('agent')==='bench100'||query.get('bench100')==='1'?'base100':false)
 setTimeout(()=>openAssistant(D,S,{dialog,modal,transact,choose,refresh,switchView,toast,run,world,canvas,viewBase,saveBlob,arrangeDock,top,resetDoc,agentTurn,agentUndo,getDraft:()=>draft,agentIDS,exportProject,exportCAD,audit:()=>auditResults(D),getDoc:()=>D},true,query.get('agent')==='demo',false,benchMode),350)
}
function dependencies(){return D.items.filter(e=>S.ids.includes(e.id)||S.ids.includes(e.host))}
function translation(e,v){
 if(e.pin)throw Error('El elemento está bloqueado.')
 if(e.host){
 const host=get(D,e.host);e.t+=Math.cos(angle(host))*v[0]+Math.sin(angle(host))*v[1]
 }else{
 for(let p of [e.a,e.b])if(p){p[0]+=v[0];p[1]+=v[1]}
 if(e.poly?.length)for(const p of e.poly){p[0]+=v[0];p[1]+=v[1]}
 }
}
function duplicateBy(list,delta,n=1,asArrayGroup=false){
 return transact(()=>{
 let ids=[],arrGid=asArrayGroup?D.seq+1:null
 for(let i=1;i<=n;i++){
 const linked=new Map(),groups=new Map()
 for(let item of [...list].sort((a,b)=>Number(!!a.host)-Number(!!b.host))){
 let e=add(D,clone(item));e.pin=false;ids.push(e.id);linked.set(item.id,e.id)
 if(arrGid){e.groupId=arrGid;e.groupName='Matriz lineal'}
 else if(item.groupId){
 if(!groups.has(item.groupId))groups.set(item.groupId,e.id)
 e.groupId=groups.get(item.groupId)
 }
 if(e.host&&linked.has(e.host))e.host=linked.get(e.host)
 else translation(e,delta.map(v=>v*i))
 }}
 if(arrGid)for(const orig of list){orig.groupId=arrGid;orig.groupName='Matriz lineal'}
 S.ids=ids
 },asArrayGroup?'Matriz lineal':'Copiar elementos')
}
function rotate(mirror=false){
 if(draft){draft.flip=!draft.flip;draft.rot=(draft.rot||0)+Math.PI/2;S.flip=!S.flip;status('Orientación cambiada.');return}
 if(!cur())return
 let center=cur().a.slice()
 function transform(p){let x=p[0]-center[0],z=p[1]-center[1];return [center[0]- (mirror?x:z),center[1]+(mirror?z:x)]}
 transact(()=>selected().forEach(e=>{
 if(e.pin)throw Error('El elemento está bloqueado.')
 if(e.host){if(!S.ids.includes(e.host)||mirror)e.flip=!e.flip;return}
 e.a=transform(e.a)
 if(e.b)e.b=transform(e.b);else e.rot=mirror?Math.PI-(e.rot||0):(e.rot||0)+Math.PI/2
 }))
}
function zoom(by,x=surface.clientWidth/2,y=surface.clientHeight/2){
 const c=S.cam,z=clamp(c.zoom*by,.06,70),r=z/c.zoom
 c.pan=c.pan.map((p,i)=>p*r+(1-r)*(i?y-surface.clientHeight/2:x-surface.clientWidth/2))
 c.zoom=z;draw()
}
const local=ev=>{let b=surface.getBoundingClientRect();return [ev.clientX-b.left,ev.clientY-b.top]}
function workPlaneY(){
 const level=D.levels[S.level].y
 if(isPlan())return level
 const e=drag?.grip?cur():draft
 if(!e)return level
 if(domain(e.k))return portLevel(D,e,drag?.grip==='b'?1:0)
 if(drag?.grip)return height(D,e)+(e.h||0)
 return level+(e.off||0)
}
function hit(ev){
 const [x,y]=local(ev)
 if(isPlan()){
 const p=map.point(x,y)
 const ids=[...new Set(document.elementsFromPoint(ev.clientX,ev.clientY).map(t=>Number(t.closest('[data-id]')?.dataset.id)).filter(Boolean))]
 return {x,y,ids:filterSelectableIds(D,S,ids,p,map.scale),p}
 }
 const a=world.pick(x-(S.tile?surface.clientWidth/2:0),y,workPlaneY())
 return {...a,x,y,ids:filterSelectableIds(D,S,a.ids,a.hit?[a.hit.x,a.hit.z]:a.p,world.scale)}
}
function snap(h,ev,excludeIds=[]){
 let p=h.p.slice(),best=16/Math.max(5,map.scale),md=kinds[draft?.k]?.[2]
 if(!snapOrigin||Math.hypot(snapOrigin[0]-h.x,snapOrigin[1]-h.y)>3){
  S.snapCycleIdx=0;snapOrigin=[h.x,h.y]
 }
 if(md==='host'||['split','splitGap','trim','trimSingle','trimMulti','offset','mirror'].includes(S.tool)){
  let host=h.ids.map(i=>get(D,i)).find(e=>md==='host'?e.k==='wall':e.b&&kinds[e.k][2]==='line')
  if(!host&&isPlan())for(let e of D.items)if((e.l===S.level||e.k==='grid')&&S.visible(e)&&(md==='host'?e.k==='wall':e.b&&kinds[e.k][2]==='line')){
   let delta=dist(along(e,project(e,p)),p)
   if(delta<best*(S.tool==='offset'?2.4:1)){best=delta;host=e}
  }
  if(host){
   if(!isPlan()&&h.hit){p=[h.hit.x,h.hit.z];h.snapY=h.hit.y}
   h.host=host;h.t=project(host,p)
   if(md==='host'){
    // Snap door/window to wall midpoint when close!
    const midT=len(host)/2
    if(S.snap!=='off'&&S.snapConfig.mid&&!ev.altKey&&Math.abs(h.t-midT)*map.scale<10){h.t=midT;h.snapKind='mid';h.snapLabel='Centro de muro'}
    else{h.snapKind='near';h.snapLabel='En muro'}
    h.t=clamp(h.t,draft.w/2,len(host)-draft.w/2)
   }
   if(S.tool!=='offset')p=along(host,h.t)
  }
  h.p=p;return h
 }
 const moving=drag?.grip?cur():null
 const origin=drag?.grip==='a'?moving?.b:drag?.grip==='b'?moving?.a:point
 const excluded=S.tool==='move'&&point?S.ids:excludeIds
 const res=computeOSnap(D,S,map,p,origin,ev,excluded,{...h,tool:moving?.k||S.tool})
 Object.assign(h,res)
 return h
}
function editTarget(h){
 let e=h.host||get(D,h.ids[0])
 if(!e)return toast('Seleccione un elemento compatible.')
 if(e.pin)return toast('El elemento está bloqueado.')
 if(S.tool==='split'||S.tool==='splitGap'){
 if(!h.host||h.t<=.02||h.t>=len(e)-.02)return toast('Indique un punto interior de la línea.')
 const gap=S.tool==='splitGap'?(S.splitGap||.025)/2:0
 transact(()=>{
 const q1=along(e,Math.max(.02,h.t-gap)),q2=along(e,Math.min(len(e)-.02,h.t+gap)),other=add(D,{...clone(e),a:q2});e.b=q1
 for(let o of D.items.filter(i=>i.host===e.id&&i.t>h.t)){o.host=other.id;o.t-=h.t+gap}
 })
 }else if(S.tool==='paint')transact(()=>e.mat=S.paint)
 else if(S.tool==='linework'){transact(()=>{e.linework??={};e.linework[S.view]=S.lineworkStyle||'Líneas finas'});toast('Estilo de línea aplicado.')}
 else if(!S.refId){S.refId=e.id;S.ids=[e.id];draw();status('Seleccione ahora el elemento que desee modificar.')}
 else{
 let first=get(D,S.refId);if(S.tool!=='trimMulti'){S.refId=null;S.ids=[]}
 if(!first||e===first)return
 if(['join','unjoin','switchJoin','cutGeo'].includes(S.tool)){geometryCommand(S.tool,D,[first,e],S,{dialog,modal,transact,input,check,toast,begin,status,choose,refresh,switchView});return}
 if(S.tool==='match')return transact(()=>{if(e.k!==first.k)throw Error('Las categorías deben coincidir.');for(let k of ['type','mat','w','h','off'])e[k]=first[k]})
 if(!first.b||!e.b)return toast('Seleccione dos elementos lineales.')
 let A=angle(first),B=angle(e),x=e.a[0]-first.a[0],z=e.a[1]-first.a[1],sin=Math.sin(A),cos=Math.cos(A)
 if(S.tool==='align'){
 let off=sin*x-cos*z
 transact(()=>{translation(e,[-sin*off,cos*off]);e.b=along(first,(e.a[0]-first.a[0])*cos+(e.a[1]-first.a[1])*sin+len(e))})
 }else if(S.tool==='trimSingle'||S.tool==='trimMulti'){
 const pt=intersectLines(first.a,first.b,e.a,e.b)
 if(!pt)return toast('Las líneas son paralelas.')
 transact(()=>{if(e.pin)throw Error('Elemento bloqueado.');e[dist(e.a,pt)<dist(e.b,pt)?'a':'b']=pt.slice()})
 }else{
 let det=Math.sin(B-A);if(Math.abs(det)<.001)return toast('Las líneas son paralelas.')
 let p=along(first,(x*Math.sin(B)-z*Math.cos(B))/det)
 transact(()=>{for(let a of [first,e]){if(a.pin)throw Error('Elemento bloqueado.');a[dist(a.a,p)<dist(a.b,p)?'a':'b']=p.slice()}})
 }
 }
}
function place(h){
 let p=h.p,k=S.tool,md=kinds[k]?.[2]
 if(k.startsWith('pickMod_')){
  const act=k.slice(8),target=h.host||get(D,h.ids[0])
  if(!target)return toast('Haga clic sobre un elemento del modelo.')
  cancel();choose([target.id]);return run(act)
 }
 if(['rebar','rebarArea','cover'].includes(k)){
 const host=h.ids.map(i=>get(D,i)).find(acceptsBars)
 if(!host)return toast('Elija un elemento de hormigón. Puede cambiar su material en Propiedades.')
 cancel();choose([host.id]);return run(k)
 }
 if(k==='demolish')return demolish([get(D,h.ids[0])])
 if(tagTools.includes(k))return tagItem(k,h)
 if(['curtain','mullion','parallel','parallelC','convertFlex','sizing'].includes(k)){
 const e=h.ids.map(i=>get(D,i)).find(e=>compatible(k,e))
 if(!e)return toast('Seleccione un tramo compatible con la herramienta.')
 cancel();choose([e.id]);return subtool(k,e)
 }
 if(k==='hostWall'){
  const host=h.ids.map(i=>get(D,i)).find(e=>e?.k==='wall')
  if(!host)return toast('Seleccione un muro anfitrión.')
  cancel();choose([host.id]);return hostWallDialog(D,host,S,{dialog,transact,input,check,choose,toast})
 }
 if(k==='splitFace'){
  const target=h.ids.map(i=>get(D,i)).find(e=>['wall','floor','roof'].includes(e?.k))
  if(!target)return toast('Seleccione un muro, suelo o cubierta.')
  cancel();choose([target.id]);return splitFaceDialog(D,target,S,{dialog,transact,input,toast})
 }
 if(Object.hasOwn(cutTypes,k)){
  const target=h.ids.map(i=>get(D,i)).find(e=>['beam','column','brace','plate','truss','wall'].includes(e?.k))
  if(!target)return toast('Seleccione una viga, pilar o pletina compatible.')
  cancel();choose([target.id]);return steelCutDialog(k,D,target,{dialog,transact,input,toast})
 }
 if(k==='designPick'){
  const target=get(D,h.ids[0])
  if(!target?.designOption)return toast('Ese elemento pertenece al Modelo principal.')
  cancel();transact(()=>{ensureDesignOptions(D).active=target.designOption});toast('Opción activa: '+target.designOption);return
 }
 if(['split','splitGap','paint','match','align','trim','trimSingle','trimMulti','linework','join','unjoin','switchJoin','cutGeo'].includes(k))return editTarget(h)
 if(draft&&['pickLine','pickWall','pickFace'].includes(S.drawMode)){
  const ref=get(D,h.ids[0])
  if(!ref?.b)return toast('Haga clic sobre una línea o muro existente.')
  transact(()=>{add(D,{...draft,a:ref.a.slice(),b:ref.b.slice()})});return
 }
 if(md==='host'){
 if(!h.host)return toast('Seleccione un muro con espacio suficiente.')
 transact(()=>add(D,{...draft,host:h.host.id,a:p,t:h.t,l:h.host.l}));return
 }
 if((!point||md==='point')&&draft&&S.connect&&domain(k))connectAt(draft,p)
 if(md==='point'){
 let item={...draft,a:p}
 if(k==='text')return ask('Texto','Contenido','Texto',v=>transact(()=>add(D,{...item,label:v})))
 transact(()=>add(D,item));return
 }
 if(k==='offset'){
  const ref=h.host||h.ids?.map(i=>get(D,i)).find(e=>e?.b&&kinds[e.k][2]==='line')
  if(!ref)return toast('Haga clic junto a un muro, viga, tubería o línea para desfasar.')
  const side=offsetSide(ref,p),distM=Math.max(.05,Number(S.offsetDist)||1)
  const {a:oa,b:ob}=computeOffsetSegment(ref,side,distM)
  transact(()=>{
   if(S.modifyCopy){
    const copy=add(D,{...clone(ref),a:oa,b:ob,pin:false});delete copy.groupId;delete copy.groupName;S.ids=[copy.id]
   }else{
    if(ref.pin)throw Error('El elemento está bloqueado.')
    ref.a=oa;ref.b=ob;S.ids=[ref.id]
   }
  },'Desfase '+S.format(distM)+' '+S.unit)
  return
 }
 if(k==='mirror'){
  const ref=h.host||h.ids?.map(i=>get(D,i)).find(e=>e?.b&&kinds[e.k][2]==='line')
  if(!ref)return toast('Seleccione un muro, rejilla o línea como eje de simetría.')
  const list=dependencies()
  cancel(false)
  transact(()=>{S.ids=applyMirror(D,list,ref.a,ref.b,!!S.modifyCopy,add,clone)},'Reflejar eje (MM)')
  return
 }
 if(k==='rotate'){
  const piv=S.pivot||selectionCentroid(D,S.ids)
  if(!point){point=p.slice();status();overlay();return}
  const a0=Math.atan2(point[1]-piv[1],point[0]-piv[0]),a1=Math.atan2(p[1]-piv[1],p[0]-piv[0])
  const rad=a1-a0,list=dependencies()
  typed='';point=null;cancel(false)
  transact(()=>{
   if(S.rotateCopy){
    const hostMap=new Map(),ordered=[...list].sort((a,b)=>Number(!!a.host)-Number(!!b.host)),batch=[]
    for(const orig of ordered){
     const c=add(D,clone(orig));c.pin=false;hostMap.set(orig.id,c.id);batch.push(c)
     if(c.host&&hostMap.has(c.host))c.host=hostMap.get(c.host)
    }
    applyRotation(D,batch,piv,rad);S.ids=batch.map(x=>x.id)
   }else applyRotation(D,list,piv,rad)
  },'Rotar '+num(rad*180/Math.PI,1)+'°')
  return
 }
 if(!point){point=p.slice();chainStart=p.slice();status();overlay();return}
 let a=point.slice(),b=p.slice()
 if(dist(a,b)<.01)return
 if((S.rect||md==='rect')&&(Math.abs(a[0]-b[0])<.01||Math.abs(a[1]-b[1])<.01))return toast('El contorno necesita anchura y fondo.')
 typed='';point=null
 if(k==='mirrorLine'){
  const list=dependencies();cancel(false)
  transact(()=>{S.ids=applyMirror(D,list,a,b,!!S.modifyCopy,add,clone)},'Reflejar eje dibujado (DM)')
  return
 }
 if(k==='drawSection'){
  const numSec=Object.values(D.views).filter(v=>v.base==='section').length+2
  const vk='v'+(D.seq+1)
  transact(()=>{
   D.seq++
   D.views[vk]={base:'section',name:'Sección '+numSec,cutA:a.slice(),cutB:b.slice(),farClip:14,flip:false}
  },'Crear sección '+numSec)
  cancel();toast('Sección '+numSec+' creada. Doble clic en la cabeza de sección azul o en el Navegador para abrirla.')
  refresh();return
 }
 if(k==='beamSys')return beamSystem(a,b)
 if(k==='ruler'){toast('Distancia　'+S.format(dist(a,b))+' '+S.unit);overlay();return}
 if(['move','copy'].includes(k)){
 let delta=[b[0]-a[0],b[1]-a[1]]
 const list=dependencies()
 cancel(false)
 if(k==='move')transact(()=>selected().filter(e=>!S.ids.includes(e.host)).forEach(e=>translation(e,delta)),'Mover elementos')
 else duplicateBy(list,delta)
 return
 }
 const segment=(a,b)=>{
 const e={...draft,a:a.slice(),b:b.slice()}
 if(k==='wall'&&S.justify?.startsWith('Cara')){
 let offset=e.w*.5*(S.justify==='Cara exterior'?1:-1)
 let A=along(e,0,offset),B=along(e,len(e),offset);e.a=A;e.b=B
 }
 if(k==='wall'&&S.depth){delete e.topLevel;delete e.topOffset;e.off=-e.h}
 // Coordinates are final at placement. Re-snapping in metres here would
 // silently change typed lengths, face offsets and the next chain origin.
 if(k==='wall'&&!S.autoJoin)e.allowJoin=false
 // Smart MEP Auto-Connect (endpoints, mid-span T-junctions, equipment terminals + automatic Elbow/Tee!)
 if(S.connect&&domain(k)){
  connectAt(e,e.a,'a');connectAt(e,e.b,'b')
 }
 const created=add(D,e)
 if(S.connect&&['duct','pipe','tray','conduit'].includes(k))addJoints([created])
 }
 if(k==='pathTravel'){
  const res=computePathOfTravel(D,S.level,a,b)
  return transact(()=>{
   const e=add(D,make('pathTravel',S.level,{a,b,pathPts:res.pts,pathDistance:res.distance,label:`${num(res.distance,1)} m (${num(res.seconds,1)} s)`}))
   S.ids=[e.id];toast(`Camino del recorrido: ${num(res.distance,2)} m · Tiempo estimado: ${num(res.seconds,1)} s.`)
  })
 }
 if(k==='callout'){
  const numId=Object.values(D.views).filter(v=>v.callout).length+1
  const vk='v'+(D.seq+1)
  return transact(()=>{
   D.seq++
   D.views[vk]={base:'p'+S.level,name:`Llamada ${numId} · ${D.levels[S.level].name}`,callout:true,scale:'1 : 20'}
   const e=add(D,make('callout',S.level,{a,b,calloutNum:String(numId),targetView:vk,label:'Llamada '+numId}))
   S.ids=[e.id];toast(`Llamada ${numId} creada. Haz doble clic en el Navegador de proyectos para abrirla.`)
  })
 }
 if(k==='room')return ask(draft.type,'Nombre',draft.type+' '+(D.items.filter(i=>i.k==='room').length+1),v=>transact(()=>add(D,{...draft,a,b,label:v})))
 if(md==='line'&&S.chain&&!S.rect&&S.drawMode==='straight'&&!['dim','grid','ref','truss','stairs','ramp','angular','radial','diameter','arc','slope','siteLabel','matchline'].includes(k))point=b.slice()
 const chainCreated=transact(()=>{
 if(S.rect&&md==='line'){const arr=[a,[b[0],a[1]],b,[a[0],b[1]]];arr.forEach((v,i)=>segment(v,arr[(i+1)%4]))}
 else if(md==='line'&&['polyIn','polyOut','circle'].includes(S.drawMode)){
  const sides=S.drawMode==='circle'?24:6,pts=drawPolygonPoints(a,b,sides,S.drawMode==='polyOut')
  pts.forEach((v,i)=>segment(v,pts[(i+1)%pts.length]))
 }else if(md==='line'&&['arcStart','arcCenter','arcTangent','arcFillet'].includes(S.drawMode)){
  if(k==='wall'){
   const e=add(D,{...draft,a:a.slice(),b:b.slice(),curve:{type:'arc',bulge:.28,segs:28}})
   S.ids=[e.id]
  }else{
   const pts=drawArcPoints(a,b,.25,12)
   for(let i=0;i<pts.length-1;i++)segment(pts[i],pts[i+1])
  }
 }else if(md==='line'&&['ellipse','spline'].includes(S.drawMode)){
  if(k==='wall'&&S.drawMode==='spline'){
   const dx=b[0]-a[0],dz=b[1]-a[1],nx=-dz,nz=dx
   const ctrlPts=[a.slice(),[a[0]+dx*.33+nx*.26,a[1]+dz*.33+nz*.26],[a[0]+dx*.67-nx*.18,a[1]+dz*.67-nz*.18],b.slice()]
   const e=add(D,{...draft,a:a.slice(),b:b.slice(),curve:{type:'nurbs',ctrlPts,weights:[1,1.2,1.2,1],degree:3,segs:32}})
   S.ids=[e.id]
  }else{
   const pts=drawEllipsePoints(a,b,20,S.drawMode==='spline')
   for(let i=0;i<pts.length-1;i++)segment(pts[i],pts[i+1])
  }
 }else segment(a,b)
 if(k==='grid')draft.label=String(1+D.items.filter(e=>e.k==='grid').length)
 })
 if(!chainCreated&&point){point=a;overlay()}
}
function pickId(id,ev){
 if(S.hoverChain?.length&&S.hoverChain.includes(id)){
  const chain=S.hoverChain.slice();S.hoverChain=null
  return choose(ev.ctrlKey?[...new Set([...S.ids,...chain])]:chain)
 }
 S.hoverChain=null
 const g=get(D,id)?.groupId
 const clicked=g&&!ev.altKey?D.items.filter(e=>e.groupId===g).map(e=>e.id):[id]
 let ids=ev.ctrlKey?[...new Set([...S.ids,...clicked])]:ev.shiftKey?S.ids.filter(i=>!clicked.includes(i)):clicked
 choose(ids.filter(Boolean))
}
surface.addEventListener('pointerdown',ev=>{
 if(isSpecial()||ev.target.closest('#cube,#nav,#aiFab,#special,#vscroll,#tile,#sketchBar,#femLegend,[data-length],[data-flip],[data-witness],[data-sketchadd],[data-openview]')||ev.button===2)return
 if(!popup.hidden){hide('popup');return}
 if(document.activeElement?.matches('input,textarea,select'))document.activeElement.blur()
 const [x,y]=local(ev)
 const skv=ev.target.closest('[data-sketchv]')
 if(skv&&S.sketch&&ev.button===0){
  drag={x,y,sketchIdx:+skv.dataset.sketchv,btn:0}
  surface.setPointerCapture(ev.pointerId);ev.preventDefault();return
 }
 const sbFace=ev.target.closest('[data-sbface]')
 if(sbFace&&S.section&&S.sectionBox&&ev.button===0){
  drag={x,y,sbFace:sbFace.dataset.sbface,sbStart:S.sectionBox[sbFace.dataset.sbface],btn:0}
  surface.setPointerCapture(ev.pointerId);ev.preventDefault();return
 }
 const gripEl=ev.target.closest('[data-grip]')
 if(gripEl&&ev.button===0){
  const gKey=gripEl.dataset.grip,selEl=cur()
  const joinedEnds=(gKey==='a'||gKey==='b')&&selEl?.k==='wall'&&!ev.altKey?findJoinedWallEnds(D,selEl,gKey):[]
  drag={x,y,grip:gKey,joinedEnds,btn:0,startP:isPlan()?map.point(x,y):hit(ev).p}
  surface.setPointerCapture(ev.pointerId);ev.preventDefault();return
 }
 const tagEl=ev.target.closest('[data-tagdrag]')
 if(tagEl&&isPlan()&&!S.tool&&ev.button===0){
  const te=get(D,+tagEl.dataset.tagdrag)
  if(te?.tags?.[S.view]){
   const cx=te.b?(te.a[0]+te.b[0])/2:te.a[0],cz=te.b?(te.a[1]+te.b[1])/2:te.a[1]
   drag={x,y,tagId:te.id,cx,cz,btn:0}
   surface.setPointerCapture(ev.pointerId);ev.preventDefault();return
  }
 }
 let directMove=false,startP=null
 if(isPlan()&&!mode&&!S.tool&&ev.button===0&&!ev.ctrlKey&&!ev.shiftKey&&S.selToggles?.drag!==false&&S.ids.length){
  const h=hit(ev)
  if(h.ids.some(id=>S.ids.includes(id))&&!selected().some(e=>e.pin)){
   const anchors=selected().flatMap(e=>e.poly?.length?e.poly:[e.a,e.b].filter(Boolean))
   const nearest=anchors.sort((a,b)=>dist(a,h.p)-dist(b,h.p))[0]
   directMove=true;startP=nearest&&dist(nearest,h.p)*map.scale<=12?nearest.slice():h.p.slice()
  }
 }
 drag={x,y,pan:S.cam.pan.slice(),yaw:S.cam.yaw,tilt:S.cam.tilt,btn:ev.button,directMove,startP}
 surface.setPointerCapture(ev.pointerId);ev.preventDefault()
})
let raf=0
surface.addEventListener('pointermove',ev=>{
 if(drag){
 let [x,y]=local(ev),dx=x-drag.x,dy=y-drag.y
 if(!drag.moved&&Math.hypot(dx,dy)<(S.tool&&drag.btn===0?8:4))return
 if(S.tool&&!mode&&drag.btn===0&&!drag.grip&&drag.sketchIdx==null&&!drag.sbFace){
  hover=snap(hit(ev),ev);overlay();return
 }
 drag.moved=true
 if(drag.sketchIdx!=null&&S.sketch){
  const h=snap(hit(ev),ev)
  S.sketch.pts[drag.sketchIdx]=h.p.slice()
 overlay();return
 }
 if(drag.sbFace&&S.sectionBox){
  const axis=drag.sbFace,isY=axis.endsWith('Y'),delta=(isY?-dy:dx)/Math.max(12,map.scale||25)
  S.sectionBox[axis]=+(drag.sbStart+delta).toFixed(2)
  if(axis==='maxY')S.cutY=S.sectionBox.maxY
  if(!raf)raf=requestAnimationFrame(()=>{raf=0;draw(true);props()})
  return
 }
 if(drag.tagId){
  const wp=map.point(x,y),te=get(D,drag.tagId)
  if(te?.tags?.[S.view]){
   drag.tagPos=[+(wp[0]-drag.cx).toFixed(2),+(wp[1]-drag.cz).toFixed(2)]
   te.tags[S.view].dx=drag.tagPos[0];te.tags[S.view].dz=drag.tagPos[1];te.tags[S.view].leader=true;te.tags[S.view].customPos=true
   if(!raf)raf=requestAnimationFrame(()=>{raf=0;draw()})
  }
  return
 }
 if(drag.grip){
  const e=cur()
  const exIds=[e?.id,...(drag.joinedEnds||[]).map(j=>j.e.id)].filter(Boolean)
  const h=snap(hit(ev),ev,exIds)
  drag.snapHover=h
  if(drag.grip==='pivot'){S.pivot=h.p.slice();overlay();return}
  if(drag.grip==='host'&&e?.host){
   const host=get(D,e.host),t=clamp(project(host,h.p),e.w/2,len(host)-e.w/2)
   drag.previewT=t;drag.previewPt=along(host,t)
  }else drag.previewPt=h.p.slice()
 overlay();return
 }
 if(drag.directMove&&drag.startP){
  const h=snap(hit(ev),ev,S.ids);drag.snapHover=h
  drag.delta=[h.p[0]-drag.startP[0],h.p[1]-drag.startP[1]]
 overlay();return
 }
 if(!S.lock&&['three','mep'].includes(viewBase())&&(mode==='orbit'||drag.btn===1&&ev.shiftKey||!mode&&drag.btn===0&&!S.tool)){
 S.cam.yaw=drag.yaw-dx*.009;S.cam.tilt=clamp(drag.tilt+dy*.008,.005,1.569)
 }else if(isPlan()&&!mode&&!S.tool&&drag.btn===0){drag.box=true;drag.u=x;drag.v=y;overlay();return}
 else S.cam.pan=[drag.pan[0]+dx,drag.pan[1]+dy]
 if(!raf)raf=requestAnimationFrame(()=>{raf=0;draw()})
 return
 }
 if(ev.target.closest('#cube,#nav,#aiFab,#special,#tile,#vscroll')||isSpecial()||modal.open)return
 const h=hit(ev);hover=(S.tool||S.sketch)?snap(h,ev):h
 const cr=$('coordsReadout')
 if(cr&&hover?.p){
  const badge=hover.snapLabel&&hover.snapKind!=='grid'?' · '+hover.snapLabel:''
  cr.textContent=`X: ${S.format(hover.p[0])}  Y: ${S.format(hover.p[1])} ${S.unit}${badge}`
 }
 let id=h.ids[0]||0
 if(draft&&!['door','window','opening'].includes(draft.k))id=0
 if(S.hover!==id){
 S.hover=id;S.hoverChain=null
 if(!S.tool){const e=get(D,id);status(e?kinds[e.k][0]+' : '+e.type+' : '+id+(e.k==='wall'?' (TAB = cadena de muros)':''):'')}
 draw()
 }else if(S.tool||(S.sketch&&!S.sketch.closed&&!ev.target.closest('[data-sketchadd],[data-sketchv]')))overlay()
})
surface.addEventListener('pointerleave',()=>{if(!drag){hover=null;snapOrigin=null;if(S.hover){S.hover=0;draw();status()}else if(S.tool||S.sketch)overlay()}})
surface.addEventListener('pointerup',ev=>{
 if(isSpecial()){drag=null;return}
 if(!drag)return
 const d=drag;drag=null
 if(surface.hasPointerCapture(ev.pointerId))surface.releasePointerCapture(ev.pointerId)
 if(d.sketchIdx!=null){overlay();return}
 if(d.sbFace){draw(true);props();return}
 if(d.tagId){
  if(d.moved&&d.tagPos){
   const te=get(D,d.tagId)
   if(te?.tags?.[S.view])transact(()=>{te.tags[S.view].dx=d.tagPos[0];te.tags[S.view].dz=d.tagPos[1];te.tags[S.view].leader=true;te.tags[S.view].customPos=true},'Mover directriz de etiqueta')
  }else pickId(d.tagId,ev)
  return
 }
 if(d.grip){
  snapOrigin=null;S.snapCycleIdx=0
  if(d.grip==='pivot'){overlay();return}
  const e=cur()
  if(d.moved&&e&&d.previewPt){
   transact(()=>{
    if(e.pin)throw Error('El elemento está bloqueado.')
    if(d.grip==='a')e.a=d.previewPt.slice()
    else if(d.grip==='b')e.b=d.previewPt.slice()
    else if(d.grip==='host'&&d.previewT!=null)e.t=d.previewT
    else if(d.grip==='pt')e.a=d.previewPt.slice()
    // Keep Wall Joins: drag connected partner wall corners together smoothly!
    if((d.grip==='a'||d.grip==='b')&&d.joinedEnds?.length){
     for(const j of d.joinedEnds){
      const pe=get(D,j.e.id)
      if(pe&&!pe.pin)pe[j.end]=d.previewPt.slice()
     }
    }
    else if(d.grip.startsWith('rect:')){
     const idx=+d.grip.slice(5)
     if(idx===0){e.a=d.previewPt.slice()}
     else if(idx===1){e.b[0]=d.previewPt[0];e.a[1]=d.previewPt[1]}
     else if(idx===2){e.b=d.previewPt.slice()}
     else if(idx===3){e.a[0]=d.previewPt[0];e.b[1]=d.previewPt[1]}
    }else if(d.grip.startsWith('poly:')&&e.poly){
     const idx=+d.grip.slice(5);e.poly[idx]=d.previewPt.slice()
     const xs=e.poly.map(p=>p[0]),zs=e.poly.map(p=>p[1])
     e.a=[Math.min(...xs),Math.min(...zs)];e.b=[Math.max(...xs),Math.max(...zs)]
    }
   },'Estirar elemento')
  }
  return
 }
 if(d.directMove&&d.moved&&d.delta){
  transact(()=>selected().filter(e=>!S.ids.includes(e.host)).forEach(e=>translation(e,d.delta)),'Arrastrar selección')
  return
 }
 if(d.box){
 const rawIds=D.items.filter(e=>{
 if(e.l!==S.level||!S.visible(e))return false
 let p=map.screen(e.a),q=map.screen(e.b||e.a)
 return [0,1].every(i=>{let a=i?d.y:d.x,b=i?d.v:d.u;return d.x<d.u?Math.min(p[i],q[i])>=Math.min(a,b)&&Math.max(p[i],q[i])<=Math.max(a,b):Math.max(p[i],q[i])>=Math.min(a,b)&&Math.min(p[i],q[i])<=Math.max(a,b)})
 }).map(e=>e.id)
 choose(filterSelectableIds(D,S,rawIds,null,map.scale));return
 }
 if(d.moved||d.btn!==0||mode)return
 const h=hit(ev)
 if(S.tool){
  hover=snap(h,ev)
  if(hover.outsidePlane&&!hover.targetEl)return toast('La vista no corta el plano de trabajo. Gira la vista o selecciona un vértice.')
  place(hover);S.snapCycleIdx=0;snapOrigin=null
  if(['snapEnd','snapMid','snapInter','snapPerp','snapCenter','snapQuad','snapNear'].includes(S.snap))S.snap='auto'
 }
 else if(S.sketch&&!S.sketch.closed){
  const sp=snap(h,ev).p
  if(S.sketch.pts.length>=3&&dist(sp,S.sketch.pts[0])<12/map.scale){S.sketch.closed=true;overlay()}
  else{S.sketch.pts.push(sp.slice());overlay()}
 }
 else pickId(h.ids.includes(S.hover)?S.hover:h.ids[0],ev)
})
surface.onpointercancel=()=>drag=null
surface.onwheel=ev=>{if(!isSpecial()){ev.preventDefault();zoom(ev.deltaY<0?1.13:1/1.13,...local(ev))}}
surface.oncontextmenu=ev=>{
 ev.preventDefault();if(isSpecial())return
 const skv=ev.target.closest('[data-sketchv]')
 if(skv&&S.sketch){
  const idx=+skv.dataset.sketchv
  if(S.sketch.pts.length>3){S.sketch.pts.splice(idx,1);overlay();toast('Vértice eliminado.')}
  else toast('Un contorno cerrado necesita al menos 3 vértices.')
  return
 }
 if(ev.target.closest('#cube')){
  return menu([
   [(S.perspective?'      ':'✓   ')+'Ortogonal',()=>{S.perspective=false;refresh()}],
   [(S.perspective?'✓   ':'      ')+'Perspectiva',()=>{S.perspective=true;refresh()}],
   null,
   ['Ir a Inicio (Home)',()=>{S.cam=S.homeCam?clone(S.homeCam):cam();draw()}],
   ['Definir vista actual como Inicio',()=>{S.homeCam={yaw:S.cam.yaw,tilt:S.cam.tilt,zoom:S.cam.zoom,pan:S.cam.pan.slice()};toast('Vista actual guardada como Inicio del ViewCube.')}],
   null,
   ['Orientar a vista → Planta Nivel 1',()=>switchView('p0')],
   ['Orientar a vista → Alzado Sur',()=>switchView('south')],
   ['Orientar a vista → Sección 1',()=>switchView('section')]
  ],null,ev.clientX,ev.clientY)
 }
 let id=hit(ev).ids[0];if(!S.tool&&id&&!S.ids.includes(id))choose([id])
 menu(S.tool?['cancel','finish','snapSet']:cur()?['type','similar','same',null,'move','copy','rotate','mirror',cur().groupId?'ungroup':'group','delete',null,'hide','isolate','reset']:['repeat','fit','three','plan','visibility','reset'],null,ev.clientX,ev.clientY)
}
surface.ondblclick=ev=>{
 const ov=ev.target.closest('[data-openview]')
 if(ov){switchView(ov.dataset.openview);return}
 if(ev.target.closest('#cube')){S.cam=cam();draw()}
 else if(cur()&&!S.tool&&!isSpecial())settings('type')
}
surface.onauxclick=ev=>{if(ev.button===1&&ev.detail===2)run('fit')}
function adjustSize(){
 if(!isSpecial())draw(true)
}
new ResizeObserver(adjustSize).observe(surface)
window.onresize=()=>{hide('popup');top();adjustSize()}
for(let id of ['splitX','splitY']){
 $(id).onpointerdown=ev=>{
 const el=$(id);el.setPointerCapture(ev.pointerId)
 el.onpointermove=e=>{let b=$('dock').getBoundingClientRect()
 if(id==='splitY'&&document.body.classList.contains('stackedDock')){document.documentElement.style.setProperty('--split',clamp((e.clientY-b.top)/b.height*100,20,80)+'%');return}
 document.documentElement.style.setProperty(id==='splitX'?(document.body.classList.contains('stackedDock')?'--leftWidth':'--dock'):'--right',clamp(id==='splitX'?e.clientX:innerWidth-e.clientX,155,innerWidth*.38)+'px')}
 el.onpointerup=()=>el.onpointermove=null
 }
}
document.addEventListener('pointerdown',ev=>{
 clearTimeout(tipTimer);hide('hint')
 if(!ev.target.closest('#popup'))hide('popup')
},true)
document.addEventListener('click',ev=>{
 const fold=ev.target.closest('[data-fold]')
 if(fold){
  popup.className='panelMenu';html('popup',expandPanel(Number(fold.dataset.fold)));hide('popup',false);positionMenu(fold);return
 }
 const el=ev.target.closest('[data-sketchadd],[data-seltoggle],[data-flip],[data-witness],[data-gp],[data-asm],[data-dlrender],[data-group],[data-family],[data-dismiss],[data-c],[data-menu],[data-view],[data-close],[data-tab],[data-drop],[data-branch],[data-length],[data-face],[data-row],#tile')
 if(!el)return
 let a=el.dataset
 if(ev.target.tagName==='INPUT')return
 if(a.sketchadd!=null&&S.sketch){
  const idx=+a.sketchadd,pts=S.sketch.pts,p1=pts[idx],p2=pts[(idx+1)%pts.length]
  pts.splice(idx+1,0,[(p1[0]+p2[0])/2,(p1[1]+p2[1])/2])
 overlay();return
 }
 if(a.seltoggle){
  S.selToggles[a.seltoggle]=!S.selToggles[a.seltoggle]
  shell();toast((S.selToggles[a.seltoggle]?'Activado: ':'Bloqueado: ')+el.getAttribute('aria-label'))
  return
 }
 if(a.flip&&cur()){
  const e=cur()
  transact(()=>{
   if(e.pin)throw Error('El elemento está bloqueado.')
   if(a.flip==='wall'&&e.k==='wall'){
    const L=len(e),tmp=e.a.slice();e.a=e.b.slice();e.b=tmp
    if(e.layers)e.layers.reverse()
    for(const o of D.items.filter(i=>i.host===e.id)){o.t=L-o.t;o.flip=!o.flip}
   }else if(a.flip==='hand')e.flip=!e.flip
   else if(a.flip==='face')e.flipFace=!e.flipFace
  },a.flip==='wall'?'Voltear muro':'Voltear orientación')
  return
 }
 if(a.witness!=null&&cur()){
  const w=lastWitness.find(x=>String(x.idx)===String(a.witness))
  if(!w)return
  return ask('Cota temporal de referencia','Distancia ('+S.unit+')',w.label,raw=>{
   const n=parse(raw)/factor()
   if(!Number.isFinite(n)||n<=0)throw Error('Indique una distancia positiva.')
   transact(()=>w.apply(n),'Cota temporal')
  })
 }
 if(a.gp)return linkGlobalParam(a.gp)
 if(a.asm){const asm=(D.assemblies||[]).find(x=>x.id===+a.asm);if(asm)choose(asm.ids);return}
 if(a.dlrender!=null){const r=(D.renders||[])[+a.dlrender];if(r){const aEl=document.createElement('a');aEl.href=r.url;aEl.download=r.name+'.png';aEl.click()};return}
 if(a.group)return selectGroup(+a.group)
 if('family' in a){let f=D.families[+a.family];begin(f.k,f);return}
 if('dismiss'in a)return modal.close()
 if(a.menu){hide('popup');return menuFns[+a.menu]?.()}
 if(a.close)return closeView(a.close)
 if(a.view)return switchView(a.view)
 if(a.tab){hide('popup');S.tab=a.tab;S.collapse=false;top();return}
 if(a.drop)return drop(a.drop,el)
 if(a.branch){closed.has(a.branch)?closed.delete(a.branch):closed.add(a.branch);treeContent();return}
 if(a.face){
  if(a.face==='home'){S.cam=S.homeCam?clone(S.homeCam):cam();draw();return}
  const t=viewCubeTargets[a.face]||faces[a.face]
  if(t){S.cam=cam(...t);draw()}
  return
 }
 if(a.row){choose(a.members?a.members.split(',').map(Number):[+a.row]);return}
 if(el.id==='tile'){S.tile=false;switchView('p'+S.level);return}
 if(a.length)return ask('Cota temporal','Longitud ('+S.unit+')',S.format(len(cur())),v=>setField('length',v))
 if(a.c){ev.preventDefault();run(a.c,el)}
})
document.addEventListener('dblclick',ev=>{
 const leaf=ev.target.closest('[data-leaf]'),tab=ev.target.closest('[data-tab]')
 if(leaf)switchView(leaf.dataset.leaf)
 if(tab)run('collapse')
 let row=ev.target.closest('[data-row]')
 if(row){let e=get(D,+row.dataset.row);switchView('p'+e.l);choose([e.id])}
})
$('special').addEventListener('click',ev=>{
 const key=ev.target.closest('[data-sortcol]')?.dataset.sortcol
 if(!key)return
 const c=currentTable().c,view=S.view
 transact(()=>D.views[view]={...D.views[view],schedule:{...c,sort:key,desc:c.sort===key?!c.desc:false}})
})
$('browser').oncontextmenu=ev=>{
 let leaf=ev.target.closest('[data-leaf]');if(!leaf)return;ev.preventDefault()
 let key=leaf.dataset.leaf,placed=sheetOf(D,key),isSheet=viewBase(key)==='sheet'
 const entries=[['Abrir',()=>switchView(key)],[isSheet?'Duplicar con cuadro de rotulación':'Duplicar vista',()=>{switchView(key);run('duplicate')}],['Cambiar nombre...',()=>ask('Cambiar nombre','Nombre',isSheet?D.views[key].layout.title:viewInfo(key).name,v=>rename(key,v))]]
 if(placed)entries.push(['Abrir plano · '+viewInfo(placed).name,()=>switchView(placed)])
 menu(entries,null,ev.clientX,ev.clientY)
}
document.addEventListener('toggle',ev=>{let k=ev.target.dataset?.propgroup;if(k){ev.target.open?closed.delete(k):closed.add(k)}},true)
document.addEventListener('input',ev=>{
 if(ev.target.id==='query'){treeFilter=ev.target.value;treeContent()}
 if(ev.target.dataset.field){const b=$('properties').querySelector('[data-c=apply]');if(b)b.disabled=false}
})
document.addEventListener('change',ev=>{
 const t=ev.target,{field,opt,notes,draft:key}=t.dataset,value=t.type==='checkbox'?t.checked:t.value
 if(field)return setField(field,value)
 if(key&&draft){if(draft.layers&&key===(draft.k==='wall'?'w':'h'))return run('editAssembly');if(key==='top')return setField('top',value);if(key==='h'){delete draft.topLevel;delete draft.topOffset}if(key==='system'){draft.system=value;props();return}
 const n=parse(value)
 if(n>0&&n<1e4){
 if(['pipe','flexPipe','conduit','flex','pipePlace'].includes(draft.k)&&['w','h'].includes(key)){draft.off+=(draft.h-n)/2;draft.h=draft.w=n}
 else draft[key]=key==='bays'?clamp(Math.round(n),1,100):n
 }
 top();props();return
 }
 if(notes||t.dataset.mark||t.dataset.schedtype)return transact(()=>{const e=get(D,Number(notes||t.dataset.mark||t.dataset.schedtype));if(e.pin)throw Error('El elemento está fijado.');e[notes?'notes':t.dataset.mark?'mark':'type']=value},'Editar tabla')
 if(opt==='selectFilter')return choose(selected().filter(e=>kinds[e.k][0]===value).map(e=>e.id))
 if(opt==='activeWorkset'){transact(()=>{ensureWorksharing(D).active=value});return}
 if(opt==='designOption'){transact(()=>{ensureDesignOptions(D).active=value});return}
 if(opt==='offsetDist'){const n=parse(value);if(n>0&&n<500)S.offsetDist=n;top();return}
 if(opt==='level'){
 S.level=D.levels.findIndex(l=>l.name===value)
 if(draft)draft.l=S.level
 if(isPlan())switchView('p'+S.level);else refresh()
 }else if(opt)S[opt]=value
})
document.addEventListener('pointerover',ev=>{
 let el=ev.target.closest('[data-c]');if(!el||modal.open)return
 const c=commands[el.dataset.c];if(!c)return
 clearTimeout(tipTimer)
 tipTimer=setTimeout(()=>{
 if(!el.isConnected||!el.matches(':hover'))return
 let b=el.getBoundingClientRect()
 html('hint',`<b>${esc(S.classic?(S.en?labels[c.key]||tr(c.name):c.name):label27(c.key,S.en))}${c.short?' ('+c.short+')':''}</b>${descriptions[c.key]?'<p>'+esc(descriptions[c.key])+'</p>':''}${el.disabled?'<p>No disponible en esta versión o vista.</p>':''}<div>Pulse F1 para obtener más ayuda</div>`)
 hide('hint',false);$('hint').style.left=Math.min(innerWidth-$('hint').offsetWidth-6,b.left)+'px';$('hint').style.top=Math.min(innerHeight-$('hint').offsetHeight-6,b.bottom+5)+'px'
 },660)
})
document.addEventListener('pointerout',e=>{if(e.target.closest('[data-c]')){clearTimeout(tipTimer);hide('hint')}})
for(let id of ['ribbon','tabs','views'])$(id).onwheel=e=>$(id).scrollLeft+=e.deltaY
let sequence='',keyTimer
document.addEventListener('keydown',ev=>{
 if(modal.open)return
 let k=ev.key.toUpperCase()
 if(!popup.hidden&&['ARROWDOWN','ARROWUP','ARROWLEFT','ARROWRIGHT','HOME','END','ENTER'].includes(k)&&!ev.target.matches('input,textarea,select')){
  ev.preventDefault()
  const back=$('backstage'),inSide=ev.target.closest('#recentFiles')
  if(back&&k==='ARROWRIGHT')return $('recentFiles').querySelector('button:enabled')?.focus()
  if(back&&k==='ARROWLEFT')return (back.querySelector('.highlight')||back.querySelector('button'))?.focus()
  const items=Array.from((inSide||back?.querySelector('.fileItems')||popup).querySelectorAll('button:enabled'))
  const n=items.indexOf(document.activeElement)
  if(k==='ENTER')return items[Math.max(n,0)]?.click()
  items[k==='HOME'?0:k==='END'?items.length-1:(n+(k==='ARROWUP'?-1:1)+items.length)%items.length]?.focus()
  return
 }
 if(ev.altKey&&k==='F'){ev.preventDefault();fileMenu($('tabs').querySelector('.file')||document.querySelector('.brand'));return}
 if(ev.ctrlKey&&k==='F1'){ev.preventDefault();run('collapse');return}
 if(ev.target.matches('input,textarea,select')){
 if(ev.target.id==='aiInput'&&k!=='ESCAPE')return
 if(k==='ENTER'){ev.preventDefault();ev.target.blur()}
 if(k==='ESCAPE'){ev.target.value=ev.target.defaultValue||'';ev.target.blur()}
 return
 }
 if(!ev.ctrlKey&&!ev.metaKey&&plots.keyboard(k)){ev.preventDefault();return}
 const ctrl=ev.ctrlKey||ev.metaKey
 if(ctrl&&k==='TAB'){ev.preventDefault();switchView(S.open[(S.open.indexOf(S.view)+1)%S.open.length]);return}
 if(ctrl){
 const a={N:'new',O:'open',S:ev.shiftKey?'saveas':'save',P:'print',Z:ev.shiftKey?'redo':'undo',Y:'redo',C:'clipboard',X:'cut',V:'paste',D:'home','1':'props',F:'search',A:'all'}[k]
 if(a){ev.preventDefault();if(a==='all')choose(D.items.filter(e=>S.visible(e)&&(!isPlan()||e.l===S.level)).map(e=>e.id));else run(a)}
 return
 }
 if(k==='ESCAPE'){
  if(!popup.hidden&&$('fileSub')&&!$('fileSub').hidden){$('fileSub').hidden=true;return}
  ev.preventDefault();sequence='';typed='';S.refId=null
 if(!popup.hidden)hide('popup')
 else if(point){point=null;chainStart=null;status();overlay()}
 else {cancel();refresh()}return
 }
 if(k==='TAB'){
  if(drag?.grip&&drag.snapHover?.candidates?.length>1&&drag.grip!=='host'){
   ev.preventDefault()
   const h=drag.snapHover
   S.snapCycleIdx=(S.snapCycleIdx+1)%h.candidates.length
   useSnap(h,h.candidates[S.snapCycleIdx]);drag.previewPt=h.p.slice();overlay();return
  }
  if(S.tool&&hover?.candidates?.length>1){
   ev.preventDefault();S.snapCycleIdx=(S.snapCycleIdx+1)%hover.candidates.length
   const c=hover.candidates[S.snapCycleIdx]
   useSnap(hover,c,point);snapOrigin=[hover.x,hover.y]
   overlay();status('Forzado (TAB): '+c.label);return
  }
  if(!S.tool&&!drag&&hover?.ids?.length){
   ev.preventDefault()
   const he=get(D,S.hover||hover.ids[0])
   if(he&&['wall','duct','pipe','tray','conduit','beam','line'].includes(he.k)&&!S.hoverChain){
    const chain=findConnectedWallChain(D,he,S.level)
    if(chain.length>1){S.hoverChain=chain;draw();status(`Cadena conectada (${chain.length} elementos) · Clic para seleccionar toda la cadena`);return}
   }
   S.hoverChain=null
   S.hover=hover.ids[(hover.ids.indexOf(S.hover)+1)%hover.ids.length];draw();status(get(D,S.hover)?.type);return
  }
 }
 if(k===' '&&ev.target.tagName!=='BUTTON'){ev.preventDefault();rotate();return}
 if(k==='DELETE'||k==='F1'){ev.preventDefault();run(k==='F1'?'help':'delete');return}
 if(point&&/^[0-9.,-]$/.test(k)){
 typed+=k;status((S.tool==='rotate'?'Ángulo　'+typed+'°':'Longitud　'+typed+' '+S.unit));overlay();return
 }
 if(k==='BACKSPACE'&&typed){typed=typed.slice(0,-1);overlay();return}
 if(k==='ENTER'&&point&&typed){
 if(S.tool==='rotate'){
  const deg=parse(typed)
  if(!Number.isFinite(deg))return toast('Ángulo incorrecto.')
  const piv=S.pivot||selectionCentroid(D,S.ids),a0=Math.atan2(point[1]-piv[1],point[0]-piv[0]),rad=deg*Math.PI/180
  place({p:[piv[0]+Math.cos(a0+rad),piv[1]+Math.sin(a0+rad)]});return
 }
 let n=parse(typed)/factor()
 if(!isFinite(n)||n<=0)return toast('Longitud incorrecta.')
 let b=hover?.p||point,a=Math.atan2(b[1]-point[1],b[0]-point[0])
 place({p:[point[0]+n*Math.cos(a),point[1]+n*Math.sin(a)]});return
 }
 if(k==='ENTER'){run(S.tool?'finish':'repeat');return}
 if(k.startsWith('ARROW')&&cur()){
 ev.preventDefault();const step=ev.shiftKey?1:.1
 const vec={ARROWLEFT:[-step,0],ARROWRIGHT:[step,0],ARROWUP:[0,-step],ARROWDOWN:[0,step]}[k]
 transact(()=>selected().filter(e=>!S.ids.includes(e.host)).forEach(e=>translation(e,vec)));return
 }
 if(!/^[A-Z0-9]$/.test(k))return
 sequence+=k;clearTimeout(keyTimer)
 if(shortcuts[sequence]){
 const key=shortcuts[sequence];sequence=''
 run(key)
 }else if(Object.keys(shortcuts).some(a=>a.startsWith(sequence))){
 status('Teclas de acceso rápido　'+sequence+' …');keyTimer=setTimeout(()=>{sequence='';status()},1800)
 }else{sequence='';status()}
})
window.addEventListener('beforeunload',event=>{
 if(dirty&&!window.desktop&&!window.gabiTest){event.preventDefault();event.returnValue=''}
})
window.desktop?.onClose(()=>run('close'))
if(window.gabiTest)window.addEventListener('load',()=>{
 selfCheck({S,model:()=>D,draft:()=>draft,run,choose,resetDoc,snapshot,place,enabled,refresh,switchView})
  .then(report=>window.gabiTest.finish(report))
  .catch(error=>window.gabiTest.finish({passed:0,failures:[error.message]}))
},{once:true})
function storeFamily(f){
 return transact(()=>{D.families??=[]
 let existing=D.families.findIndex(t=>t.type===f.type&&t.k===f.k)
 if(existing===-1)D.families.push(clone(f));else D.families[existing]=clone(f)
 for(let e of D.items)if(e.k===f.k&&e.type===f.type)Object.assign(e,clone(f),{off:e.off})
 })
}
function library(){
 const keys=Object.keys(kinds).filter(k=>!annotation(k)&&k!=='compound'&&k!=='ifcRef')
 dialog('Familias de proyecto',`<div class="band">${tr('Familias')}</div><div class="list library">${(D.families||[]).map((f,i)=>`<button type="button" data-place="${i}">${icon('group',30)}${esc(f.type)}</button>`).join('')}${keys.map(k=>`<button type="button" data-c="${k}">${icon(k,30)}${esc(kinds[k][1])}</button>`).join('')}</div>${action('Nueva familia','family')} ${action('Cargar familia…','load')}`,null,'',690)
 modal.querySelectorAll('[data-place]').forEach(b=>b.onclick=()=>{modal.close();const f=D.families[+b.dataset.place];begin(f.k,clone(f))})
}
function familyEditor(existing){
 let params=clone(existing?.params||familyDefaults),parts=clone(existing?.parts||tableParts),preview,cache
 let connectors=clone(existing?.connectors||[]),lookupTables=clone(existing?.lookupTables||null)
 let typeCatalog=clone(existing?.typeCatalog||[{name:existing?.type||'Mesa paramétrica 1600',params:clone(params)}])
 let refPlanes=clone(existing?.refPlanes||defaultReferencePlanes()),constraints=clone(existing?.constraints||defaultConstraints())
 let visibility=clone(existing?.visibility||[]),subcategories=clone(existing?.subcategories||[])
 let nested=clone(existing?.nested||[]),symbolic2D=existing?.symbolic2D||'Ninguno'
 let activeTypeIdx=0
 const mat=Object.keys(D.colors)
 dialog('GABI · '+(S.en?'Family Editor — Family Types':'Editor de familias — Tipos de familia'),`<div id="family">
 <div class="row">${icon('group',31)}<input name="name" aria-label="Tipo" value="${esc(existing?.type||'Mesa paramétrica 1600')}"><select name="category">${multi(['Mobiliario','Modelos genéricos','Carpintería','Equipos mecánicos','Aparatos sanitarios','Luminarias'],existing?.category)}</select>
 <select id="famCatalog" title="Catálogo de tipos en esta familia"></select>
 ${existing?'':'<button type="button" id="roundExample" class="standard">Mesa circular</button>'}<button type="button" id="newType" class="standard">+ Nuevo tipo</button><button type="button" id="famFlexBtn" class="standard">Flexionar EQ</button><button type="button" id="famTxtImport" class="standard">Imp. .txt</button><button type="button" id="famTxtExport" class="standard">Exp. .txt</button><button type="button" id="exportFamily" class="standard">${icon('save')} .gfa</button></div>
 <div class="famgrid"><div><div class="band">Tipos de familia · Cotas (m), Fórmulas (size_lookup) y Restricciones EQ/Candados</div><div id="parameters"></div><div class="row" style="margin-top:4px;flex-wrap:wrap"><button type="button" id="addParam" class="standard">+ Parámetro</button><button type="button" id="famRules" class="standard">Planos y candados…</button><button type="button" id="famGBF" class="standard">Guardar GBF</button><button type="button" id="famLookupBtn" class="standard">Tablas consulta</button><button type="button" id="addNestedFam" class="standard">+ Anidada compartida</button><select id="famSym2D" title="Representación simbólica 2D">${multi(['Ninguno','Mobiliario / Mesa','Sanitario / Lavabo','Luminaria / Símbolo','Equipo MEP / Difusor'],symbolic2D)}</select><button type="button" id="addConnDuct" class="standard">+ Con. Aire</button><button type="button" id="addConnPipe" class="standard">+ Con. Agua</button><button type="button" id="addConnElec" class="standard">+ Con. Elec.</button></div><div id="famConnectors" class="muted" style="font-size:11px;margin-top:4px"></div></div>
 <div><div class="band" style="display:flex;justify-content:space-between;align-items:center"><span>Vista previa · Planos ref. (EQ)</span><span><button type="button" class="standard" data-fcam="3d">{3D}</button><button type="button" class="standard" data-fcam="plan">Planta</button><button type="button" class="standard" data-fcam="front">Alzado</button></span></div><canvas id="famPreview"></canvas></div></div>
 <div class="band">Formas sólidas y vacías (Extrusión · Fundido · Revolución · Barrido · Fundido de barrido · Vacío)</div><div id="extrusions" class="list"></div>
 <div class="row"><button id="newForm" type="button" class="standard">${icon('mass')} Añadir forma</button> <span id="validation" class="muted"></span></div>
 <details id="formulaHelp"><summary>Fórmulas, unidades, size_lookup(), EQ y Catálogo .txt</summary><p>Soporta <code>if/si</code>, <code>size_lookup(...)</code>, restricciones EQ/candados bidireccionales, familias anidadas compartidas con matrices internas y catálogos <code>.txt</code> oficiales de Autodesk Revit (<code>##LENGTH##MILLIMETERS</code>).</p></details>
 </div>`,()=>{let f=readFamily();if(!storeFamily(f))return false;closed.delete('fam');if(!existing||draft)begin('compound',clone(f));else refresh()},S.en?'Load into Project':'Cargar en proyecto',1050)
 const camState=cam(.63,.49)
 function refreshCatalog(){
  const sel=$('famCatalog');if(!sel)return
  sel.innerHTML=typeCatalog.map((t,i)=>`<option value="${i}" ${i===activeTypeIdx?'selected':''}>${esc(t.name)}</option>`).join('')
 }
 function refreshConns(){
  const el=$('famConnectors');if(!el)return
  const cHtml=connectors.length?'Conectores MEP: '+connectors.map((c,i)=>`<span style="display:inline-block;background:var(--band);padding:1px 5px;border-radius:3px;margin-right:4px">${esc(c.domain)} (${c.flow||0}) <a href="#" data-delconn="${i}" style="color:#c92a2a;text-decoration:none">×</a></span>`).join(''):''
  const nHtml=nested.length?' Anidadas compartidas: '+nested.map((nf,i)=>`<span style="display:inline-block;background:#e7f5ff;color:#1864ab;padding:1px 5px;border-radius:3px;margin-right:4px">⊞ ${esc(nf.name)} <a href="#" data-delnest="${i}" style="color:#c92a2a;text-decoration:none">×</a></span>`).join(''):''
  el.innerHTML=(cHtml+nHtml)||'Sin conectores MEP ni subfamilias anidadas.'
  el.querySelectorAll('[data-delconn]').forEach(a=>a.onclick=ev=>{ev.preventDefault();connectors.splice(+a.dataset.delconn,1);refreshConns();showPreview()})
  el.querySelectorAll('[data-delnest]').forEach(a=>a.onclick=ev=>{ev.preventDefault();nested.splice(+a.dataset.delnest,1);refreshConns();showPreview()})
 }
 function captureForms(){
 params=Object.fromEntries(Array.from(modal.querySelectorAll('[data-param]')).map(t=>[t.dataset.param,t.value]))
 parts=Array.from(modal.querySelectorAll('tr[data-form]')).map(row=>{
 const p=Array.from(row.querySelectorAll('input,select')).map(v=>v.value)
 return p[7]==='Rectángulo'&&p[8]==='1'?p.slice(0,7):p
 })
 if(typeCatalog[activeTypeIdx]){
  typeCatalog[activeTypeIdx].name=modal.querySelector('[name=name]').value.trim()||typeCatalog[activeTypeIdx].name
  typeCatalog[activeTypeIdx].params=clone(params)
 }
 }
 function readFamily(){
 let type=modal.querySelector('[name=name]').value.trim(),category=modal.querySelector('[name=category]').value
 if(!type)throw Error('Falta el nombre de tipo.')
 captureForms()
 const a=params,b=parts
 const compiled=compileFamily(a,b,lookupTables||undefined,{refPlanes,constraints,connectors,visibility,subcategories})
 const sym=$('famSym2D')?.value||symbolic2D||'Ninguno'
 return {type,k:'compound',mat:b[0]?.[6]||'Hormigón',category,off:0,...compiled,constraints:clone(constraints),visibility:clone(visibility),subcategories:clone(subcategories),...(sym!=='Ninguno'?{symbolic2D:sym}:{}),...(nested.length?{nested:clone(nested)}:{}),...(connectors.length?{connectors:compiled.connectors}:{}),...(typeCatalog.length>1?{typeCatalog:clone(typeCatalog)}:{})}
 }
 function showPreview(){
 try{
 let f=readFamily(),d=blank()
 const dims=solve(f.params,lookupTables||defaultLookupTables)
 $('parameters').querySelectorAll('[data-value]').forEach(n=>n.textContent=num(dims[n.dataset.value],4))
 d.colors=D.colors;add(d,{...f,l:0,a:[0,0]})
 preview??=viewport($('famPreview'));preview.resize();camState.base=null
 preview.rebuild(d,{...dflt(),ids:[],cam:camState,visible:()=>true,preview:true});preview.render()
 $('validation').textContent=f.solids.length+' sólidos   ·   '+num(f.w)+' × '+num(f.depth)+' × '+num(f.h)+' m'+(connectors.length?' · '+connectors.length+' conectores MEP':'')
 modal.querySelector('.primary').disabled=false
 }catch(e){$('validation').textContent=e.message;modal.querySelector('.primary').disabled=true}
 }
 function controls(){
 html('parameters','<table><tr><th>Parámetro</th><th>Valor / Fórmula</th><th>Resultado</th></tr>'+Object.entries(params).map(([k,v])=>`<tr><td>${esc(k)}</td><td><input data-param="${esc(k)}" value="${esc(v)}"></td><td data-value="${esc(k)}"></td></tr>`).join('')+'</table>')
 html('extrusions','<table><thead><tr>'+['Ancho','Fondo','Altura','Centro X','Centro Z','Base','Material','Forma','Visible','Detalle',''].map(v=>`<th>${v}</th>`).join('')+'</tr></thead><tbody>'+parts.map((p,i)=>`<tr data-form="${i}">${p.slice(0,6).map(v=>`<td><input value="${esc(v)}"></td>`).join('')}<td><select>${multi(mat,p[6])}</select></td><td><select>${multi(validForms,p[7]||'Rectángulo')}</select></td><td><input aria-label="Visible" value="${esc(p[8]??'1')}"></td><td><button type="button" data-lod="${i}" title="Subcategoría y visibilidad">…</button></td><td><button type="button" data-remove="${i}">×</button></td></tr>`).join('')+'</tbody></table>')
 $('extrusions').querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{captureForms();parts.splice(+b.dataset.remove,1);visibility.splice(+b.dataset.remove,1);subcategories.splice(+b.dataset.remove,1);controls()})
 $('extrusions').querySelectorAll('[data-lod]').forEach(b=>b.onclick=()=>{
  captureForms()
  const i=+b.dataset.lod,v=visibility[i]||{},box=document.createElement('dialog')
  box.id='formDetail';box.style='width:375px;padding:12px;border:1px solid #838b91;font:12px Segoe UI,sans-serif'
  box.innerHTML=`<form method="dialog"><div class="band">Visibilidad de forma ${i+1}</div>${input('Subcategoría','sub',subcategories[i]||'')}${check('Bajo','low',v.low!==false)}${check('Medio','medium',v.medium!==false)}${check('Alto','high',v.high!==false)}<div class="actions"><button class="standard" value="ok">Aceptar</button> <button class="standard" value="cancel">Cancelar</button></div></form>`
  document.body.append(box)
  box.onclose=()=>{if(box.returnValue==='ok'){
   const data=new FormData(box.querySelector('form'))
   subcategories[i]=data.get('sub').trim();visibility[i]=Object.fromEntries(['low','medium','high'].map(k=>[k,data.has(k)]));showPreview()
  }box.remove()}
  box.showModal()
 })
 refreshCatalog();refreshConns();showPreview()
 }
 controls()
 $('family').oninput=()=>{clearTimeout(cache);cache=setTimeout(showPreview,100)}
 modal.querySelectorAll('[data-fcam]').forEach(b=>b.onclick=()=>{
  const v=b.dataset.fcam
  if(v==='plan'){camState.yaw=0;camState.tilt=Math.PI/2-.001}
  else if(v==='front'){camState.yaw=0;camState.tilt=0.01}
  else{camState.yaw=.63;camState.tilt=.49}
  camState.base=null;showPreview()
 })
 $('famCatalog').onchange=ev=>{
  captureForms();activeTypeIdx=+ev.target.value
  const entry=typeCatalog[activeTypeIdx]
  if(entry){params=clone(entry.params);modal.querySelector('[name=name]').value=entry.name;controls()}
 }
 if($('roundExample'))$('roundExample').onclick=()=>{
 if(!sameInitial&&!confirm('¿Reemplazar las extrusiones de este borrador por la mesa circular?'))return
 params=clone(pedestal);parts=clone(roundParts);visibility=[];subcategories=[]
 modal.querySelector('[name=name]').value='Mesa circular 1200'
 typeCatalog=[{name:'Mesa circular 1200',params:clone(params)}];activeTypeIdx=0
 sameInitial=false;controls()
 }
 let sameInitial=true
 $('family').addEventListener('input',()=>sameInitial=false)
 $('newForm').onclick=()=>{captureForms();sameInitial=false;parts.push(['W','D','0.05','0','0','H',mat[0]]);controls()}
 $('addParam').onclick=()=>{
 const el=$('addParam')
 el.insertAdjacentHTML('beforebegin','<input id="pname" placeholder="Nombre" style="width:92px">')
 el.hidden=true
 $('pname').onchange=ev=>{let k=ev.target.value;captureForms();if(/^[a-zA-Z][a-zA-Z0-9_]*$/.test(k)&&!Object.hasOwn(params,k))params[k]='0.1';ev.target.remove();el.hidden=false;controls()}
 $('pname').focus()
 }
 $('addConnDuct').onclick=()=>{connectors.push({domain:'Climatización',x:.5,y:.5,z:0,flow:120});refreshConns();showPreview()}
 $('addConnPipe').onclick=()=>{connectors.push({domain:'Fontanería',x:-.5,y:.3,z:0,flow:1.5});refreshConns();showPreview()}
 $('addConnElec').onclick=()=>{connectors.push({domain:'Electricidad',x:0,y:.6,z:.3,flow:240});refreshConns();showPreview()}
 $('famLookupBtn').onclick=()=>{
  const tbls={...defaultLookupTables,...(lookupTables||{})}
  const csvSample='DN;OD;Espesor;Brida\n50;0.0603;0.0036;0.165\n100;0.1143;0.0045;0.220\n150;0.1683;0.0050;0.285'
  const raw=prompt('Tablas disponibles: '+Object.keys(tbls).join(', ')+'\nPega una tabla CSV nueva para "Tabla_Usuario" (o cancela para mantener las existentes):',csvSample)
  if(raw&&raw.trim()){
   const parsed=parseLookupCSV(raw)
   if(parsed.length){lookupTables={...(lookupTables||{}),Tabla_Usuario:parsed};toast('Tabla_Usuario importada ('+parsed.length+' filas). Usa size_lookup("Tabla_Usuario", ...).');showPreview()}
  }
 }
 $('famRules').onclick=()=>{
  captureForms()
  editReferences({refPlanes,constraints,connectors,params,lookupTables},(refs,locks,ports)=>{
   compileFamily(params,parts,lookupTables,{refPlanes:refs,constraints:locks,connectors:ports})
   refPlanes=refs;constraints=locks;connectors=ports;showPreview();refreshConns()
  })
 }
 $('famGBF').onclick=()=>{try{const f=familyDefinition(readFamily());saveBlob(JSON.stringify({...f,format:'GBF/1'},null,2),f.type+'.gbf','application/json')}catch(e){toastModal(e.message)}}
 $('famFlexBtn').onclick=()=>{
  captureForms()
  try{
   const res=flexFamilyTest(params,refPlanes,constraints,lookupTables||defaultLookupTables)
   $('validation').textContent=res.ok?`Flex OK (0,75× / 1× / 1,35×) · ${constraints.length} candados EQ convergidos (err ≤ ${res.results[0].residual})`:'Conflicto de restricciones detectado.'
   toast(res.ok?'Flexión paramétrica EQ superada sin conflictos.':'Revise los candados de restricción.')
  }catch(e){toastModal(e.message)}
 }
 $('famTxtImport').onclick=()=>{
  const sample=',W##LENGTH##MILLIMETERS,D##LENGTH##MILLIMETERS,H##LENGTH##MILLIMETERS,T##LENGTH##MILLIMETERS\nMesa 1400x700,1400,700,750,45\nMesa 1800x900,1800,900,750,55\nMesa 2200x1000,2200,1000,760,60'
  const raw=prompt('Pega un Catálogo de tipos oficial de Autodesk Revit (.txt):',sample)
  if(!raw?.trim())return
  try{
   const parsed=parseRevitTypeCatalog(raw)
   typeCatalog=parsed.catalog.map(c=>({name:c.name,params:{...params,...c.params}}))
   activeTypeIdx=0;params=clone(typeCatalog[0].params);modal.querySelector('[name=name]').value=typeCatalog[0].name
   controls();toast(`Catálogo Revit .txt importado (${typeCatalog.length} tipos).`)
  }catch(e){toastModal(e.message)}
 }
 $('famTxtExport').onclick=()=>{
  captureForms()
  const txt=exportRevitTypeCatalog(typeCatalog,Object.keys(params))
  saveBlob(txt,(modal.querySelector('[name=name]').value.trim()||'Familia')+'.txt','text/plain')
  toast('Catálogo de tipos Revit (.txt) exportado.')
 }
 $('addNestedFam').onclick=()=>{
  const names=Object.keys(NESTED_PRESETS)
  const pick=prompt('Subfamilia compartida a anidar ('+names.map((n,i)=>`${i+1}=${n}`).join(', ')+'):','1')
  const name=names[(Number(pick)||1)-1]||names[0]
  nested.push({name,...clone(NESTED_PRESETS[name])})
  refreshConns();showPreview();toast(`Subfamilia compartida «${name}» anidada con matriz paramétrica.`)
 }
 $('famSym2D').onchange=ev=>{symbolic2D=ev.target.value;showPreview()}
 $('newType').onclick=()=>{
  captureForms()
  const t=modal.querySelector('[name=name]'),newName=t.value+' - Tipo '+(typeCatalog.length+1)
  typeCatalog.push({name:newName,params:clone(params)});activeTypeIdx=typeCatalog.length-1
  t.value=newName;refreshCatalog();t.select()
 }
 $('exportFamily').onclick=()=>{try{let f=readFamily();saveBlob(JSON.stringify(f),f.type+'.gfa')}catch(e){toastModal(e.message)}}
 $('famPreview').onpointermove=ev=>{if(ev.buttons===1){camState.yaw-=ev.movementX*.01;camState.tilt=clamp(camState.tilt+ev.movementY*.01,.05,1.56);preview?.render()}}
 modal.addEventListener('close',()=>{clearTimeout(cache);preview?.dispose()},{once:true})
}
function fabrication(){
 if(!$('fab').hidden){hide('fab');arrangeDock();return}
 hide('fab',false);arrangeDock()
 html('fab',`<div class="bar">${tr('Piezas de fabricación MEP')}<button data-c="fabrication">×</button></div>
 <label>${S.en?'Service':'Servicio'} <select id="fabService">${multi(Object.keys(systemNames))}</select></label>
 <label>${S.en?'Group':'Grupo'} <select id="fabGroup"></select></label><div id="fabList"></div>`)
 const update=()=>{
 let d=$('fabService').value
 html('fabList',Object.keys(kinds).filter(k=>domain(k)===d).map(k=>`<button data-part="${k}">${icon(k,43)}<span>${esc(S.en?labels[k]||kinds[k][1]:kinds[k][1])}</span></button>`).join(''))
 $('fabList').querySelectorAll('button').forEach(t=>t.onclick=()=>{
 let k=t.dataset.part
 begin(k,{system:$('fabGroup').value})
 arrangeDock()
 })
 }
 $('fabService').onchange=()=>{html('fabGroup',multi(systemNames[$('fabService').value]));update()}
 $('fabService').onchange()
}
function compatible(k,e){
 return e&&!e.pin&&({curtain:['glass'],mullion:['glass'],parallel:['pipe'],parallelC:['conduit'],convertFlex:['duct'],sizing:['duct','pipe','flex','flexPipe']})[k]?.includes(e.k)
}
function subtool(k,e){
 if(k==='curtain'||k==='mullion'){
 const panels=e.panels||Math.max(1,Math.round(len(e)/1.26))
 return dialog(k==='curtain'?'Rejilla de muro cortina (Ortogonal / Inclinada / Diagrid)':'Montantes · Todos los segmentos',
  k==='curtain'
   ?input('Paneles horizontales (U)','panels',panels)+input('Paneles verticales (V)','rows',e.rows||1)+input('Inclinación sección transversal (°)','slantedDeg',e.slantedDeg||0)+input('Ángulo rejilla U (°)','gridAngleU',e.gridAngleU||0)+input('Ángulo rejilla V (°)','gridAngleV',e.gridAngleV||0)+input('Patrón de paneles','panelPattern',e.panelPattern||'Vidrio continuo',['Vidrio continuo','Alterno opaco (Spandrel)','Franja forjado (Spandrel)','Diagrid acristalado'])
   :input('Anchura del montante (mm)','post',(e.post||.07)*1000)+input('Profundidad del montante (mm)','mullionDepth',(e.mullionDepth||.14)*1000),
  v=>{
  const n=Number(v.panels||panels),rows=Number(v.rows||e.rows||1),post=v.post?parse(v.post)/1000:e.post||.07
  if(!Number.isInteger(n)||!Number.isInteger(rows)||n<1||rows<1||n>150||rows>40||post<=0||post>=Math.min(len(e)/n,e.h/rows))throw Error('Tamaño de panel o montante no válido.')
  const extra=k==='curtain'
   ?{slantedDeg:clamp(Number(v.slantedDeg)||0,-45,45),gridAngleU:clamp(Number(v.gridAngleU)||0,-60,60),gridAngleV:clamp(Number(v.gridAngleV)||0,-60,60),panelPattern:v.panelPattern||e.panelPattern||'Vidrio continuo'}
   :{mullionDepth:clamp((parse(v.mullionDepth)||140)/1000,.06,.40)}
  return transact(()=>Object.assign(e,{panels:n,rows,post,...extra}))
 })
 }
 if(k==='convertFlex')return transact(()=>{e.k='flex';e.type=kinds.flex[1];e.w=e.h})
 if(k==='sizing'){
 const circular=e.k!=='duct',prop=propagateMEP(D).get(e.id),sys=connections(D).nets.find(n=>n.ids.includes(e.id))
 const defaultFlow=Number((prop?.flow||e.load||sys?.load||1).toFixed(2))
 const mCfg=D.mepSettings||{},rho=circular?Math.max(958,1000-0.0045*Math.pow((Number(mCfg.waterTemp)||20)-4,2)):(Number(mCfg.airDensity)||1.2)
 dialog('Dimensionado MEP basado en modelo (Revit 2027.2)',
  `<div class="band">${esc(e.type)} · Caudal propagado: <b>${num(defaultFlow,2)} l/s</b> (${circular?'Tubería':'Conducto'})</div>`+
  input('Caudal de cálculo (l/s)','flow',defaultFlow)+input('Velocidad máxima (m/s)','speed',circular?1.5:4)+(circular?'':input('Relación ancho/alto máx.','ratio',3))+'<div id="sizes" class="list"></div><p>Dimensionado automático por velocidad + pérdida de carga Darcy-Weisbach (Pa/m) usando la configuración MEP del proyecto.</p>',v=>{
 if(!v.size)throw Error('Seleccione una medida.')
 let [w,h]=v.size.split('/').map(Number)
 return transact(()=>{e.off+=(e.h-h)/2;e.w=w;e.h=h},'Dimensionado MEP')
 },'Aplicar',520)
 const update=()=>{
 let v=Object.fromEntries(new FormData(modal.querySelector('form'))),q=parse(v.flow)/1000,V=parse(v.speed),list=[]
 let widths=circular?[15,20,25,32,40,50,63,75,90,110,125,160,200,250,315,400,500,630]:Array.from({length:32},(_,i)=>(i+2)*50)
 for(let w of widths)for(let h of circular?[w]:widths){
 if(w<h||!circular&&w/h>parse(v.ratio))continue
 const area=w*h/1e6*(circular?Math.PI/4:1),speed=q/area
 const Dh=circular?w/1000:(2*(w/1000)*(h/1000))/((w+h)/1000)
 const dpM=(circular?.024:.021)*(1/Math.max(.015,Dh))*(rho*speed*speed/2)
 if(speed>0&&speed<=V)list.push({w,h,area,speed,dpM})
 }
 html('sizes',list.sort((a,b)=>a.area-b.area).slice(0,12).map(({w,h,speed,dpM},i)=>`<label><input type="radio" name="size" value="${w/1000}/${h/1000}" ${i?'':'checked'}>${circular?'Ø '+w:w+' × '+h} mm　·　${num(speed)} m/s　·　${num(dpM,1)} Pa/m</label>`).join('')||'Sin medidas compatibles.')
 }
 modal.querySelectorAll('input').forEach(i=>i.oninput=update);update();return
 }
 
 let forbidden=D.items.some(o=>o.l===e.l&&o.id!==e.id&&domain(o.k)===domain(e.k)&&network(o)===network(e)&&[o.a,o.b].filter(Boolean).some(p=>{
 const t=project(e,p)
 return dist(p,along(e,t))<.035&&(o.k==='pipeaccessory'||o.b&&t>.01&&t<len(e)-.01)
 }))
 if(forbidden)return toast('Tramo con válvula o derivación. Seleccione un tramo libre.')
 dialog(k==='parallel'?'Tuberías paralelas':'Tubos paralelos',input('Número horizontal','nx',2)+input('Desfase horizontal (m)','dx',.25)+input('Número vertical','ny',1)+input('Desfase vertical (m)','dy',.25)+check('Invertir lado','flip',false),v=>{
 let nx=+v.nx,ny=+v.ny,dx=parse(v.dx)*(v.flip?-1:1),dy=parse(v.dy)
 if(![nx,ny].every(n=>Number.isInteger(n)&&n>0&&n<=50)||!(nx*ny>1&&nx*ny<500)||Math.abs(dx)<e.w||Math.abs(dy)<e.h)throw Error('Revise el número de tramos y la separación.')
 return transact(()=>{
 let ids=[]
 for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)if(i+j)ids.push(add(D,{...e,serviceDemo:false,a:along(e,0,dx*i),b:along(e,len(e),dx*i),off:e.off+dy*j}).id)
 S.ids=ids
 })
 })
}
function energy(k){
 const zones=D.items.filter(e=>e.k==='room')
 if(k==='energy'){
 const cfg=D.energy||{use:'Residencial',hours:10}
 return dialog('Configuración energética','<div class="band">Modelo analítico</div>'+input('Uso del edificio','use',cfg.use,['Residencial','Oficinas','Comercial'])+input('Horas de ocupación / día','hours',cfg.hours)+input('Densidad de iluminación (W/m²)','power',cfg.power||8),v=>{
 if(!(parse(v.hours)>=0&&parse(v.hours)<=24&&parse(v.power)>0))throw Error('Valores fuera de rango.')
 return transact(()=>D.energy=v)
 })
 }
 if(k==='energyView'){
 switchView('three');S.zones=!S.zones;S.style=S.zones?'Rayos X':'Colores coherentes';S.shadows=!S.zones
 refresh();return
 }
 const cfg=D.energy||{hours:10,power:8}
 dialog('Resultados · Iluminación',`<p>Estimación con potencia y horario constantes, sin simulación térmica.</p><div class="list"><table><tr><th>Habitación</th><th>Superficie</th><th>Volumen</th><th>kWh/día</th></tr>${zones.map(e=>`<tr><td>${esc(e.label)}</td><td>${num(areaOf(e))} m²</td><td>${num(areaOf(e)*e.h)} m³</td><td>${num(areaOf(e)*parse(cfg.hours)*parse(cfg.power)/1000)}</td></tr>`).join('')}</table></div>`)
}

function groupList(){
 const groups=new Map()
 for(const e of D.items)if(e.groupId&&!groups.has(e.groupId))groups.set(e.groupId,[e.groupName+' · '+e.groupId,()=>selectGroup(e.groupId),'group',e.groupId])
 return [...groups.values()]
}
function selectGroup(id){
 const members=D.items.filter(e=>e.groupId===id)
 if(!members.length)return
 if(isSpecial()||isPlan()&&members[0].l!==S.level)switchView('p'+members[0].l)
 choose(members.map(e=>e.id))
}
function manageGroup(k){
 const list=dependencies()
 if(k==='ungroup'){
 const ids=selected().map(e=>e.groupId).filter(Boolean)
 return transact(()=>{for(let e of D.items)if(ids.includes(e.groupId)){delete e.groupId;delete e.groupName}})
 }
 if(!list.length){
 if(groupList().length)return menu(groupList(),$('ribbon').querySelector('[data-c=group]'))
 return toast('Seleccione los elementos con Ctrl o arrastre una ventana de selección en planta.')
 }
 if(list.some(e=>e.groupId))return dialog('Grupo de modelo','<p>La selección incluye elementos agrupados.</p>',()=>manageGroup('ungroup'),'Desagrupar')
 if(list.some(e=>e.host&&!list.some(h=>h.id===e.host)))return toast('Incluya en el grupo los muros anfitriones.')
 if(list.some(e=>e.pin))return toast('Desbloquee primero los elementos fijados.')
 const details=k==='detailGroup'
 if(list.some(e=>details!==annotation(e.k)))return toast('Agrupe por separado los elementos de detalle y de modelo.')
 ask(details?'Grupo de detalle':'Crear grupo de modelo','Nombre','Grupo '+(groupList().length+1),name=>{
 if(!name.trim())throw Error('Indique el nombre del grupo.')
 closed.delete('groups')
 return transact(()=>{for(const e of list){e.groupId=list[0].id;e.groupName=name.trim()}S.ids=list.map(e=>e.id)})
 })
}
function typeFields(e){
 return clone(Object.fromEntries(['type','w','h','mat','depth','parts','params','category','solids','bays','rows','panels','post','layers'].filter(k=>e[k]!=null).map(k=>[k,e[k]])))
}
function typePicker(e,el){
 const catalogue={
 wall:[['Tabique interior · 100 mm',.1,'Enlucido blanco'],['Muro exterior · 250 mm',.25,'Ladrillo'],['Hormigón armado · 300 mm',.3,'Hormigón']],
 door:[['Abatible 800 × 2100',.8,'Roble',2.1],['Abatible 900 × 2100',.9,'Roble',2.1],['Abatible 1000 × 2200',1,'Cedro',2.2]],
 window:[['Fija 1200 × 1200',1.2,'Vidrio',1.2],['Fija 1800 × 1400',1.8,'Vidrio',1.4]],
 column:[['Cuadrado 250 × 250',.25,'Hormigón'],['Cuadrado 400 × 400',.4,'Hormigón'],['Pilar HEB 200',.2,'Acero',null,'HEB 200'],['Pilar HEB 300',.3,'Acero',null,'HEB 300'],['Pilar HEA 200',.2,'Acero',null,'HEA 200']],
 beam:[['Hormigón 250 × 400',.25,'Hormigón',.4],['Hormigón 300 × 500',.3,'Hormigón',.5],['Viga IPE 200',.1,'Acero',.2,'IPE 200'],['Viga IPE 300',.15,'Acero',.3,'IPE 300'],['Viga IPE 400',.18,'Acero',.4,'IPE 400'],['Viga UPN 200',.075,'Acero',.2,'UPN 200']],
 pipe:[20,25,32,40,50,63,90,110].map(mm=>['Cobre · '+mm+' mm',mm/1000,'Cobre',mm/1000]),
 duct:[['Rectangular 400 × 250',.4,'Azul',.25],['Rectangular 600 × 400',.6,'Azul',.4]],
 floor:[['Hormigón 200 mm',0,'Hormigón',.2],['Hormigón 300 mm',0,'Hormigón',.3]]
 }
 const choices=new Map()
 for(const [type,w,mat,h,steelProfile] of catalogue[e.k]||[])choices.set(type,{type,w,mat,...(h?{h}:{}),...(steelProfile?{steelProfile}:{})})
 for(const f of [...D.items,...(D.families||[]),e])if(f.k===e.k)choices.set(f.type,typeFields(f))
 function use(data){
 S.recentTypes??=[]
 S.recentTypes=[data.type,...S.recentTypes.filter(t=>t!==data.type)].slice(0,4)
 const apply=i=>{
 if(i.pin)throw Error('El elemento está bloqueado.')
 const values=clone(data)
 if(!values.layers)delete i.layers
 if(['wall','column','glass'].includes(i.k))delete values.h
 if(i.k==='floor'&&values.h)i.off+=i.h-values.h
 if(domain(i.k)&&values.h)i.off+=(i.h-values.h)/2
 Object.assign(i,values)
 }
 if(draft){apply(draft);top();props()}
 else transact(()=>selected().filter(i=>i.k===e.k).forEach(apply),'Cambiar tipo: '+data.type)
 }
 const recents=(S.recentTypes||[]).filter(t=>choices.has(t))
 const entries=[['Editar tipo...',()=>settings('type'),'type'],null]
 if(recents.length){
  for(const rn of recents)entries.push(['★ '+rn,()=>use(choices.get(rn)),e.k])
  entries.push(null)
 }
 for(const [name,data] of choices)entries.push([(name===e.type?'✓  ':'')+name,()=>use(data),e.k])
 menu(entries,el)
 popup.insertAdjacentHTML('afterbegin','<div style="padding:4px 5px;border-bottom:1px solid var(--border)"><input id="typeSearch" type="search" placeholder="Buscar tipo…" style="width:100%;font-size:11.5px;padding:3px 5px"></div>')
 const srch=$('typeSearch')
 if(srch){
  srch.onclick=ev=>ev.stopPropagation()
  srch.oninput=()=>{
   const q=srch.value.toLowerCase()
   popup.querySelectorAll('.entry').forEach((b,idx)=>{if(idx>0)b.hidden=!!q&&!b.textContent.toLowerCase().includes(q)})
  }
  srch.focus()
 }
}
function beamSystem(a,b){
 if(Math.min(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]))<.1)return toast('Indique un rectángulo de al menos 10 cm por lado.')
 const rules=['Distancia máxima','Distancia fija','Número fijo']
 dialog('Sistema de vigas',input('Dirección','dir','X',['X','Y'])+input('Regla de diseño','rule',rules[0],rules)+input('Separación entre ejes (m)','step',.6)+input('Número de vigas','count',6)+input('Anchura (m)','w',.15)+input('Canto (m)','h',.3)+input('Elevación superior (m)','z',3)+input('Material','mat','Hormigón',Object.keys(D.colors)),v=>{
 const axis=v.dir==='X'?0:1,cross=1-axis,span=Math.abs(b[cross]-a[cross]),w=parse(v.w),h=parse(v.h),top=parse(v.z),gap=parse(v.step)
 const n=v.rule===rules[2]?+v.count:(v.rule===rules[1]?Math.floor(span/gap):Math.ceil(span/gap))+1
 if(!Number.isInteger(n)||n<1||n>250||!Number.isFinite(top)||!(w>0&&h>0)||v.rule!==rules[2]&&!(gap>0))throw Error('Revise las medidas y el número de vigas (1 a 250).')
 const step=n===1?0:v.rule===rules[1]?gap:span/(n-1)
 if(n>1&&step<w)throw Error('La separación es menor que la anchura de las vigas.')
 const start=(a[cross]+b[cross]-step*(n-1))/2
 cancel()
 return transact(()=>{
 const id=D.seq+1
 S.ids=[]
 for(let i=0;i<n;i++){
 let p=a.slice(),q=b.slice()
 p[cross]=q[cross]=start+i*step
 S.ids.push(add(D,make('beam',S.level,{a:p,b:q,w,h,off:top-h,mat:v.mat,type:'Viga '+Math.round(w*1000)+' × '+Math.round(h*1000),groupId:id,groupName:'Sistema de vigas'})).id)
 }
 S.tab='Modificar'
 })
 },'Crear sistema')
}
function addTag(e,mode,leader){
 e.tags??={}
 e.tags[S.view]={mode,leader,dx:.45,dz:-.55}
}
function tagItem(mode,h){
 const type=({tag:'Habitación',areaTag:'Área',spaceTag:'Espacio'})[mode]
 const list=D.items.filter(e=>e.l===S.level&&S.visible(e)&&(!type?!annotation(e.k):e.k==='room'&&e.type===type))
 let e=h.ids.map(i=>get(D,i)).find(e=>list.includes(e))
 if(!e&&type)e=list.find(e=>[0,1].every(j=>(h.p[j]-e.a[j])*(h.p[j]-e.b[j])<=0))
 if(!e)return toast('Seleccione '+(type||'un elemento de modelo')+' en esta planta.')
 transact(()=>addTag(e,mode,true))
}
function tagAll(){
 if(!isPlan())switchView('p'+S.level)
 const list=D.items.filter(e=>e.l===S.level&&S.visible(e)&&!annotation(e.k)&&!e.tags?.[S.view]&&(!S.ids.length||S.ids.includes(e.id)))
 if(!list.length)return toast('No quedan elementos visibles sin etiqueta en la selección o la planta.')
 const cats=[...new Set(list.map(e=>e.k))]
 dialog('Etiquetar todo sin etiqueta (Revit 2027 · Multicategoría)','<div class="band">Categorías de la vista actual</div><div class="list">'+cats.map(k=>check(kinds[k][0]+'　('+list.filter(e=>e.k===k).length+')',k,true)).join('')+'</div>'+input('Tipo de etiqueta','mode','Por categoría (Marca)',['Por categoría (Marca)','Etiqueta multicategoría (Tipo · 2027)','Etiqueta de material'])+check('Con directriz libre','leader',true),v=>{
 const targets=list.filter(e=>v[e.k])
 if(!targets.length)throw Error('Elija una categoría.')
 const m=v.mode.includes('material')?'materialTag':v.mode.includes('multicategoría')?'multiTag':'categoryTag'
 return transact(()=>targets.forEach(e=>addTag(e,m,!!v.leader)),'Etiquetar todo')
 })
}


function connectAt(item,p,endKey){
 const dom=domain(item.k)
 if(!dom||!p)return
 // The screen-space snap already chose a port or trunk. Only connect at
 // that point, never pull a free or dimensioned endpoint across a gap.
 let best=.0001,match=null,snapPt=null,midSplit=null
 for(const e of D.items){
  if(e.id===item.id||e.l!==item.l||!S.visible(e)||domain(e.k)!==dom)continue
  for(const q of [e.a,e.b].filter(Boolean)){
   const d0=dist(p,q)
   if(d0<best){best=d0;match=e;snapPt=q.slice();midSplit=null}
  }
  // 2. Match mid-span MEP trunk (T-junction tap!)
  if(e.b&&['duct','pipe','tray','conduit'].includes(e.k)){
   const t=project(e,p),L=len(e)
   if(t>.12&&t<L-.12){
    const hit=along(e,t),d0=dist(p,hit)
    if(d0<best-1e-8){best=d0;match=e;snapPt=hit;midSplit={trunk:e,pt:hit}}
   }
  }
 }
 if(!match)return
 item.system=network(match)
 if(snapPt&&endKey&&item[endKey])item[endKey]=snapPt
 const t=match.b?Math.min(1,Math.max(0,project(match,snapPt)/len(match))):0
 const axis=portLevel(D,match,t)-D.levels[item.l].y
 item.off=axis-item.h/2+(endKey==='b'?pipeDrop(item):0)
 if(!item.b&&match.b&&kinds[item.k][2]==='point')item.rot=angle(match)
 // If tapping mid-span into a trunk, split trunk cleanly & insert a 3-way Tee!
 if(midSplit&&endKey){
  const trk=midSplit.trunk,pt=midSplit.pt
  const fitK=({duct:'fitduct',pipe:'fitting',tray:'trayFitting',conduit:'conduitFitting'})[trk.k]
  if(trk.pin)throw Error('No se puede dividir un tramo fijado.')
  const origB=trk.b.slice();trk.b=pt.slice()
  const second=clone(trk);delete second.globalId;delete second.mark
  add(D,{...second,a:pt.slice(),b:origB,off:axis-trk.h/2})
  if(fitK&&!D.items.some(o=>o.k===fitK&&o.l===trk.l&&dist(o.a,pt)<.08)){
   const w=Math.max(trk.w,item.w)*1.1,h=Math.max(trk.h,item.h)*1.1
   add(D,make(fitK,trk.l,{a:pt.slice(),w,h,off:axis-h/2,mat:trk.mat,rot:angle(trk),dir:Math.sign(Math.sin(angle(item)+(endKey==='b'?Math.PI:0)-angle(trk)))||1,elbow:false,system:network(trk)}))
  }
 }
 top();props()
}
function addJoints(list){
 const axisAt=(e,p)=>portLevel(D,e,e.b&&dist(e.b,p)<.08?1:0)
 const matches=(a,b,p)=>a.l===b.l&&network(a)===network(b)&&Math.abs(axisAt(a,p)-axisAt(b,p))<.06
 for(const e of list){
 const k=({duct:'fitduct',pipe:'fitting',tray:'trayFitting',conduit:'conduitFitting'})[e.k]
 if(!k)continue
 for(const p of [e.a,e.b]){
 const prev=D.items.find(o=>o!==e&&o.k===e.k&&matches(e,o,p)&&[o.a,o.b].some(q=>q&&dist(q,p)<.08))
 if(!prev||D.items.some(o=>o.k===k&&matches(e,o,p)&&dist(o.a,p)<.08))continue
 const turn=Math.atan2(p[1]-e.a[1],p[0]-e.a[0])
 const incoming=dist(p,prev.b)<.08?angle(prev):angle(prev)+Math.PI
 const outgoing=dist(p,e.a)<.08?angle(e):turn+Math.PI
 const cos=Math.cos(outgoing-incoming)
 const reducer=cos>.999&&(Math.abs(e.w-prev.w)>.001||e.k==='duct'&&Math.abs(e.h-prev.h)>.001)&&['pipe','conduit','duct'].includes(e.k)
 if(!reducer&&Math.abs(cos)>.22)continue
 const w=Math.max(e.w,prev.w)*1.1,h=Math.max(e.h,prev.h)*1.1
 const fitting=reducer?e.k==='duct'?{type:'Transición rectangular',transition:[[prev.w,prev.h],[e.w,e.h]]}:{type:'Reducción concéntrica',reduction:[prev.w,e.w]}:{elbow:true,bend:-1,dir:Math.sign(Math.sin(outgoing-incoming))||1}
 const joint=add(D,make(k,e.l,{a:p.slice(),w,h,off:axisAt(e,p)-D.levels[e.l].y-h/2,mat:e.mat,rot:incoming,...fitting,system:network(e)}))
 if(reducer)for(const item of [e,prev])item[dist(p,item.a)<.08?'restrictA':'restrictB']={id:joint.id,depth:w*.675}
 }
 }
}
function convertRoute(){
 const nets=connections(D).nets.filter(n=>n.ids.some(id=>S.ids.includes(id)))
 const list=D.items.filter(e=>nets.some(n=>n.ids.includes(e.id))&&['pipePlace','placeholder'].includes(e.k))
 if(!list.length)return
 return dialog('Convertir marcadores',`<p>Se convertirán ${list.length} tramos de la red. Se añadirán uniones en los giros de 90°.</p>`,()=>transact(()=>{
 for(const e of list){
 if(e.pin)throw Error('Hay marcadores bloqueados en la red.')
 e.k=e.k==='pipePlace'?'pipe':'duct';e.type=kinds[e.k][1]
 }
 addJoints(list)
 }),'Convertir')
}


function parameterDialog(){
 const keys=Object.keys(kinds).filter(k=>k!=='ifcRef'&&(!annotation(k)||k==='room')).sort((a,b)=>kinds[a][0].localeCompare(kinds[b][0]))
 const list=(D.parameters||[]).map(p=>check(p.name+' · '+p.kind+' · '+(p.shared?'Tipo':'Ejemplar'),'del_'+p.id,false)).join('')
 dialog('Parámetros de proyecto',(list?'<div class="band">Marque los parámetros que desea eliminar</div><div class="list" style="max-height:105px">'+list+'</div>':'')+'<div class="band">Añadir un parámetro</div>'+input('Nombre','name')+input('Tipo de dato','kind','Texto',['Texto','Número','Sí/No'])+input('Aplicación','scope','Ejemplar',['Ejemplar','Tipo'])+'<div class="band">Categorías</div><div class="list" style="height:195px;display:grid;grid-template-columns:1fr 1fr">'+keys.map(k=>check(kinds[k][0],'cat_'+k,cur()?cur().k===k:k==='wall')).join('')+'</div>',v=>{
 const name=v.name.trim(),categories=keys.filter(k=>v['cat_'+k])
 const remove=D.parameters.filter(p=>v['del_'+p.id])
 if(!name&&!remove.length)throw Error('Introduzca un nombre o marque un parámetro para eliminarlo.')
 if(name&&(!categories.length||D.parameters.some(p=>!remove.includes(p)&&p.name.toLowerCase()===name.toLowerCase())))throw Error('Elija una categoría y un nombre de parámetro único.')
 return transact(()=>{
 D.parameters=D.parameters.filter(p=>!remove.includes(p))
 for(const e of D.items)for(const p of remove)if(e.values)delete e.values[p.id]
 if(name)D.parameters.push({name,guid:D.sharedParams?.find(p=>p.name===name)?.guid,kind:v.kind,shared:v.scope==='Tipo',id:'p'+(++D.seq),categories})
 })
 },'Aceptar',560)
}




function demolish(list){
 const phase=D.phases.indexOf(S.phase)
 if(!list.length||list.some(e=>!e||e.pin||annotation(e.k)))return toast('Seleccione elementos de modelo sin fijar.')
 return transact(()=>{
 for(const e of list){
 if(phase<e.created)throw Error('No se puede derribar antes de la creación.')
 e.demolished=phase
 for(const o of D.items)if(o.host===e.id)o.demolished=Math.min(o.demolished??Infinity,phase)
 }
 S.ids=[]
 })
}
function linkGlobalParam(fieldKey){
 const e=cur()
 if(!e)return
 D.globalParams??=[{name:'Altura_Planta',formula:'3.30',computed:3.3},{name:'Espesor_Fachada',formula:'0.25',computed:.25}]
 const names=['<Ninguno>',...D.globalParams.map(g=>g.name)]
 dialog('Asociar parámetro global (=)',
  `<div class="band">Propiedad: ${esc(fieldKey)} · ${esc(e.type)}</div>`+
  input('Parámetro global','gp',e.globalLinks?.[fieldKey]||'<Ninguno>',names),
  v=>transact(()=>{
   e.globalLinks??={}
   if(v.gp==='<Ninguno>')delete e.globalLinks[fieldKey]
   else e.globalLinks[fieldKey]=v.gp
   applyGlobalParams(D)
  }),'Aceptar',440)
}
function backstageAction(k){
 if(k==='template')return saveBlob(JSON.stringify({...snapshot(),items:[]},null,2),D.name+'.gte','application/json')
 if(k==='titleBlock')return run('sheet')
 if(k==='annotation')return run('symbol')
 if(k==='cloudOpen')return run('collab')
 if(k==='ifcOptions'){
  D.ifcMapping??=[{gabi:'Marca',pset:'Pset_WallCommon',ifcProp:'Reference'},{gabi:'Comentarios',pset:'Pset_GABI',ifcProp:'Description'},{gabi:'Carbono',pset:'Pset_Sustainability_2027',ifcProp:'EmbodiedCarbon'}]
  return dialog('Opciones y Mapeo de parámetros IFC (Revit 2027)',
   `<div class="band">Mapeo de parámetros a PropertySets IFC4</div>
   <div class="list"><table><thead><tr><th>Parámetro GABI</th><th>IFC PropertySet</th><th>Propiedad IFC</th></tr></thead><tbody>
   ${D.ifcMapping.map(m=>`<tr><td>${esc(m.gabi)}</td><td>${esc(m.pset)}</td><td>${esc(m.ifcProp)}</td></tr>`).join('')}
   </tbody></table></div>`+input('Añadir parámetro GABI','gabi','')+input('PropertySet destino','pset','Pset_Custom')+input('Nombre IFC','ifcProp',''),
   v=>{if(v.gabi.trim())transact(()=>{D.ifcMapping.push({gabi:v.gabi.trim(),pset:v.pset.trim(),ifcProp:v.ifcProp.trim()||v.gabi.trim()})});toast('Configuración IFC guardada.')},'Guardar',580)
 }
 if(k==='saveGroup'){
  const list=selected().length?selected():D.items
  return saveBlob(JSON.stringify({...snapshot(),items:list},null,2),D.name+'-grupo.gbi','application/json')
 }
 if(k==='saveView')return output('svg')
 if(k==='dwg')return output('dwg')
 if(k==='dgn'||k==='sat')return dialog('Exportación '+k.toUpperCase(),'<p>La conversión directa a '+k.toUpperCase()+' no está disponible. Puedes guardar esta vista en formato DXF R2018.</p>',()=>{output('dxf')},'Guardar DXF')
 if(k==='usd'){
  world.rebuild(D,S)
  world.exportUSDZ().then(arr=>{saveBlob(arr,D.name+'.usdz','model/vnd.usdz+zip');toast('Exportado en formato real OpenUSD (.usdz).')}).catch(e=>toast('Error USDZ: '+e.message))
  return
 }
 if(['fbx','nwc'].includes(k)){
  world.rebuild(D,S)
  world.exportGLB().then(buf=>{saveBlob(buf,D.name+'.glb','model/gltf-binary');toast('Exportado como glTF 2.0 / GLB estándar abierto (importable en Blender, Navisworks y 3ds Max).')}).catch(e=>toast('Error GLB: '+e.message))
  return
 }
 if(k==='solar')return run('addSet_sun')
 if(k==='areaReport'){
  const rooms=D.items.filter(e=>e.k==='room')
  const rows=[['ID','Tipo','Nombre','Nivel','Área (m²)','Volumen (m³)'],...rooms.map(r=>[r.id,r.type,r.label||'',D.levels[r.l].name,num(areaOf(r)),num(areaOf(r)*r.h)])]
  return saveBlob('\ufeff'+rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(';')).join('\r\n'),D.name+'-areas.csv','text/csv')
 }
 if(k==='dgnOptions')return backstageAction('dgn')
 if(k==='dwgOptions')return dialog('Configuración de exportación DWG/DXF · R2018',input('Norma de capas','std',D.cadOptions?.standard||'AIA',['AIA','ISO 13567'])+input('Unidades','u',D.cadOptions?.units||'Metros',['Metros','Milímetros','Centímetros']),v=>{transact(()=>{D.cadOptions={standard:v.std,units:v.u}});toast('Configuración CAD guardada en el proyecto.')},'Guardar')
 if(k==='preview'||k==='setup')return dialog('Configurar impresión / Vista preliminar',input('Tamaño papel','paper','A3 (420 × 297 mm)',['A4','A3 (420 × 297 mm)','A2','A1','A0'])+input('Orientación','ori','Horizontal',['Horizontal','Vertical'])+input('Escala','sc','Ajustar a página (100%)',['Ajustar a página (100%)','Escala exacta de vista']),()=>window.print(),'Imprimir ahora')
}


