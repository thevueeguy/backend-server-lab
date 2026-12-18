import assert from 'node:assert/strict'
const {simulate,allowance,faults}=await import(process.cwd()+'/system.js')
let checked=0
function test(ids,start){
if(ids.length){
 let w={}, fixes=ids.map(id=>faults[id][3])
 if(ids.includes('burst')||ids.includes('slow'))fixes.push('workers')
 if(!ids.includes('skew')&&(ids.includes('burst')||ids.includes('slow')))fixes.push('split')
 if(ids.includes('slow')&&ids.includes('burst'))fixes.push('tune')
 fixes=[...new Set(fixes)]
 for(let i=0;i<12;i++)w=simulate(ids,[],w)
 assert(!w.ok)
 for(let i=0;i<100;i++){
 const r=simulate(ids,fixes,w)
 assert.equal(w.backlog+r.served,r.backlog+r.done)
 assert(r.cost<=allowance(ids),ids.toString()+' '+r.cost)
 w=r
 if(r.ok)break
 }
 assert(w.ok,ids.toString())
 checked++
}
if(ids.length===4)return
Object.keys(faults).forEach((k,i)=>{if(i>=start)test([...ids,k],i+1)})
}
test([],0)
console.log(checked,'solvable combinations')
