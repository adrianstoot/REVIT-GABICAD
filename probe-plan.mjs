import fs from 'node:fs'
const img=fs.readFileSync('../../plano.JPG').toString('base64')
const text='Lee el plano de instalaciones adjunto. Transcribe únicamente lo visible, incluidas las dos cotas generales exterior horizontal y vertical (derecha), la escala manuscrita, las medidas locales, todos los rótulos de espacios y tipos de líneas de color. No inventes alturas ni espesores. Responde muy brevemente.'
const q={model:'gabi-architect:4b',stream:false,think:false,options:{temperature:0,num_predict:360},messages:[{role:'system',content:'Interpreta el plano exclusivamente mediante visión. Responde en español.'},{role:'user',content:text,images:[img]}]}
const r=await (await fetch('http://127.0.0.1:11434/api/chat',{method:'POST',body:JSON.stringify(q)})).json()
console.log(r.message?.content||r.error)
fs.writeFileSync('output/lectura-plano.json',JSON.stringify({text,r},null,2))
