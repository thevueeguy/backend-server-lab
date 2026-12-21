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
const {catalog,demand}=await import(process.cwd()+'/missions.js')
for(const [i,spec] of catalog.entries())for(const mode of ['optimal','four','one']){
 $('missions').click()
 $('catalog').children[i].click()
 for(let t=0;t<60;t++){
 if($('fail').textContent==='Restore')$('fail').click()
 const n=mode==='optimal'?Math.ceil(demand(spec,t)/5000):mode==='four'?4:1
 for(let k=0;k<4&&$('list').children.length!==n;k++)$($('list').children.length<n?'add':'remove').click()
 step()
 }
 console.log(spec.name,mode,$('heading').textContent,document.querySelector('.report').textContent)
 assert.equal($('heading').textContent,mode==='optimal'?'Mission complete':'Target missed')
 $('scrub').value=22;$('scrub').oninput();assert.match($('inspect').textContent,/22s/)
 document.querySelector('.choices button').click()
}
$('reset').click()
$('practice').click()
assert.equal(+$('load').value,12400)
assert.match($('objective').textContent,/2,400 requests/)
$('add').click()
assert.equal($('continue').hidden,false)
$('practice').click()
assert.equal(+$('load').value,6400)
console.log('Guided capacity drill passed')
process.exit()
