import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {solveFrame} from './src/frame-solver.js'
import fs from 'node:fs/promises'
const fixed=[1,1,1,1,1,1],p={E:210e6,G:80e6,Iy:8.1e-5,Iz:1.75e-5,A:.0062,J:3.2e-6}
const L=4.5,P=21,q=7,T=3.5
const bar={id:1,a:1,b:2,...p},nodes=[{id:1,xyz:[0,0,0],fixed},{id:2,xyz:[L,0,0]}]
const solve=(loads,nds=nodes)=>solveFrame({nodes:nds,members:[bar],loads})
let maxError=0,total=0
function near(x,y,eps=1e-8){
 const error=Math.abs(x-y)/Math.max(1,Math.abs(y))
 assert(error<eps,'obtenido '+x+' · esperado '+y+' · diferencia '+error)
 maxError=Math.max(error,maxError);total++
}
const point={node:2,vector:[P,P,-P,T,0,0]}
const cant=solve([point])
const u=cant.nodes[1].u
near(u[0],P*L/(p.E*p.A))
near(u[1],P*L**3/(3*p.E*p.Iz))
near(u[2],-P*L**3/(3*p.E*p.Iy))
near(u[3],T*L/(p.G*p.J))
near(u[4],P*L**2/(2*p.E*p.Iy))
near(u[5],P*L**2/(2*p.E*p.Iz))
near(cant.members[0].samples[0].My,P*L)
near(cant.members[0].samples[32].My,0)
const udl={member:1,vector:[0,0,-q]}
const uniform=solve([udl])
near(uniform.nodes[0].reaction[2],q*L)
near(uniform.nodes[1].u[2],-q*L**4/(8*p.E*p.Iy))
const hydro=solve([{member:1,vector:[0,0,-q],end:[0,0,0]}])
near(hydro.nodes[0].reaction[2],q*L/2)
near(hydro.nodes[0].reaction[4],-q*L**2/6)
near(hydro.nodes[1].u[2],-q*L**4/(30*p.E*p.Iy))
const simple=solve([udl],[{...nodes[0],fixed:[1,1,1,1,0,0]},{...nodes[1],fixed:[0,1,1,0,0,0]}])
near(simple.members[0].samples[16].u[2],-5*q*L**4/(384*p.E*p.Iy))
near(Math.abs(simple.members[0].samples[16].My),q*L**2/8)
const bi=solve([udl],[nodes[0],{...nodes[1],fixed}])
near(bi.members[0].samples[16].u[2],-q*L**4/(384*p.E*p.Iy))
near(Math.abs(bi.nodes[0].reaction[4]),q*L**2/12)
const spring=solve([{node:2,vector:[P,0,0,0,0,0]}],[nodes[0],{...nodes[1],spring:[700,0,0,0,0,0]}])
near(spring.nodes[1].u[0],P/(700+p.E*p.A/L))
assert.throws(()=>solve([point],nodes.map(({xyz,id})=>({xyz,id}))),/inestable/)
assert.throws(()=>solve([{node:3,vector:point.vector}]),/inexistente/)
const frames=[]
for(let i=0;i<18;i++){
 const a=i*.257,b=2+i*.1,c=.36*Math.sin(a),cos=Math.cos(a),sin=Math.sin(a)
 const xyz=[[0,0,0],[4,0,0],[4,4,0],[0,4,0],[0,c,b],[4+c,0,b],[4,4,b+c],[0,4+c,b],[2,2,b+1.5]]
 const nodes=xyz.map(([x,y,z],j)=>({id:j+1,xyz:[x*cos-y*sin,y*cos+x*sin,z],...j<4&&{fixed}}))
 const members=[[1,5],[2,6],[3,7],[4,8],[5,6],[6,7],[7,8],[8,5],[5,9],[6,9],[7,9],[8,9]].map(([a,b],j)=>({...p,id:j+1,a,b}))
 const loads=[{node:9,case:'Q',vector:[0,0,-9,1,0,2]},{node:5,case:'EQ',vector:[3,2,0,0,0,0]},{member:2,case:'WL',vector:[1,.5,0]},{member:5,case:'SL',vector:[0,0,-.8]},{member:10,case:'G',vector:[0,0,-2]}]
 frames.push({nodes,members,loads,factors:{G:1.2,Q:1.4,EQ:i%3===0?0:1,SL:.25,WL:1}})
}
const oracle=JSON.parse(execFileSync('.fem-env/Scripts/python.exe',['cad/check_frame.py'],{input:JSON.stringify(frames),encoding:'utf8'}))
for(const [i,frame] of frames.entries()){
 const s=solveFrame(frame),truth=oracle[i]
 near(s.residual,0)
 s.balance.forEach(v=>near(v,0))
 s.nodes.forEach((nd,j)=>{
  nd.u.forEach((v,k)=>near(v,truth.nodes[j].u[k]))
  nd.reaction.forEach((v,k)=>near(v,truth.nodes[j].reaction[k]))
 })
 s.members.forEach((m,j)=>m.endForces.forEach((v,k)=>near(v,truth.members[j][k])))
}
const summary={reference:'OpenSees '+oracle[0].version,frames:frames.length,total,maxError}
console.log(summary)
await fs.writeFile('output/fem-proof.json',JSON.stringify(summary,null,2))

