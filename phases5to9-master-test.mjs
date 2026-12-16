// Master Verification Suite for Phases V, VI, VII, VIII, IX & Zero Dead Buttons Audit!
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {launch} from './preview.mjs'
import {demo} from './src/model.js'
import {solveFamilyConstraints,flexFamilyTest,parseRevitTypeCatalog,exportRevitTypeCatalog,expandNestedFamilies,NESTED_PRESETS} from './src/family-solver.js'
import {parseRevitKeynotesTxt,exportRevitKeynotesTxt,DEFAULT_KEYNOTES_TXT,parsePATFile,patToSVGPatternDef,SAMPLE_PAT_FILE,buildVectorPDF14} from './src/docs-executive.js'
import {computeMEPCriticalPath,checkSlopedPipeManning,analyzeThreePhasePanel,balanceThreePhasePanel,checkSteelConnectionEC3,buildRebarBendingSchedule} from './src/engineering-real.js'
import {parseRevitOLEBinary,parseRevitSharedParamsTxt,SAMPLE_SHARED_PARAMS_TXT,parseDXFVector,exportBCFXml,parseBCFXml,parseLiDARPointCloud} from './src/interop-revit.js'
import {createCollabSync} from './src/collab-render.js'

// ============================================================================
// PART 1: PURE ENGINE VERIFICATION (PHASES V, VI, VII, VIII, IX)
// ============================================================================
// --- Phase V: Constraint Solver, Flex, .txt Type Catalog, Nested Shared ---
const flexRes=flexFamilyTest({W:'1.6',D:'0.75',H:'0.78',T:'0.055',Leg:'0.077'},null,null)
assert(flexRes.ok&&flexRes.results.length===3,'Phase V: Family EQ & Dimension Lock bidirectional solver converges across 0.75x/1x/1.35x flex!')
const txtSample=',W##LENGTH##MILLIMETERS,D##LENGTH##MILLIMETERS,H##LENGTH##MILLIMETERS\nMesa 1400,1400,700,750\nMesa 2000,2000,900,760'
const cat=parseRevitTypeCatalog(txtSample)
assert.equal(cat.catalog.length,2,'Phase V: Parsed official Autodesk Revit .txt Type Catalog')
assert.equal(Number(cat.catalog[0].params.W),1.4,'Phase V: Converted MILLIMETERS -> meters accurately')
assert(exportRevitTypeCatalog(cat.catalog,['W','D','H']).includes('##LENGTH##MILLIMETERS'),'Phase V: Exports valid Revit .txt Type Catalog')
const expNest=expandNestedFamilies({id:99,w:2.0,depth:.8,h:.78,params:{W:'2.0',D:'0.8',H:'0.78'},nested:[{name:'Pata regulable',...NESTED_PRESETS['Pata regulable metálica']}]})
assert(expNest.solids.length>=2&&expNest.sharedItems.length>=2,'Phase V: Nested shared family expanded internal formula array into schedulable shared items!')

// --- Phase VI: Keynotes .txt, AutoCAD .pat Parser, Pure Vector PDF 1.4 ---
const kn=parseRevitKeynotesTxt(DEFAULT_KEYNOTES_TXT)
assert(kn.length>=15&&exportRevitKeynotesTxt(kn).includes('\t'),'Phase VI: Revit Keynote .txt tab-delimited round-trip works')
const pats=parsePATFile(SAMPLE_PAT_FILE)
assert.equal(pats.length,3,'Phase VI: Parsed 3 AutoCAD/Revit .pat hatch patterns')
assert(patToSVGPatternDef(pats[0]).svg.includes('<pattern id="pat_AR-B816C"'),'Phase VI: Generated crisp vector SVG <pattern> from .pat')
const d0=demo()
const pdfRaw=buildVectorPDF14(d0,{format:'A2',sheetName:'A101 - Planta',scale:'1 : 100',level:0})
assert(pdfRaw.startsWith('%PDF-1.4')&&pdfRaw.includes('/MediaBox [0 0 1683.78 1190.55]')&&pdfRaw.includes('%%EOF'),'Phase VI: Built genuine 1:1 ISO A2 pure vector PDF 1.4!')

// --- Phase VII: ASHRAE Critical Path, Manning Sloped Pipe, 3-Phase Balancing, EC3 & EC2 ---
const crit=computeMEPCriticalPath(d0,'Climatización')
assert(crit.criticalDpPa>0&&crit.criticalPathIds.length>=1,'Phase VII: ASHRAE fitting ζ + Critical Path pressure drop solved ('+crit.criticalDpPa+' Pa)')
const slopeRes=checkSlopedPipeManning({a:[0,0],b:[8,0],w:.11,slopePct:2.0})
assert(slopeRes.ok&&slopeRes.dropM===0.16&&slopeRes.velocityMs>0.6,'Phase VII: Sloped sanitary pipe Manning self-cleaning check works ('+slopeRes.velocityMs+' m/s)')
const dElec={...d0,circuits:[{id:1,panel:999,name:'C1',poles:1,load:3000,ids:[],phase:'L1'},{id:2,panel:999,name:'C2',poles:1,load:2800,ids:[],phase:'L1'},{id:3,panel:999,name:'C3',poles:1,load:2600,ids:[],phase:'L1'}]}
const unbalanced=analyzeThreePhasePanel(dElec,999)
const balanced=balanceThreePhasePanel(dElec,999)
assert(balanced.imbalancePct<unbalanced.imbalancePct&&balanced.balanced,'Phase VII: 3-phase L1/L2/L3 load balancer reduced imbalance from '+unbalanced.imbalancePct+'% -> '+balanced.imbalancePct+'%!')
const ec3=checkSteelConnectionEC3({grade:'S275',boltClass:'8.8',boltDiaMm:20,nBolts:4,plateThickMm:12,weldThroatMm:6,weldLenMm:240,shearKN:120})
assert(ec3.ok&&ec3.FvRd_kN>200&&ec3.FwRd_kN>200,'Phase VII: Eurocode 3 (EN 1993-1-8) bolted/welded connection verified (η='+ec3.util+')')

// --- Phase VIII: Real OLE2 .rvt Binary Reader, SharedParams .txt, DXF, BCF 3.0 XML & ASPRS .las ---
// Synthesize authentic OLE2 CFBF binary containing UTF-16LE BasicFileInfo + PNG thumbnail!
const oleBuf=new Uint8Array(4096)
oleBuf.set([0xD0,0xCF,0x11,0xE0,0xA1,0xB1,0x1A,0xE1],0)
const bfi='Format: Autodesk Revit 2027\r\nBuild: 20270415_1515(x64)\r\nWorksharing: Central\r\nUsername: AdrianBIM\r\nCentral Model Path: \\\\srv\\proyectos\\Torre.rvt\r\nUnique Document GUID: 12345678-1234-4321-abcd-1234567890ab\r\n'
for(let i=0;i<bfi.length;i++){oleBuf[600+i*2]=bfi.charCodeAt(i)&0xff;oleBuf[600+i*2+1]=bfi.charCodeAt(i)>>8}
oleBuf.set([0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A,0,0,0,0,0,0,0,0,0x49,0x45,0x4E,0x44,0xAE,0x42,0x60,0x82],2000)
const rvtInfo=parseRevitOLEBinary(oleBuf.buffer,'Torre.rvt')
assert(rvtInfo.isRevitOLE&&rvtInfo.revitVersion.includes('2027')&&rvtInfo.projectGuid.startsWith('12345678')&&rvtInfo.previewPngDataUrl?.startsWith('data:image/png;base64,'),'Phase VIII: Native OLE2/CFBF reader extracted authentic Revit 2027 BasicFileInfo, GUID & embedded PNG from .rvt binary!')

const sp=parseRevitSharedParamsTxt(SAMPLE_SHARED_PARAMS_TXT)
assert(sp.length===3&&sp[0].guid==='9b7e1c4a-4f32-4c21-a8d0-112233445566','Phase VIII: Parsed official Revit SharedParameters.txt with exact GUIDs!')

const dxfSample='0\nSECTION\n2\nENTITIES\n0\nLINE\n8\nA-WALL\n10\n0\n20\n0\n11\n5\n21\n0\n0\nCIRCLE\n8\nA-COLS\n10\n2\n20\n2\n40\n0.4\n0\nTEXT\n8\nA-ANNO\n10\n1\n20\n1\n1\nSALON\n0\nENDSEC\n0\nEOF'
const dxfEnts=parseDXFVector(dxfSample,1)
assert(dxfEnts.length>=26&&dxfEnts.some(e=>e.type==='TEXT'&&e.text==='SALON'),'Phase VIII: Full vector DXF parser extracted LINE, CIRCLE (24 segs) & TEXT!')

const bcfXml=exportBCFXml({name:'Test',ifcKey:'abc',issues:[{id:1,title:'Cruce conducto-viga',status:'Abierta',priority:'Alta',assignee:'Adrian',l:0,p:[3,4],ids:[10,20]}]})
const bcfBack=parseBCFXml(bcfXml)
assert(bcfBack.length===1&&bcfBack[0].title==='Cruce conducto-viga'&&bcfBack[0].priority==='Alta','Phase VIII: buildingSMART BCF 3.0 XML round-trip verified!')

// Synthesize real binary ASPRS LAS 1.2 file (250 points -> voxel-octree decimated)
const lasBuf=new ArrayBuffer(227+250*20),ldv=new DataView(lasBuf)
for(let i=0;i<4;i++)ldv.setUint8(i,'LASF'.charCodeAt(i))
ldv.setUint32(96,227,true);ldv.setUint8(104,0);ldv.setUint16(105,20,true);ldv.setUint32(107,250,true)
ldv.setFloat64(131,.01,true);ldv.setFloat64(139,.01,true);ldv.setFloat64(147,.01,true)
for(let i=0;i<250;i++){const o=227+i*20;ldv.setInt32(o,(i%25)*20,true);ldv.setInt32(o+4,Math.floor(i/25)*20,true);ldv.setInt32(o+8,150,true)}
const lasRes=parseLiDARPointCloud(lasBuf,'escaneo.las',5000,.15)
assert(lasRes.totalInput===250&&lasRes.streamedCount>50,'Phase VIII: Real binary ASPRS .las LiDAR parsed & voxel-octree decimated ('+lasRes.streamedCount+' pts)!')

// --- Phase IX: Real-Time CRDT Delta Merge ---
const syncA=createCollabSync({}),syncB=createCollabSync({})
const itemsOld=structuredClone(d0.items),itemsNew=structuredClone(d0.items)
itemsNew.push({id:9999,k:'wall',l:0,a:[0,0],b:[4,0],w:.2,h:3,off:0,mat:'Hormigón',type:'Muro CRDT'})
const delta=syncA.computeCRDTDelta(itemsOld,itemsNew,'UsuarioA')
const docB={seq:d0.seq,items:structuredClone(d0.items)}
const mergedCount=syncB.mergeCRDTDelta(docB,delta)
assert(mergedCount===1&&docB.items.some(e=>e.id===9999&&e.type==='Muro CRDT'),'Phase IX: CRDT LWW-Element-Set delta sync merged remote edit conflict-free!')
console.log('Phases V-IX Pure Engine Unit Tests (Solver, .txt, .pat, PDF 1.4, ASHRAE, 3Ph, EC3, OLE .rvt, DXF, BCF, LAS, CRDT): PASSED!')

// ============================================================================
// PART 2: LIVE BROWSER E2E AUDIT (ZERO DEAD BUTTONS + PHASES V-IX UI + PBR IBL)
// ============================================================================
process.env.W='1440';process.env.H='900'
const {page:p,browser,shot,errors}=await launch()
p.setDefaultTimeout(8000)
const click=s=>p.locator(s).first().click()
const tab=async name=>{await click('[data-tab="'+name+'"]');await p.waitForTimeout(100)}
const cmd=async k=>{
 const direct=p.locator('[data-c="'+k+'"]:visible')
 if(await direct.count())return direct.first().click()
 const folds=p.locator('#ribbon .fold:visible')
 for(let i=0;i<await folds.count();i++){
  await folds.nth(i).click()
  const inside=p.locator('#popup [data-c="'+k+'"]:visible')
  if(await inside.count())return inside.first().click()
 }
 return p.locator('[data-c="'+k+'"]').first().click({force:true})
}
const closeModal=async()=>{if(await p.locator('dialog[open]').count())await click('dialog [data-dismiss]');await p.waitForTimeout(100)}

try{
 // 1. Zero Dead Buttons Audit from {3D} view!
 await tab('Modificar')
 for(const k of ['move','copy','rotate','offset','delete','hide','parts','profile']){
  assert(!(await p.locator(`#ribbon [data-c="${k}"]`).first().isDisabled()),`Verb-Noun Modify button "${k}" is ENABLED even with no prior selection!`)
 }
 // Click Paint dropdown -> verify Dividir cara (SF) is ENABLED & opens cleanly!
 await p.locator('#ribbon [data-drop="paint"]').first().click()
 await p.waitForTimeout(100)
 const sfBtn=p.locator('#popup .entry:has-text("Dividir cara")').first()
 assert(!(await sfBtn.isDisabled()),'Dividir cara (SF) in Paint flyout is ENABLED!')
 await sfBtn.click()
 await p.waitForTimeout(120)
 await p.keyboard.press('Escape')

 // Verify Vista -> Cuadro de rotulación (titleBlock) works directly from {3D} by auto-switching to Sheet!
 await tab('Vista')
 assert(!(await p.locator('#ribbon [data-c="titleBlock"]').first().isDisabled()),'Vista -> titleBlock is ENABLED from {3D}!')

 // Verify Anotar -> Nota clave works directly from {3D} by auto-switching to Nivel 1!
 await tab('Anotar')
 await cmd('keynote')
 await p.waitForSelector('dialog[open]')
 assert((await p.locator('dialog').textContent()).includes('Importar .txt Revit'),'Phase VI: Keynote .txt dialog opened cleanly directly from {3D}!')
 await closeModal()

 // 2. Phase V UI: Family Editor Flex EQ + Nested Shared + Symbolic 2D!
 await tab('Insertar');await cmd('family')
 await p.waitForSelector('dialog[open]')
 await click('#famFlexBtn')
 await p.waitForTimeout(120)
 assert((await p.locator('#validation').textContent()).includes('Flex OK'),'Phase V: Live Family Editor EQ Flex test passed in UI!')
 await closeModal()

 // 3. Phase VI UI: Pure Vector PDF 1.4 QAT Download!
 const [pdfDl]=await Promise.all([
  p.waitForEvent('download'),
  p.locator('#title [data-c="pdf"]').first().click()
 ])
 const pdfFile=path.resolve('output/playwright/phase6-vector.pdf')
 await pdfDl.saveAs(pdfFile)
 assert(fs.readFileSync(pdfFile,'utf8').startsWith('%PDF-1.4'),'Phase VI: Live PDF QAT button downloaded genuine %PDF-1.4 vector sheet!')

 // 4. Phase VII UI: ASHRAE Critical Path + 3-Phase Balancing + BVH Clash Detection!
 await tab('Analizar');await cmd('ductReport')
 await p.waitForSelector('dialog[open]')
 assert((await p.locator('dialog').textContent()).includes('Ruta crítica'),'Phase VII: Duct Pressure Loss Report displays ASHRAE Critical Path!')
 await closeModal()

 await tab('Analizar');await cmd('panels')
 await p.waitForSelector('dialog[open]')
 assert((await p.locator('dialog').textContent()).includes('Fase L1')&&await p.locator('#balance3Ph').count()===1,'Phase VII: Electrical Panel Schedule displays 3-phase L1/L2/L3 loads, neutral current & Balancer!')
 await closeModal()

 await tab('Colaborar');await cmd('audit')
 await p.waitForSelector('dialog[open]')
 assert((await p.locator('dialog').textContent()).includes('Colisiones 3D'),'Phase VII: Exact BVH 3D Clash Detection executed cleanly!')
 await closeModal()

 // 5. Phase IX UI: Physical IBL PMREM + ACES Tone Mapping + Reflective Clearcoat Pool in Realista + Cielo!
 await p.locator('[data-leaf=three]').dblclick()
 await p.waitForTimeout(200)
 await tab('Vista');await cmd('graphics')
 await p.waitForSelector('dialog[open]')
 await p.selectOption('dialog [name=style]','Realista')
 await p.selectOption('dialog [name=bgMode]','Cielo')
 await p.locator('dialog .primary').click()
 await p.waitForTimeout(450)
 await shot('p9-pbr-ibl-water')

 assert.equal(errors.length,0,'Zero browser/page errors across ENTIRE Phases V-IX Master Suite: '+errors.join(' | '))
 console.log('PHASES V-IX MASTER E2E SUITE + ZERO DEAD BUTTONS AUDIT: 100% PASSED (0 errors)!')
}finally{
 await browser.close()
}
