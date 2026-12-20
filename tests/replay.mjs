import assert from 'node:assert/strict'
import {JSDOM} from 'jsdom'
import fs from 'node:fs'
import {cases,run} from '../public/sim.js'
import {advise,loss} from '../public/advice.js'
for(const [i,c] of cases.entries()){
 const t=i===1?26:18,A=run(c),fix=advise(c,[],A,t)
 assert(fix&&loss(fix.r)<loss(A))
 const B=run(c,[{t,id:fix.id}])
 assert.deepEqual(A.frames.slice(0,t),B.frames.slice(0,t))
 assert.equal(B.total,A.total)
 assert.equal(B.lost,fix.r.lost)
 for(const f of B.frames){
  assert.equal(f.fail,f.reject+f.timeouts+f.full)
  assert.equal(f.lag,f.published.reduce((a,x,i)=>a+x-f.acked[i],0))
  assert(f.lag>=0&&f.lag<=20000)
  assert.deepEqual(f.samples.map(s=>s.id),A.frames[f.t].samples.map(s=>s.id))
  for(const s of f.samples)assert.equal(s.spans.reduce((sum,x)=>sum+x[1],0),s.ms)
 }
}
const original=run(cases[0])
assert(original.frames[15].timeouts>0&&original.frames[16].retries>0)
assert.equal(run(cases[0],[{id:'warm',t:11}]).lost,0)
assert.equal(run(cases[1],[{id:'balance',t:15}]).lost,0)
const html=fs.readFileSync('replay.html','utf8')
async function open(suffix){
 const {window}=new JSDOM(html,{url:'https://test.local/replay.html'+suffix})
 Object.assign(global,{window,document:window.document,sessionStorage:window.sessionStorage,location:window.location,matchMedia:()=>({matches:false}),innerWidth:1200})
 sessionStorage.setItem('replay-room',JSON.stringify({...cases[0],slots:['api','db',...Array(14).fill('')]}))
 await import('../public/replay.js?'+suffix)
}
const $=id=>document.getElementById(id)
await open('')
$('before').click();$('action').value='warm';$('apply').click()
assert.match($('delta').textContent,/220,969 fewer/)
$('a').click();assert($('apply').disabled);$('b').click()
$('redis').click();assert.equal(document.querySelectorAll('[data-k]').length,24)
$('kafka').click();assert.equal(document.querySelectorAll('.part').length,3)
document.querySelector('[data-packet]').dispatchEvent(new window.Event('click',{bubbles:true}))
assert($('sample'))
$('undo').click();assert($('b').disabled)
$('reset').click();$('suggest').click();$('suggest').click()
assert(!$('b').disabled)
await open('?case=1&at=25&plan=15-balance')
assert.match($('results').textContent,/100.00%/)
await open('#room')
assert.match($('title').textContent,/Custom room/)
console.log('Replay, counterfactuals, mentors, traces, imports and share URLs passed')
await open('?case=0&at=18&plan=11-warm&view=a')
assert($('a').classList.contains('on'))
assert.match($('pair').textContent,/1000 ms/)
assert.match($('pair').textContent,/14 ms/)
let shared
window.prompt=(label,url)=>shared=url
Object.defineProperty(globalThis,'navigator',{value:{clipboard:{writeText:async url=>{shared=url}}},configurable:true})
await $('share').onclick()
assert.equal(new URL(shared).searchParams.get('view'),'a')
$('play').click();$('sample').focus()
assert.equal(document.activeElement.id,'sample')
assert.match($('play').textContent,/Play/)
await open('?case=1&at=23')
assert.match($('status').textContent,/DEGRADED/)
await open('?case=2&at=18')
assert.equal(document.querySelectorAll('[data-packet]').length,$('sample').options.length)
console.log('Branch links, paired traces, keyboard focus and rejected packets passed')
