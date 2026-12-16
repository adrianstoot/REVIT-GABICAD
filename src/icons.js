import atlas from './atlas.json'
import * as icons from 'lucide'
const W='#fafbfc',B='#a7dafa',D='#667681',M='#c7ced5',A='#2b86cb'
const path=(d,c='none',s)=>`<path d="${d}" fill="${c}" ${s?'stroke="'+s+'"':''}/>`
const r=(x,y,w,h,c='none')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`
const circ=(x,y,v,c=W)=>`<circle cx="${x}" cy="${y}" r="${v}" fill="${c}"/>`
const txt=(t,x=16,y=23,size=18,c=D)=>`<text x="${x}" y="${y}" text-anchor="middle" font-family="Segoe UI" font-size="${size}" font-weight="600" fill="${c}" stroke="none">${t}</text>`
const block=(x=16,y=2,w=13,h=15,c=M)=>path(`M${x} ${y}l${w} ${w*.5} -${w} ${w*.5} -${w} -${w*.5}Z`,W)+path(`M${x-w} ${y+w*.5}l${w} ${w*.5}v${h}l-${w} -${w*.5}Z`,c)+path(`M${x} ${y+w}l${w} -${w*.5}v${h}l-${w} ${w*.5}Z`,'#9aa9b6')
const grid=(c,thick=1)=>r(4,4,24,24,c)+`<path stroke-width="${thick}" d="M12 4v24m8 0V4M4 12h24M4 20h24" stroke="${A}"/>`
const room=c=>r(3,3,26,26,W)+r(6,6,20,20,c)+path('M6 6l20 20M6 26L26 6')
const floor=block(16,6,14,5,B)+path('M7 10l14 7m-9-10 14 7M7 15l14-7M12 18l14-7','none','#689bb7')
const house=path('M3 15v9l9 5 16-8V10L13 6z',W)+path('M12 16v13l16-8V10Z',M)+path('M1 15L9 4l16 3 6 6-16 7L9 9l-5 8z','#d1d8dd')+path('M9 4l6 11 16-6-7-6z','#edf0f3')+path('M6 25v-7l4 2v7',D)
const win=path('M5 3l22 4v21L5 24z',M)+path('M8 6l16 3v16L8 22z',B)+path('M16 8v16M8 14l16 3M3 25l23 5 4-2-4-1')
const document=r(6,2,20,28,W)+path('M20 2v7h6',B)+path('M9 13h14M9 17h14M9 21h14M9 25h10')
const symbol={
 logo:path('M2 5L21 1 30 5v8l-7 1V9L10 11v12l12-1v-3l-6 1v-5l14-2v14L10 31 2 27Z','#11518c','none')+path('M9 8l21-3v7l-6 1V10L15 12v12l9-2v-3l-6 1v-4l12-2v13L9 31Z','#318dd6','none')+path('M2 5L21 1 30 5 9 8Z','#87c7f5','none'),
 select:path('M8 3v23l6-6 5 10 4-2-5-10h8z',W)+path('M9 6v17l5-5 9-1z','#e6f4fd','none'),
 wall:path('M4 3Q13 11 28 9v20Q13 31 4 22Z','#d4e4ee')+path('M4 3l5-1q8 6 21 5l-2 2Q13 11 4 3',W)+path('M28 9l2-2v19l-2 3Z',D)+path('M6 6v15q8 7 20 6','none',W),
 door:path('M6 28V4l20 2v22l-3-1V8L9 7v21Z',M)+path('M9 7l12 6v17L9 26Z','#d7e8f1')+circ(18,21,.9,'#e6aa30'),
 window:win,opening:win,sofa:block(12,4,9,13)+block(21,13,9,8,B)+block(10,16,8,7),
 column:path('M11 7h10v19q-4 5-10 0Z',M)+path('M14 8v19','none',W)+path('M9 6l7-4 8 3-7 5z',W)+path('M9 6v3l8 4 7-5V5l-7 5Z',M)+path('M11 23l-3 3 8 5 9-5-4-3v3l-5 2-5-2Z',M),
 roof:path('M2 14l8-10 13 3 7 10-10 3-5-2-6 4Z',M)+path('M2 14l7 8 6-8-5-10Z',W)+path('M15 14L23 7l7 10-10 3Z','#afcee4')+path('M4 16v6l6 6 12-4v-4l-2 1-5-4-6 6z','#e3e5e9'),
 ceiling:floor+path('M2 13v9l14 7 14-7V13','none',D),floor,site:floor,slab:floor,
 glass:path('M3 5q12 7 26 0v21q-12 6-26 0Z',B)+path('M3 12q12 7 26 0M3 19q12 7 26 0M10 8v20M17 9v20M24 7v20','none',D),
 curtain:grid('#dfedfa'),mullion:grid(W,2.4),rail:path('M2 10l27-7v4L2 14Z',B)+path('M4 14v15m5-16v14m6-16v15m6-16v15m6-17v15M3 27l25-6','none','#365e78'),
 ramp:path('M2 21l17-16 11 5-17 16z',W)+path('M13 26l17-16v7Z',M)+path('M5 21L20 7M9 23L24 9','none',A),
 stairs:path('M2 19l10 5 7-3v-4l6-2v-4l5-2-10-5-6 2v4l-6 2v4z',W)+path('M2 19v4l10 5v-4zM8 16v-4l11 5v4zM14 6l11 5v4l-11-5Z',M)+path('M12 28v-4l7-3v-4l6-2v-4l5-2v10Z','#92a9ba'),
 text:txt('A',16,27,30,'#51565a'),line:path('M4 26V5Q22 28 29 20')+r(2,23,4,4,B)+r(2,3,4,4,B)+r(26,18,4,4,B),
 group:block(16,6,9,10,B)+path('M8 2H2v28h6M24 2h6v28h-6'),
 room:room(B),area:room('#f5df7d'),separator:room(B)+path('M14 25l12-16 4 3-13 16-5 2z','#f8c159'),
 tag:room(B)+r(14,17,17,11,W)+txt('01',22,26,10),
 level:path('M1 17h28M22 10v14')+circ(22,17,7)+path('M22 10a7 7 0 0 1 7 7h-7v7a7 7 0 0 1-7-7h7z',A),
 grid:path('M8 8v22m14-22v22M2 17h28M2 25h28')+circ(8,6,4)+circ(22,6,4),
 plane:path('M4 9l24-6v20L4 29z',B)+path('M4 16l24-6M4 22l24-6M12 7v20M20 5v20','none',A),
 dim:path('M3 23L23 3M8 29L29 8M3 19l10 10M19 3l10 10M7 24L24 7M6 21l5 5M21 6l5 5')+txt('1',12,13,10,A),
 house,three:house,view:house,mass:block(),style:block(16,3,13,13,B),detail:grid('#e1e3e4'),
 plan:document+r(12,11,16,17,'#e8f3fb')+path('M15 14h10v7h-7v4h-3z',W),
 elevation:path('M2 23l14-17 14 17z',M)+r(6,23,20,4,W),
 type:block(10,3,7,9)+block(22,5,7,8,B)+r(11,17,14,13,W)+path('M14 21h8m-8 3h8m-8 3h8'),
 save:r(4,3,24,26,'#778694')+r(9,3,13,9,W)+r(8,17,16,12,W)+r(17,4,3,7,D)+path('M11 21h10m-10 4h10'),
 open:path('M2 7h10l4 4h12v16H2Z',M)+path('M2 27l5-13h24l-5 13z','#e3edf6'),
 new:document,sheet:document,schedule:grid(W)+r(4,4,24,6,B),beam:path('M2 12l18-9 10 5-18 10z',W)+path('M2 12v10l10 6V18z',M)+path('M12 28V18l18-10v10Z','#a5b5c3'),
 pipe:path('M6 17L22 4q10-2 8 9L12 28Z',M)+circ(9,22,6)+circ(9,22,4,'#748598'),
 duct:path('M3 13l17-9 9 5v10l-17 9-9-5z',M)+path('M3 13l9 5 17-9M12 18v10')+path('M5 16l5 3v6l-5-3z',D),
 truss:path('M2 23l14-16 14 16Z',W)+path('M3 23h26M16 7v16L9 16v7m7 0 7-7v7','none',A),
 materials:circ(16,16,13,'#cbd2d8')+path('M4 11h24M4 21h24M11 4v24M21 4v24M3 16h26M16 3v26')+r(11,11,5,5,D)+r(16,16,5,5,D)+r(6,16,5,5,D)+r(16,6,5,5,D)+r(21,11,5,5,D)+r(11,21,5,5,D),
 thin:path('M4 7h24M4 16h24M4 25h24','none',D)+path('M16 2h4L11 30H7Z',A,A),
 ruler:path('M2 18h28v8H2z','#f9cc62')+path('M6 18v5m4-5v3m5-3v5m5-5v3m5-3v5M3 9h26M7 5L3 9l4 4M25 5l4 4-4 4'),
 delete:path('M4 8l4-4 8 8 8-8 4 4-8 8 8 8-4 4-8-8-8 8-4-4 8-8z','#e6604c','#ac3321'),
 move:path('M16 1l5 6h-3v7h7v-3l6 5-6 5v-3h-7v7h3l-5 6-5-6h3v-7H7v3l-6-5 6-5v3h7V7h-3Z',D),
 copy:circ(9,10,7)+circ(23,23,7,B)+path('M17 7h7v9m-4-5 4 5 4-5'),
 cut:document+path('M8 20h16l-8 7z',B),check:path('M3 16l8 8L29 5','none','#459e38'),
 light:circ(16,13,10,'#ffe27c')+r(12,22,8,6,D),
 import:document+path('M1 10h10V5l10 9-10 9v-5H1Z','#4093e5'),
 export:document+path('M11 14h10V9l10 9-10 9v-5H11Z','#4093e5')
}
const alt={footing:'mass',table:'floor',tray:'duct',cable:'pipe',ref:'line',props:'type',legend:'plan',section:'elevation',dxf:'export',obj:'export',stl:'export',detailLine:'line'}
function secondary(key){
 const item=icons[key]||icons.Box
 return item[2].map(([tag,attr],i)=>`<${tag} ${Object.entries(attr).map(([k,v])=>`${k}="${v}"`).join(' ')} stroke="${i===1?'#2685bf':'#434e5b'}" fill="${['rect','circle','polygon'].includes(tag)?i%2?'#abd7f5':'#f9fcff':'none'}"/>`).join('')
}
export function icon(name,size=16){
 if(Object.hasOwn(atlas,name))return `<img draggable="false" class="ico pixel" width="${size}" height="${size}" src="data:image/png;base64,${atlas[name]}" alt="">`
 const data=symbol[name]||symbol[alt[name]]
 return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 ${data?'32 32':'24 24'}" stroke="#404a56" stroke-width="${data?size>23?1.12:1.55:1.7}" stroke-linejoin="round" stroke-linecap="round" fill="none" aria-hidden="true">${data||secondary(name)}</svg>`
}
