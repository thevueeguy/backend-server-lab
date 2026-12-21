import assert from 'node:assert/strict'
import {JSDOM} from 'jsdom'
import fs from 'node:fs'
import {course} from '../public/course.js'
import {tick,blank,incidents,defaults} from '../public/plant.js'
let step,session=0
global.setInterval=fn=>{step=fn;return 1}
const $=id=>document.getElementById(id)
const click=sel=>{const b=document.querySelector(sel);assert(b&&!b.disabled,sel);b.click()}
async function open(file,query=''){
 const {window}=new JSDOM(fs.readFileSync(file+'.html','utf8'),{url:'https://architect.test/'+file+'.html'+query,pretendToBeVisual:true})
 Object.assign(global,{window,document:window.document,location:window.location,localStorage:window.localStorage})
 window.HTMLDialogElement.prototype.showModal=function(){this.open=true}
 window.HTMLDialogElement.prototype.close=function(){this.open=false;this.onclose?.()}
 await import('../public/'+(file==='studio'?'studio':'academy')+'.js?case='+session++)
}
await open('index')
assert(document.querySelector("main > .archiveLink a[href='reports.html']"))
const hero=document.querySelector('main > .hero')
assert.deepEqual([...hero.children].map(el=>el.className),['copy','preview'])
for(const selector of ['.units','.sandbox','.extras','footer']){
 assert(document.querySelector('main > '+selector),selector+' must sit outside the demo row')
}
assert.equal(document.querySelectorAll('main > .units > a').length,4)
assert.equal($('lost').textContent,'900')
assert.equal($('served').textContent,'1,500');assert.equal($('cost').textContent,'10')
$('toggle').click();assert.equal($('lost').textContent,'0')
assert.equal($('served').textContent,'2,400');assert.equal($('cost').textContent,'12')
$('toggle').click();assert.equal($('lost').textContent,'900')
click('#example')
assert.match($('report').textContent,/Peak 2,220 at 6s/)
assert.equal(document.querySelectorAll('.paper figure').length,2)
window.dispatchEvent(new window.Event('beforeprint'))
assert(document.querySelector('body > .paper'))
window.dispatchEvent(new window.Event('afterprint'))
assert(!document.querySelector('body > .paper'))
click('#dismiss')
await open('path')
assert.equal(document.querySelectorAll('.lesson').length,15)
const solutions=[
 {size:2},{lb:1,api:3},{api:3,probes:1},{cache:1},{jitter:1},{replica:1},{shards:2},
 {kafka:1,worker:1},{partitions:3},{batch:100},{balanced:1},{edge:1,shield:1},{waf:1,binding:1},
 {limit:1,mfa:1},{api:4,probes:1,jitter:1,edge:1,shield:1}]
const control={size:'api',probes:'lb',jitter:'cache',shards:'db',partitions:'kafka',batch:'worker',balanced:'kafka',shield:'edge',waf:'edge',limit:'edge',binding:'api',mfa:'api'}
for(const [i,l] of course.entries()){
 await open('studio','?chapter='+(i+1))
 click('#run')
 for(let j=0;j<6;j++)step()
 assert.notEqual($('health').textContent,'Healthy',l.title)
 for(const [k,v] of Object.entries(solutions[i])){
  click('[data-key="'+(control[k]||k)+'"]')
  if(!control[k])for(let x=l.config[k];x<v;x++)click('#plus')
  else{
   const elem=document.querySelector('[data-setting="'+k+'"]')
   if(elem.type==='checkbox')elem.click()
   else{elem.value=v;elem.dispatchEvent(new window.Event('change',{bubbles:true}))}
  }
 }
 for(let j=0;j<54&&!$('report').open;j++)step()
 assert($('report').open,l.title)
 assert.match($('report').textContent,/Checkpoint/,l.title)
 assert.equal(document.querySelector(".phases [aria-current]").textContent,"04 Review")
 assert(!document.querySelector(".evidence").textContent.includes("undefined"))
 click('[data-answer="'+((l.correct+1)%l.answers.length)+'"]')
 assert(!localStorage.getItem('architect-academy-v1'))
 click('[data-answer="'+l.correct+'"]')
 assert.deepEqual(JSON.parse(localStorage.getItem('architect-academy-v1')),[i])
}
await open('studio')
click('[data-fault="batch"]');step()
assert.equal($('v2').textContent,'450')
click('[data-key="kafka"]');click('#minus')
assert.match($('feedback').textContent,/Drain/)
click('#clear');step();assert.equal($('v2').textContent,'0')
click('[data-fault="flood"]');step()
assert.equal($('health').textContent,'Exposed')
click('#run')
for(let j=0;j<60;j++)step()
assert($('report').open)
assert.doesNotMatch($('report').textContent,/stabilized/)
assert.match($("report").textContent,/60s/)
const paper=document.querySelector(".paper").outerHTML
click("#retry");click("#lastReport")
assert.equal(document.querySelector(".paper").outerHTML,paper)
click("#dismiss")
const config={...defaults,kafka:1,worker:3,api:3,lb:1,shards:3}
let state=blank()
for(let i=0;i<800;i++){
 const before=state.lag||0
 state=tick({...config,batch:i%2?25:100},100+i*137%11900,i%101,[Object.keys(incidents)[i%9]],state)
 assert.equal(state.served+state.lost,state.demand)
 assert.equal(state.lag+state.done,before+state.incoming)
 assert(state.lag>=0&&state.lag<=20000)
}
console.log('Home, learning path, 15 incident recoveries and checkpoints, sandbox controls and 800 queue checks passed')
