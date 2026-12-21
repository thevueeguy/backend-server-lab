import assert from 'node:assert/strict'
import fs from 'node:fs'
import {JSDOM} from 'jsdom'
const {window}=new JSDOM(fs.readFileSync('server.html','utf8'))
global.window=window;global.document=window.document
window.HTMLDialogElement.prototype.showModal=function(){this.open=true}
window.HTMLDialogElement.prototype.close=function(){this.open=false}
window.HTMLCanvasElement.prototype.getContext=t=>t==='2d'?new Proxy({},{get:()=>()=>({addColorStop(){}})}):null
let step
global.setInterval=(fn,t)=>{if(t===1000)step=fn}
const $=i=>document.getElementById(i)
await import(process.cwd()+'/app.js')
const {drills,faults,actions}=await import(process.cwd()+'/system.js')
$('systems').click()
for(const [i,[name,ids]] of drills.entries()){
 $('choose').click();document.querySelector('[data-drill="'+i+'"]').click()
 for(let j=0;j<7;j++)step()
 const fixes=ids.map(id=>faults[id][3])
 if(ids.includes('burst')||ids.includes('slow'))fixes.push('workers')
 if(!ids.includes('skew')&&(ids.includes('burst')||ids.includes('slow')))fixes.push('split')
 for(const fix of new Set(fixes)){
 $('node-'+actions[fix][0]).click()
 document.querySelector('[data-fix="'+fix+'"]').click()
 }
 for(let j=0;j<100&&!$('labmodal').open;j++)step()
 assert($('labmodal').textContent.includes('INCIDENT CONTAINED'),name)
 $('nextLab').click();$('backLab').click()
}
$('choose').click();$('mixLab').click()
for(const id of ['burst','retry','expiry','slow'])document.querySelector('[data-fault="'+id+'"]').click()
assert(document.querySelector('[data-fault="pool"]').disabled)
$('inject').click();assert.equal($('case').textContent,'Custom cascade')
$('exitLab').click();assert($('lab').hidden)
console.log('17 scenarios and custom UI passed')
process.exit()
