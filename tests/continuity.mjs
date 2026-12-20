import assert from 'node:assert/strict'
import {run,cases,choices} from '../public/sim.js'
import {evaluate,validRoom} from '../public/engine.js'
import {JSDOM} from 'jsdom'
import fs from 'node:fs'
const room=(spec,fault='none',writes=0,load=1500)=>{
 const slots=Array(16).fill('')
 spec.split(' ').forEach((k,i)=>slots[i]=k)
 return {name:'My lab',custom:true,slots,load,writes,fault}
}
for(const spec of ['api replica','api cache','api replica cache']){
 const c=room(spec)
 assert.equal(evaluate(c).served,0)
 assert.equal(run(c).availability,0)
 assert(run(c,[{t:1,id:'db'}]).availability>0)
}
const starter=room('api db','slow',20)
assert(validRoom(starter))
assert.equal(run(starter).lost,0)
const slow=room('api db queue worker','slow',100)
const f=run(slow).frames[18]
assert.equal(f.db,2000)
assert.equal(f.perWorker,evaluate(slow).drain)
assert.equal(f.lagChange,150)
assert.equal(f.state,'Degraded')
assert.equal(run(cases[3]).frames[18].db,700)
assert.equal(run(cases[1]).frames[23].state,'Degraded')
assert.equal(run(room('api db queue','none',100)).frames[59].state,'Failing')
assert.equal(evaluate(room('lb api api api api db shard shard shard queue','none',100,10000)).add,'')
assert(!choices(room('lb api api api api db'),[]).includes('scale'))
assert(!validRoom({...starter,slots:['api']}))
assert(!validRoom({...starter,fault:'broken'}))
const html=fs.readFileSync('room.html','utf8')
const {window}=new JSDOM(html,{url:'https://test.local/room.html'})
Object.assign(global,{window,document:window.document,localStorage:window.localStorage,innerWidth:1200})
window.HTMLDialogElement.prototype.showModal=function(){this.open=true}
window.HTMLDialogElement.prototype.close=function(){this.open=false}
global.setInterval=()=>1
const $=id=>document.getElementById(id)
localStorage.setItem('architect-room-lessons','{}')
localStorage.setItem('architect-room-rooms','[null,{}]')
localStorage.setItem('architect-room-draft',JSON.stringify(slow))
await import('../public/room.js')
assert.equal($('name').textContent,'My lab')
$('load').value=1700;$('load').oninput()
const draft=()=>JSON.parse(localStorage.getItem('architect-room-draft'))
assert.equal(draft().load,1700)
$('study').click();$('choices').firstElementChild.click()
assert.equal(draft().load,1700)
$('open').click();$('choices').lastElementChild.click()
assert.equal($('name').textContent,'My lab')
assert.equal(+$('load').value,1700)
console.log('Cross-lab capacity, fault semantics, backlog health and draft recovery passed')
