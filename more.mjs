import {launch} from './preview.mjs'
let {page:p,browser,shot,errors}=await launch()
p.setDefaultTimeout(4000)
const click=s=>p.locator(s).first().click(),cmd=k=>click('[data-c="'+k+'"]:visible'),tab=k=>click('[data-tab="'+k+'"]'),key=k=>p.keyboard.press(k)
try{
 await tab('Sistemas')
 await cmd('mepView');await shot('mep')
 await cmd('networks');await shot('nets')
 await click('[data-net="0"]');await shot('network')
 await key('Escape')
 await tab('Vista');await cmd('section');await shot('section')
 await tab('Vista');await p.locator('[data-leaf=sheet]').dblclick();await shot('sheet')
 await tab('Vista');await cmd('three');await shot('check3d')
 await tab('Insertar');await cmd('family');await shot('family')
 console.log(errors)
}finally{await browser.close()}
