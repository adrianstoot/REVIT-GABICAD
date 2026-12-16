import {priceSource,reprice} from './bc3-bank.js'

export function costBreakdown(row,save){
 const original=priceSource(row.source),flat=[]
 const modal=document.createElement('dialog')
 modal.id='priceEditor'
 modal.innerHTML=`<div class="priceTitle">Editar descompuesto<button type="button" aria-label="Cerrar">×</button></div>
 <div class="priceHeading"><b></b><small></small></div>
 <div class="breakdownArea"><table><thead><tr><th>Referencia y concepto</th><th>Ud.</th><th>Factor</th><th>Rendimiento</th><th>Precio unitario</th><th>Importe</th></tr></thead><tbody></tbody></table></div>
 <div class="priceSummary"><span></span><b></b></div>
 <div class="priceFooter"><output></output><button type="button" class="standard" id="acceptBreakdown">Aplicar a la partida</button><button type="button" class="standard" id="exitBreakdown">Cancelar</button></div>`
 const find=s=>modal.querySelector(s)
 find('.priceHeading b').textContent=original.code+'  ·  '+row.title
 find('.priceHeading small').textContent=original.file+'    /    Precio anterior '+row.price.toFixed(2)+' € por '+row.unit
 find('.priceTitle button').onclick=find('#exitBreakdown').onclick=()=>modal.close()
 modal.onclose=()=>modal.remove()
 const number=n=>Number(n).toLocaleString('es-ES',{maximumFractionDigits:8})
 function visit(node,depth){
  for(const p of node.parts||[]){
   const tr=find('tbody').insertRow(),title=tr.insertCell()
   title.style.paddingLeft=10+16*depth+'px'
   const code=document.createElement('b')
   code.textContent=p.code+'  '
   title.append(code,p.title||'')
   tr.insertCell().textContent=p.percent?'%':p.unit||''
   const inputs={}
   function input(name,label,v){
    const el=document.createElement('input')
    el.value=String(v).replace('.',',')
    el.setAttribute('aria-label',label+' '+p.code)
    el.inputMode='decimal'
    el.autocomplete='off'
    inputs[name]=el
    tr.insertCell().append(el)
   }
   input('factor','Factor',p.factor??1)
   input('yieldRate','Rendimiento',p.yieldRate??p.qty)
   if(!p.parts?.length&&!p.percent)input('price','Precio',p.price)
   else tr.insertCell()
   tr.insertCell()
   tr.classList.toggle('subtotal',!!p.parts?.length)
   flat.push({p,tr,inputs})
   visit(p,depth+1)
  }
 }
 visit(original,0)
 const apply=find('#acceptBreakdown')
 const total=find('.priceSummary b'),label=find('.priceSummary span')
 function update(){
  try{
   for(const {p,inputs} of flat)for(const [key,el] of Object.entries(inputs)){
    const input=el.value.trim().replace(',','.')
    const ok=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(input)&&Math.abs(+input)<=1e10
    el.setAttribute('aria-invalid',!ok)
    if(!ok)throw Error('Revisa '+el.getAttribute('aria-label'))
    p[key]=+input
   }
   const price=reprice(original)
   for(const {p,tr,inputs} of flat){
    if(!inputs.price)tr.cells[4].textContent=number(p.price)
    tr.cells[5].textContent=number(p.amount)
   }
   total.textContent=number(price)+' € / '+row.unit
   label.textContent=number(row.qty)+' '+row.unit+'  ×  '+number(price)+' €  =  '+number(+(row.qty*price).toFixed(2))+' €'
   apply.disabled=false
   find('output').textContent='La edición se guarda con los precios del proyecto.'
  }catch(e){apply.disabled=true;find('output').textContent=e.message;total.textContent='—';label.textContent=''}
 }
 apply.onclick=()=>{update();if(!apply.disabled){save(original);modal.close()}}
 modal.oninput=update
 document.body.append(modal)
 update()
 modal.showModal()
}

