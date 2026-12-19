import {make,project} from '../src/model.ts'
import {validate} from '../src/checks.ts'
import {reportText} from '../src/report.ts'
import {flight} from '../src/physics.ts'
import {paths} from '../src/wires.ts'
import os from 'node:os'
const parts=Array.from({length:100},(_,i)=>make('Load',`Synthetic ${i}`,{mass:1,terminals:['a','b','c','d'].map(id=>({id,type:'uart',direction:'bidirectional'}))}))
const connections=Array.from({length:200},(_,i)=>({id:crypto.randomUUID(),a:parts[i%100].id,b:parts[(i+1)%100].id,out:i<100?'a':'b',input:i<100?'c':'d',mapping:'',label:'',notes:''}))
const observations=Array.from({length:5},()=>({id:crypto.randomUUID(),date:'',title:'Synthetic',revision:'',category:'',objective:'',configuration:'',environment:'',method:'',instrument:'',notes:'',status:'',followUp:'',unit:'W',predicted:1,measured:1}))
const p=project.parse({name:'Synthetic stress',version:1,parts,connections,n:4,observations})
console.log(process.version,os.platform(),os.arch(),os.cpus().length,'logical CPUs')
for(const [name,fn] of Object.entries({validate,paths,flight,reportText,parse:v=>project.parse(v),threeSnapshots:v=>[structuredClone(v),structuredClone(v),structuredClone(v)]})){
fn(p)
const times=Array.from({length:20},()=>{const start=performance.now();fn(p);return performance.now()-start}).sort((a,b)=>a-b)
console.log(name,times[10].toFixed(3),times[18].toFixed(3))
}
