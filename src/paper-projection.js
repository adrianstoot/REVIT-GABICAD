import {documentationWorld} from './scene.js'
import {computeVectorSectionSlice} from './section-vector.js'
import {denominator,linePens} from './pen-table.js'
import {esc} from './plan.js'

export const projectedBase=k=>['section','north','south','east','west','three','mep'].includes(k)
const cache=new WeakMap()
export function drawingProjection(d,view,s={}){
 const state={...s,...d.views?.[view],view}
 if((state.base||view)==='mep'&&!state.cats?.length)state.cats=['tree','plant','site','pool']
 // Camera changes and edits to hosted elements, levels or pending OCCT solids invalidate the drawing.
 const snapshot=JSON.stringify([d.items,d.levels,d.colors,d.phases,d.designOptions,d.worksharing,state.base||view,state.cutA,state.cutB,state.cut,state.flip,state.farClip,state.cam?.yaw,state.cam?.tilt,state.hidden,state.isolate,state.cats,state.detail,state.phase,state.phaseFilter,state.visible?d.items.filter(e=>state.visible(e)).map(e=>e.id):null])
 let entries=cache.get(d)
 if(!entries){entries=new Map();cache.set(d,entries)}
 if(entries.get(view)?.snapshot===snapshot)return entries.get(view).result
 const world=documentationWorld(d,state)
 const slice=computeVectorSectionSlice(d,state,world),{uMin,uMax,yMin,yMax}=slice.extents
 const result={slice,cx:(uMax+uMin)/2,cy:(yMax+yMin)/2,width:uMax-uMin,height:yMax-yMin}
 if(snapshot.length<8e6){
  if(entries.size>=4)entries.delete(entries.keys().next().value)
  entries.set(view,{snapshot,result})
 }
 return result
}
export function paperDiagram(d,view,s){
 const {slice,cx,cy,width,height}=drawingProjection(d,view,s)
 const scale=d.views?.[view]?.scale||s.scale,fac=1000/denominator(scale),pens=linePens(d,scale)
 const w=width*fac+12,h=height*fac+12
 const at=([u,y])=>((u-cx)*fac).toFixed(3)+' '+((cy-y)*fac).toFixed(3)
 const strokes=slice.visibleEdges.map(({a,b})=>'M'+at(a)+'L'+at(b)).join('')
 const paths=slice.cutSolids.map(c=>`<path fill="#d0d4d7" fill-rule="evenodd" stroke-width="${pens[4]}" d="${c.polys.map(r=>'M'+r.map(at).join('L')+'Z').join('')}"/>`).join('')
 const levels=slice.basis.iso?'':d.levels.map(l=>`<g transform="translate(0 ${(cy-l.y)*fac})"><path d="M${-w/2} 0h${w}" stroke="#546577" stroke-dasharray="4 1 1 1" stroke-width=".1"/><text x="${-w/2}" y="-1" font-size="2.1" stroke="none" fill="#43556b">${esc(l.name)}  ${l.y.toFixed(2)}</text></g>`).join('')
 return {w,h,scale,svg:`<g class="hlr-sheet" stroke="#181e24" fill="none" stroke-linejoin="round"><path stroke-width="${pens[1]}" d="${strokes}"/>${paths}${levels}</g>`}
}
