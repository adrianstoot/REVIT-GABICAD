import apiTypes from '../metadata/api-types.json'
import apiEnums from '../metadata/api-enums.json'
import post from '../metadata/PostableCommand.json'
import parameters from '../metadata/BuiltInParameter.json'
import categories from '../metadata/BuiltInCategory.json'
import ids from '../metadata/commands-es.json'
import {labels} from './classic'
import {esc} from './plan'
import {commands} from './ribbon'
const explicit={startView:'StartingView',viewTemplate:'ManageViewTemplates',viewFilter:'Filters',rebar:'ShapeDrivenRebar',rebarArea:'StructuralAreaReinforcement',cover:'EditRebarCover',coverConfig:'RebarCoverSettings',rebarConfig:'ReinforcementSettings',coordChange:'CoordinationModelChanges',phase:'Phases',demolish:'Demolish',ductCheck:'CheckDuctSystems',pipeCheck:'CheckPipeSystems',cableCheck:'CheckCircuits',panels:'PanelSchedules',duplicate:'DuplicateView',convertFlex:'ConvertToFlexDuct',saveSelection:'SaveSelection',selectionIds:'IdsOfSelection',loadSelection:'LoadSelection',editSelection:'EditSelection',selectId:'SelectById',params:'ProjectParameters',ifc:'LinkIFC',ifcOut:'ExportIFC',linkcad:'LinkCAD',links:'ManageLinks',multiRoute:'MultiPointRouting',pipePlace:'PipePlaceholder',placeholder:'DuctPlaceholder',trayFitting:'CableTrayFitting',fitduct:'DuctFitting',fitting:'PipeFitting',beamSys:'AutomaticBeamSystem',areaTag:'AreaTag',spaceTag:'SpaceTag',multiTag:'MultiCategoryTag',materialTag:'MaterialTag',categoryTag:'TagByCategory',allTags:'TagAllNotTagged',parallel:'ParallelPipes',parallelC:'ParallelConduits',wall:'ArchitecturalWall',door:'Door',column:'ArchitecturalColumn',window:'Window',sofa:'PlaceAComponent',roof:'RoofByFootprint',floor:'ArchitecturalFloor',ceiling:'AutomaticCeiling',curtain:'CurtainGrid',mullion:'CurtainWallMullion',line:'ModelLine',text:'ModelText',group:'CreateGroup',tag:'RoomTag',opening:'WallOpening',level:'Level',grid:'Grid',ref:'ReferencePlane',structwall:'StructuralWall',truss:'StructuralTrusses',slab:'StructuralFloor',footing:'Isolated',fabrication:'FabricationPart',networks:'SystemBrowser',three:'Default3DView',plan:'FloorPlan',elevation:'BuildingElevation',sheet:'NewSheet',schedule:'ScheduleOrQuantities',quant:'MaterialTakeoff',dim:'AlignedDimension',linear:'LinearDimension',note:'Text',props:'TogglePropertiesPalette',type:'TypeProperties',ruler:'MeasureBetweenTwoReferences',hide:'HideElements',hideCat:'HideCategory',mirror:'MirrorDrawAxis',trim:'TrimOrExtendToCorner',info:'ProjectInformation',new:'NewProject',open:'OpenProject',saveas:'SaveAsProject',family:'NewFamily',keys:'KeyboardShortcuts',units:'ProjectUnits',browser:'ProjectBrowser',clipboard:'CopyToClipboard',cut:'CutToClipboard',paste:'PasteFromClipboard',tile:'TileViews',single:'TabViews',reveal:'ToggleRevealHiddenElementsMode',visibility:'VisibilityOrGraphics',dxf:'ExportCADFormatsDXF',obj:'ExportCADFormatsOBJ',stl:'ExportCADFormatsSTL',csv:'ExportReportsSchedule',site:'Toposolid',tree:'SiteComponent',energy:'EnergyModelSettings',energyView:'CreateEnergyModel',sizing:'MEPSizingCalculator'}
const normalize=t=>t?.replace(/[^a-z0-9]/gi,'').toLowerCase()
export const codes={}
for(let k of new Set([...Object.keys(commands),...Object.keys(explicit)])){
 const name=explicit[k]||Object.keys(post).find(c=>normalize(c)===normalize(labels[k]||k))
 if(name&&Object.hasOwn(post,name))codes[k]=name
}
export function inspector(dialog,modal,enabled,run){
 const sources={'PostableCommand':post,BuiltInCategory:categories,BuiltInParameter:parameters,'Atajos · PDF':ids,'Tipos y miembros':apiTypes,'Enumeraciones':apiEnums}
 dialog('GABI · API Revit 2027.4',`<label><select id="apiGroup">${Object.keys(sources).map(k=>`<option>${k}</option>`).join('')}</select><input id="apiQuery" autofocus placeholder="Nombre, ID o atajo"></label><p id="count"></p><div class="list"><table><thead><tr><th>Nombre</th><th>ID / valor</th><th>GABI</th></tr></thead><tbody id="apiRows"></tbody></table></div><p>La columna GABI abre las operaciones locales relacionadas. El complemento nativo puede solicitar los comandos PostableCommand dentro de Revit, según el contexto.</p>`,null,'',790)
 const $=id=>modal.querySelector('#'+id)
 function fill(){
 const q=$('apiQuery').value.trim().toLowerCase(),source=sources[$('apiGroup').value],extended=source===apiTypes||source===apiEnums
 const entries=Object.entries(source).filter(([k,v])=>!q||[k,v.name,v.keys,extended?JSON.stringify(v):v].join(' ').toLowerCase().includes(q))
 const head=modal.querySelectorAll('th')
 head[1].textContent=extended?'Miembros':'ID / valor'
 head[2].textContent=extended?'Total':'GABI'
 if(extended){
 const rows=entries.map(([key,v],i)=>{
 const length=source===apiEnums?Object.keys(v).length:(v.methods?.length||0)+(v.properties?.length||0)
 return `<tr><td>${esc(key)}</td><td><details data-entry="${i}"><summary style="cursor:pointer">Ver</summary></details></td><td>${length}</td></tr>`
 })
 $('count').textContent=entries.length+' registros'
 $('apiRows').innerHTML=rows.join('')
 for(const el of $('apiRows').querySelectorAll('details'))el.ontoggle=()=>{
 if(!el.open||el.children.length>1)return
 const [,v]=entries[+el.dataset.entry]
 const members=source===apiEnums?Object.entries(v).map(([k,value])=>k+' = '+value):[...(v.properties||[]),...(v.methods||[]).map(k=>k+'()')]
 const content=document.createElement('div')
 content.style.cssText='max-height:250px;max-width:380px;overflow:auto;white-space:pre;font:12px Consolas,monospace;user-select:text'
 content.textContent=members.join('\n')||'Sin miembros publicados en el índice.'
 el.append(content)
 }
 return
 }
 $('count').textContent=entries.length+' registros'
 $('apiRows').innerHTML=entries.map(([key,v])=>{
 const cmd=typeof v==='object'?Object.keys(commands).find(k=>commands[k].short&&commands[k].short===v.keys):Object.keys(codes).find(k=>codes[k]===key)
 return `<tr><td>${esc(v.name||key)}</td><td>${esc(v.name?key+'  '+v.keys:v)}</td><td>${cmd&&enabled(cmd)?`<button class="link" data-c="${cmd}" type="button">${esc(commands[cmd]?.name||key)}</button>`:'—'}</td></tr>`
 }).join('')
 }
 $('apiGroup').onchange=fill;$('apiQuery').oninput=fill;fill()
}
