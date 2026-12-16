import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
export async function launch(){
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--disable-gpu-sandbox']})
 const page=await browser.newPage({viewport:{width:+process.env.W||1440,height:+process.env.H||900}})
 const errors=[]
 page.on('pageerror',err=>{errors.push(err);console.log(err)})
 page.on('console',msg=>{if(msg.type()==='error')console.log(msg.text())})
 await page.goto(pathToFileURL(process.cwd()+'/GABI.html').href)
 const shot=async n=>{await page.waitForTimeout(300);await page.screenshot({path:'output/playwright/'+n+'.png'})}
 return {page,browser,shot,errors}
}
if(process.argv[1]?.endsWith('preview.mjs')){
 const {page,browser,shot}=await launch()
 await shot('app')
 await browser.close()
}
