import assert from 'node:assert/strict'
import {blank,add,make,validate} from './src/model.js'
import {familyDefinition} from './src/family-definition.js'
import {solidVisibleAtDetail} from './src/family-solver.js'
import {connections} from './src/services.js'
import {buildWorldSolidForElement,computeBRepMetadata,buildCompoundPartGeo} from './src/brep-kernel.js'
import {propagateMEP} from './src/fem-mep.js'
import {validForms} from './src/formulas.js'
const near=(x,v,t=1e-6)=>assert(Math.abs(x-v)<t,x+' ≠ '+v)
const dom='Fontanería'
const base={k:'compound',type:'Colector',parts:[['W','D','H','0','0','0','Acero']],params:{W:'2',D:'1',H:'1'}}
const d=blank()
const f=familyDefinition({...base,connectors:[
 {domain:dom,system:'Agua fría',expressions:{x:'refLeft',z:0,y:'H/2',flow:'4',diameter:'.1'}},
 {domain:dom,system:'Agua caliente',expressions:{x:'refRight',z:0,y:'H/2',flow:'.5',diameter:'.08'}},
 {domain:'Electricidad',system:'Fuerza',expressions:{x:0,z:'D/2',y:0,flow:'230'}}
]})
const unit=add(d,{...f,l:0,a:[2,2],rot:Math.PI/2,off:.35})
const cold=add(d,make('pipe',0,{system:'Agua fría',a:[2,-2],b:[2,1],w:.1,h:.1,off:.8}))
const hot=add(d,make('pipe',0,{system:'Agua caliente',a:[2,3],b:[2,6],w:.08,h:.08,off:.81}))
const cable=add(d,make('cable',0,{system:'Fuerza',a:[0,2],b:[1.5,2],w:.05,h:.05,off:.325}))
for(const pipe of [cold,hot])add(d,make('fitting',0,{system:pipe.system,a:pipe===cold?pipe.a:pipe.b,h:.1,off:.8}))
add(d,make('panel',0,{a:cable.a,system:'Fuerza',off:.15,h:.4}))
validate(d)
let net=connections(d)
assert.equal(net.nets.length,3)
assert.equal(net.unconnected.length,0)
assert.equal(net.edges.get(unit.id).size,3)
near(net.nets.find(n=>n.name==='Fuerza').load,230)
near(net.nets.find(n=>n.name==='Agua fría').load,4)
near(propagateMEP(d).get(cold.id).flow,4)
const same=structuredClone(d)
const valve=same.items.find(e=>e.id===unit.id)
const changed=same.items.find(e=>e.id===hot.id)
same.items.filter(e=>e.system==='Agua caliente').forEach(e=>e.system='Agua fría')
valve.connectors[1].system='Agua fría'
const isolated=connections(same)
assert.equal(isolated.nets.length,3)
assert.equal(isolated.nets.filter(n=>n.name==='Agua fría').length,2)
assert.equal(isolated.unconnected.length,0)
const flows=propagateMEP(same)
near(flows.get(cold.id).flow,4)
near(flows.get(changed.id).flow,.5)
near(flows.get(unit.id+':0').flow,4)
near(flows.get(unit.id+':1').flow,.5)
near(flows.get(unit.id+':2').flow,230)
cold.w=.08
assert.equal(connections(d).unconnected.length,2)
cold.w=.1
unit.params.W='2.2'
validate(d)
assert.equal(connections(d).unconnected.length,4)
console.log('Tres redes independientes. Giro, cota, diámetro y desplazamiento correctos.')
for(const form of validForms.filter(f=>f.startsWith('Vacío'))){
 const f=familyDefinition({...base,parts:[['.55','.45','.6','0','0','.2','Acero',form],...base.parts],subcategories:['Corte','Cuerpo'],visibility:[{},{low:false}]})
 assert.equal(f.solids[1].subcategory,'Cuerpo')
 assert.equal(solidVisibleAtDetail(f.solids[1],'Bajo'),false)
 const voidGeo=buildCompoundPartGeo(f.solids[0])
 const tool=computeBRepMetadata(voidGeo).volumeNet
 const g=buildWorldSolidForElement(d,{...f,l:0,a:[0,0]})
 const net=computeBRepMetadata(g).volumeNet
 console.log(form,tool,net)
 assert(tool>0&&net<2&&net>0)
 near(net,2-tool,.0001)
}
