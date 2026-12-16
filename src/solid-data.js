export function wallKey(d,e){
 const L=Math.hypot(e.b[0]-e.a[0],e.b[1]-e.a[1])
 return JSON.stringify([+L.toFixed(7),e.w,e.h,e.curve,e.slantedDeg,e.cutBy,e.bars,d.items.filter(t=>e.id!=null&&t.host===e.id).map(t=>[t.id,t.t,t.off,t.w,t.h])])
}
export function roofLinkKey(d,e,roof){
 return JSON.stringify([e.a,e.b,d.levels[e.l].y+e.off,roof?.a,roof?.b,roof&&d.levels[roof.l].y+roof.off,roof?.occt?.recipe])
}
export function featureKey(d,e){
 return JSON.stringify([e.k,wallKey(d,e),!['wall','beam'].includes(e.k)?[e.b[0]-e.a[0],e.b[1]-e.a[1]]:null,e.topoPoints?[e.a,e.off,e.topoPoints,e.grades]:null,e.poly,e.roofSlope,e.roofStyle])
}
export function checkSolid(d,e){
 const a=e.occt
 if(!a)return
 if((a.recipe?!['wall','beam','mass','site','roof','floor','ceiling'].includes(e.k):e.k!=='wall')||!a.positions?.length||a.positions.length%3||!a.indices?.length||a.indices.length%3||!Number.isFinite(a.volume)||a.volume<=0||!a.positions.every(Number.isFinite)||a.indices.some(i=>!Number.isSafeInteger(i)||i<0||i>=a.positions.length/3))throw Error('Sólido OCCT incorrecto.')
 if(a.recipe?.op==='abut'&&roofLinkKey(d,e,d.items.find(r=>r.id===e.attachRoofId))!==a.roofKey)throw Error('Recalcula o desenlaza la coronación del muro #'+e.id+'.')
 if(a.recipe&&featureKey(d,e)!==a.key)throw Error('Recalcula el sólido OCCT #'+e.id+' con las nuevas dimensiones.')
 if(!a.recipe&&wallKey(d,e)!==a.key)throw Error('Restablece el perfil OCCT del muro #'+e.id+' antes de cambiar sus cotas o huecos.')
}
