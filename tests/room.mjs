import {JSDOM} from 'jsdom'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {parts,lessons,evaluate} from '../public/engine.js'
const {window}=new JSDOM(fs.readFileSync('room.html','utf8'),{url:'https://example.test/room.html',pretendToBeVisual:true})
Object.assign(global,{window,document:window.document,localStorage:window.localStorage,innerWidth:1200})
window.HTMLDialogElement.prototype.showModal=function(){this.open=true}
window.HTMLDialogElement.prototype.close=function(){this.open=false}
let tick
global.setInterval=f=>{tick=f}
const $=id=>document.getElementById(id),click=s=>document.querySelector(s).click()
await import('../public/room.js')
assert.equal($('served').textContent,'1,500')
$('open').click();click('#choices button:nth-child(4)')
assert.equal($('served').textContent,'0')
function add(k){click('[data-kind='+k+']');$('install').click()}
add('api');add('db');assert.equal($('served').textContent,'1,500')
click('[data-bay="6"]');click('[data-bay="0"]');assert(document.querySelector('[data-bay="0"].db'))
$('remove').click();assert.equal($('served').textContent,'0')
$('undo').click();assert.equal($('served').textContent,'1,500')
$('save').click();$('roomName').value='saved';click('form button')
$('open').click();click('#choices button:last-child');assert.equal($('name').textContent,'saved')
const plans=[['lb','api','cache'],['cache'],['replica'],['shard'],['queue','worker','worker'],['lb'],['guard'],['worker','worker']]
for(const [i,plan] of plans.entries()){
 $('study').click();click('#choices button:nth-child('+(i+1)+')')
 for(let j=0;j<9;j++)tick()
 assert(!$('task').textContent.includes('Completed'))
 plan.forEach(add)
 for(let j=0;j<95;j++)tick()
 assert($('task').textContent.includes('Completed'),lessons[i][0]+' '+$('why').textContent)
}
assert.equal($('progress').textContent,'8/8')
for(let i=0;i<1000;i++){
 const r={load:100+100*(i%120),writes:i%101,fault:['none','cold','down','slow','bots'][i%5],slots:['api','db','queue',...Object.keys(parts).filter((_,j)=>i&(1<<j))]}
 const lag=i*20,m=evaluate(r,lag)
 assert(m.served>=0&&m.served<=r.load&&m.next>=0&&m.next<=20000)
 assert.equal(m.next+m.done,m.incoming+lag)
}
console.log('Room editor, saved layouts, eight lessons and 1000 workload checks passed')
