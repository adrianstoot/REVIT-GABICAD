export const defaultPens=[.08,.13,.18,.25,.35,.50,.70,1,1.4,2,2.8,4,5,6,8,10]
export function denominator(scale){
 const v=Number(String(scale??'').split(':').pop().trim().replace(',','.'))
 return Number.isFinite(v)&&v>0?v:100
}
export function linePens(d,scale){
 const t=d.scaleWeights||{},n=denominator(scale)
 const keys=Object.keys(t).map(Number).filter(x=>x>0&&Array.isArray(t[x])&&t[x].length===16)
 if(!keys.length)return d.lineWeights||defaultPens
 return t[keys.sort((a,b)=>Math.abs(a-n)-Math.abs(b-n)||a-b)[0]]
}
