import {run,cases,actions,choices} from './sim.js'
import {advise} from './advice.js'
import {roomFaults,validRoom} from './engine.js'
import * as audio from './audio.js'
const $=id=>document.getElementById(id),fmt=n=>n.toLocaleString('en-US'),sec=t=>'00:'+String(t).padStart(2,'0')
const scenarios=[...cases]
try{
 const c=JSON.parse(sessionStorage.getItem('replay-room'))
 if(validRoom(c))scenarios.push({...c,custom:true,name:'Custom room · '+roomFaults[c.fault]})
}catch{}
let c,A,B,t,events,history,branch,playing,tab='trace',sample=0,key=0,recommendation,previous
const current=()=>branch?B:A
const frame=()=>current().frames[t]
const option=(v,name)=>'<option value="'+v+'">'+name+'</option>'
$('scenario').innerHTML=scenarios.map((s,i)=>option(i,s.name)).join('')
const params=new URLSearchParams(location.search)
if(cases[+params.get('case')])$('scenario').value=String(+params.get('case'))
if(location.hash==='#room'&&scenarios.length>cases.length)$('scenario').value=String(cases.length)
function init(){
 pause();c=scenarios[+$('scenario').value];$('title').textContent=c.name
 $('share').hidden=!cases.includes(c);A=run(c);B=A;events=[];history=[];branch=false;t=c.fault==='skew'?26:18
 $('before').hidden=c.fault==='none'
 $('onset').textContent=c.fault==='none'?'15s':'15s · onset'
 $('metric').value=c.fault==='skew'||c.fault==='slow'?'lag':'fail'
 $('action').selectedIndex=-1
 tab=c.fault==='skew'?'kafka':'trace';sample=Math.max(0,frame().samples.findIndex(s=>s.status!==200))
 render()
}
function pair(){
 const panel=$('pair')
 panel.hidden=!events.length
 if(panel.hidden)return
 const frames=[A.frames[t],B.frames[t]]
 const index=frames[0].samples[sample]?sample:0
 const cards=frames.map((f,i)=>{
  const s=f.samples[index]
  const metric=tab==='trace'?s.ms+' ms':tab==='redis'?fmt(f.miss)+' misses':fmt(f.lag)+' lag'
  const detail=tab==='trace'?'HTTP '+s.status+' · '+s.spans.map(x=>x[0]).join(' → '):
   tab==='redis'?f.ttl.length?fmt(f.hit)+' hits · '+f.ttl.filter(x=>!x).length+' cold keys':'No cache':
   f.queue?f.workers+' workers · '+fmt(f.full)+' blocked':'Synchronous'
  return '<div><small class="'+(i?'green':'red')+'">'+(i?'B · ALT':'A · BASE')+'</small><strong>'+metric+'</strong><span>'+detail+'</span></div>'
 }).join('')
 panel.innerHTML='<small>AT '+sec(t)+(tab==='trace'?' · REQUEST #'+frames[0].samples[index].id:'')+'</small><div class="split">'+cards+'</div><div class="muted">Failures this second · '+fmt(frames[0].fail)+' → '+fmt(frames[1].fail)+'</div>'
}
function brief(){
 const incident=current().frames.find(f=>f.fail||f.lag)
 $('jump').hidden=!incident
 if(incident)$('jump').textContent='Jump to '+sec(incident.t)
 $('briefLabel').textContent=events.length?'60 SECOND COMPARISON':'INCIDENT BRIEF'
 const prompts={
  cold:'Redis keys expire together at 15s. Inspect a miss, rewind before expiry and try staggering refreshes.',
  flash:'Demand triples at 15s. Scale the API pool, then check whether PostgreSQL can keep up.',
  skew:'One Kafka partition gets most new writes at 15s. Inspect the backlog before checkouts fail.',
  primarySlow:'The primary slows at 15s. Compare limiting retries with adding a read replica.'
 }
 let message=prompts[c.fault]
 if(c.custom){
  message=fmt(c.load)+' requests/s · '+c.writes+'% writes · '+(c.fault==='none'?'Steady load.':roomFaults[c.fault]+' starts at 15s.')
  if(c.fault==='slow'&&(!c.slots.includes('queue')||!c.slots.includes('worker')))message+=' No active Kafka workers to slow down.'
  if(c.fault==='cold'&&!c.slots.includes('cache'))message+=' No cache installed.'
  if(!c.slots.includes('db'))message+=' This room needs a primary database.'
 }
 if(events.length){
  const delta=A.lost-B.lost
  message=(delta?fmt(Math.abs(delta))+(delta>0?' fewer':' more')+' failures':'Same failure count')+
   ' · p99 '+A.p99+' → '+B.p99+' ms · peak lag '+fmt(A.peak)+' → '+fmt(B.peak)+' · '+A.price+' → '+B.price+' cr/h.'
  if(delta>0&&B.p99>A.p99)message+=' More requests succeeded, but tail latency increased.'
 }
 $('brief').textContent=message
}
function pause(){
 clearInterval(playing);playing=null;$('play').textContent='▶  Play'
}
function seek(v){
 t=v;render()
}
function apply(id){
 if(!choices(c,events.filter(e=>e.t<=t)).includes(id))return
 pause();history.push(events);events=[...events.filter(e=>e.t<=t),{t,id}]
 B=run(c,events);branch=true
 if(audio.enabled)audio.motion(true)
 render()
}
function inspect(){
 const f=frame(),el=$('inspect')
 for(const id of ['trace','redis','kafka']){
  $(id).classList.toggle('on',tab===id)
  $(id).setAttribute('aria-pressed',String(tab===id))
 }
 pair()
 const tag='<small>'+(branch?'B':'A')+' &nbsp; / &nbsp; '+sec(t)+'</small>'
 if(tab==='redis'){
  if(!f.ttl.length){el.innerHTML=tag+'<p>Redis is absent. Reads go directly to storage.</p>';return}
  el.innerHTML=tag+'<h3>'+fmt(f.hit)+' hits · '+fmt(f.miss)+' misses</h3><p>Key lifetime in seconds at the start of this step. Expired keys send reads to SQL.</p><div class="keys">'+f.ttl.map((v,i)=>'<button data-k="'+i+'" aria-label="Key '+i+', '+v+' seconds" class="'+(!v?'red':'')+'">'+v+'</button>').join('')+'</div><p id="key"></p>'
  $('key').textContent='Key '+key+' · '+(f.ttl[key]?f.ttl[key]+'s remaining':'expired')+' · '+f.ttl.filter(v=>!v).length+' of 24 cold'
 }else if(tab==='kafka'){
  if(!f.queue){el.innerHTML=tag+'<p>Kafka is absent. Fulfillment is synchronous.</p>';return}
  el.innerHTML=tag+'<h3>'+fmt(f.lag)+' pending · '+f.workers+' consumers</h3>'+f.published.map((x,i)=>{
   const lag=x-f.acked[i]
   return '<div class="part"><div class="bar"><b>P'+i+'</b><span class="muted">'+fmt(x)+' in / '+fmt(f.acked[i])+' out</span><b>'+fmt(lag)+'</b></div><i class="meter" style="width:'+lag/200+'%;min-width:0"></i></div>'
  }).join('')+'<p>Each bar shows a partition’s share of the 20,000 job buffer. One worker serves each assigned partition at a time.</p>'
 }else{
  const s=f.samples[sample]||f.samples[0]
  let elapsed=0
  el.innerHTML=tag+'<div class="bar"><h3>Request #'+s.id+'</h3><b class="'+(s.status===200?'green':'red')+'">'+s.status+' · '+s.ms+' ms</b></div><select id="sample" aria-label="Request sample">'+f.samples.map((x,i)=>option(i,(x.write?'POST /orders':'GET /items/'+x.key)+' · '+x.status+' · #'+x.id)).join('')+'</select>'+s.spans.map(([name,ms])=>{
   const start=elapsed;elapsed+=ms
   return '<div class="span"><span>'+name+'</span><div><i style="margin-left:'+start/s.ms*100+'%;width:'+ms/s.ms*100+'%;background:'+(elapsed===s.ms&&s.status!==200?'var(--red)':'var(--mint)')+'"></i></div><b>'+ms+' ms</b></div>'
  }).join('')+'<p class="muted">'+({200:'Accepted',503:'No available API slot',504:'SQL deadline exceeded',429:'Fulfillment at capacity'})[s.status]+' · '+f.samples.length+' sampled requests</p>'
  $('sample').value=String(f.samples.indexOf(s))
  $('sample').onchange=()=>{pause();sample=+$('sample').value;inspect()}
 }
}
function map(f){
 const nodes=[
  [78,160,'Edge','gateway',fmt(f.incoming)+'/s',false],
  [244,160,'API','tower',f.api?fmt(f.api)+'/s':'Unavailable',f.reject||!f.api],
  [423,81,'Redis','cache',f.ttl.length?fmt(f.miss)+' misses':'Not installed',f.ttl.some(x=>!x)],
  [554,237,'Postgres','db',f.db?fmt(f.sql)+' ops':'No primary',!f.db||f.timeouts],
  [728,124,f.queue?'Kafka':'Jobs','tower',f.queue?fmt(f.lag)+' lag':'Sync',f.lag||f.full]
 ]
 $('nodes').innerHTML=nodes.map(([x,y,label,img,value,bad],i)=>'<button data-node="'+i+'" class="node '+(bad?'red':i===2&&!f.ttl.length?'absent':'')+'" style="left:'+x/8+'%;top:'+y/3.2+'%"><img alt="" src="plates/'+img+'.webp"><b>'+label+'</b><span>'+value+'</span></button>').join('')
 const path=ids=>'M'+ids.map(i=>nodes[i].slice(0,2).join(' ')).join(' L')
 const lines=[[0,1],[1,3],[3,4],...(f.ttl.length?[[1,2],[2,3]]:[])]
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 $('routes').innerHTML=lines.map(ids=>'<path d="'+path(ids)+'" stroke="#48677d" stroke-width="3" fill="none" stroke-dasharray="7 6"/>').join('')+f.samples.map((s,i)=>{
  const ids=[0,1]
  for(const [name] of s.spans){
   if(name.startsWith('Redis'))ids.push(2)
   else if(/SQL|Postgres|Replica/.test(name))ids.push(3)
   else if(/Kafka|Queue|Fulfillment/.test(name))ids.push(4)
  }
  const color=s.status===200?'#8af9d3':'#ff8577'
  const [x,y]=nodes[ids.at(-1)],p=.24+(i%5)*.12
  return '<g data-packet="'+i+'" class="packet" color="'+color+'" '+(reduced?'transform="translate('+(78+(x-78)*p)+' '+(160+(y-160)*p)+')"':'')+'><title>Trace #'+s.id+'</title><circle r="13" fill="transparent"/><circle r="4.5" fill="currentColor"/>'+(reduced?'':'<animateMotion dur="3.4s" begin="-'+(i*.79)+'s" repeatCount="indefinite" path="'+path(ids)+'"/>')+'</g>'
 }).join('')
}
function plot(){
 const k=$('metric').value,top=Math.max(1,...[A,B].flatMap(r=>r.frames.map(f=>f[k])))
 const line=(r,color)=>'<polyline points="'+r.frames.map((f,i)=>i*600/59+','+(70-64*f[k]/top)).join(' ')+'" stroke="'+color+'" fill="none" stroke-width="2.5"/>'
 const tick=(i,color)=>'<path stroke="'+color+'" stroke-width="2" d="M'+i*600/59+' 0v74"/>'
 const values='A '+fmt(A.frames[t][k])+(events.length?'   /   B '+fmt(B.frames[t][k]):'')
 $('scaleLabels').innerHTML='<span>0 – '+fmt(top)+'</span><span>'+sec(t)+' · '+values+'</span>'
 $('seek').setAttribute('aria-valuetext',sec(t)+' · '+$('metric').selectedOptions[0].textContent+' · '+values)
 $('plot').innerHTML=(c.fault==='none'?'':tick(15,'#825753'))+line(A,'#ff9086')+(events.length?line(B,'#8df2ca'):'')+events.map(e=>tick(e.t,'#58af95')).join('')+tick(t,'white')
}
function compare(){
 const row=(r,label,color)=>'<div class="result '+color+'"><span>'+label+'</span>'+[fmt(r.lost),r.availability.toFixed(2)+'%',r.p99+' ms',fmt(r.peak),r.price].map((v,i)=>'<div><div class="muted">'+['Lost','Availability','p99','Peak lag','Credits/h'][i]+'</div>'+v+'</div>').join('')+'</div>'
 $('results').innerHTML=row(A,'A · Original','red')+(events.length?row(B,'B · Alternate','green'):'')
 $('delta').textContent=events.length?fmt(Math.abs(A.lost-B.lost))+(B.lost<=A.lost?' fewer failures':' more failures')+' · '+fmt(A.total)+' identical arrivals':'Fork to compare both runs'
}
function explain(f){
 const reason=[]
 if(f.reject)reason.push(fmt(f.reject)+' rejected at the API'+(f.bots?' during bot traffic':''))
 if(f.miss)reason.push(fmt(f.miss)+' cache misses')
 if(f.timeouts)reason.push(fmt(f.sql)+' SQL operations for '+fmt(f.db)+' slots, including '+fmt(f.retries)+' retries')
 if(f.lag)reason.push(fmt(f.lag)+' pending ('+(f.lagChange>0?'+':'')+fmt(f.lagChange)+'/s) across '+f.workers+' workers')
 if(!f.db)reason.push('Install a primary before serving reads or writes')
 if(f.queue&&f.workers&&f.perWorker<1500)reason.push('Worker throughput reduced to '+fmt(f.perWorker)+'/s each')
 if(f.full)reason.push(fmt(f.full)+' writes blocked by fulfillment')
 $('why').textContent=(reason.length?reason.join(' · '):'No pressure detected at this second')+'.'
 recommendation=null;$('advice').textContent=''
 $('suggest').textContent='Test a fix at '+sec(t);$('suggest').disabled=!branch&&events.length>0
 if($('suggest').disabled)$('advice').textContent='Select B to improve the alternate plan.'
}
function hint(){
 $('hint').textContent=actions[$('action').value]?.[2]||'All changes applied.'
 if(events.some(e=>e.t>t))$('hint').textContent+=' Forking here replaces later changes.'
}
function render(){
 const f=frame(),bad=f.fail>0||f.lag>0
 brief()
 $('time').textContent=sec(t);$('seek').value=t
 $('a').classList.toggle('on',!branch);$('b').classList.toggle('on',branch);$('b').disabled=!events.length
 $('a').setAttribute('aria-pressed',String(!branch))
 $('b').setAttribute('aria-pressed',String(branch))
 $('status').className=f.fail?'red':f.lag?'amber':'green'
 $('status').textContent=f.fail?fmt(f.fail)+' FAILED':f.state.toUpperCase()+(f.lag?' · '+fmt(f.lag)+' queued':'')
 $('live').textContent='p99 '+f.p99+' ms · '+fmt(f.retries)+' retries'
 $('share').textContent='Copy replay link'
 const selected=$('action').value
 const options=choices(c,events.filter(e=>e.t<=t))
 $('action').innerHTML=options.map(id=>option(id,actions[id][0]+'  +'+actions[id][1]+' cr/h')).join('')
 if(options.includes(selected))$('action').value=selected
 $('action').disabled=!branch&&!!events.length
 $('apply').disabled=!options.length||(!branch&&!!events.length);$('apply').textContent=events.length?'Change B':'Fork here'
 $('undo').disabled=!history.length
 $('events').innerHTML=events.map(e=>'<button data-t="'+e.t+'">'+sec(e.t)+' · '+actions[e.id][0]+'</button>').join('')
 hint();if($('action').disabled)$('hint').textContent='Inspecting original. Select B to edit your alternate timeline.'
 map(f);plot();compare();inspect();explain(f)
 if(audio.enabled){
  audio.airflow(Math.min(1,f.sql/Math.max(1,f.db)),2)
  if(previous!==bad){audio.alarm(bad?2:0);audio.narrate('',bad?((f.full||f.lag)&&f.queue?'kafka':f.reject?'api':f.timeouts?'sql':'critical'):'clear',100)}
 }
 previous=bad
}
$('suggest').onclick=()=>{
 pause()
 if(recommendation){apply(recommendation.id);return}
 const base=events.filter(e=>e.t<=t),ref=base.length===events.length?current():run(c,base)
 recommendation=advise(c,base,ref,t)
 if(!recommendation){
  $('advice').textContent='No improvement in the shortlisted options. Try an earlier second or another change.'
  return
 }
 const {id,r}=recommendation
 $('advice').textContent=actions[id][0]+' · '+fmt(ref.lost)+' → '+fmt(r.lost)+' lost, peak lag '+fmt(ref.peak)+' → '+fmt(r.peak)+', p99 '+ref.p99+' → '+r.p99+' ms. +'+actions[id][1]+' cr/h. '+actions[id][2]+(base.length<events.length?' This replaces later changes.':'')
 $('suggest').textContent='Apply tested fix'
}
$('inspect').onclick=e=>{if(e.target.dataset.k){pause();key=+e.target.dataset.k;inspect();$('inspect').querySelector('[data-k="'+key+'"]').focus()}}
$('map').onclick=e=>{
 const item=e.target.closest('[data-packet],[data-node]')
 if(!item)return
 pause()
 const n=+item.dataset.node
 tab=n===2?'redis':n===4?'kafka':'trace'
 if(item.dataset.packet)sample=+item.dataset.packet
 else if(tab==='trace')sample=Math.max(0,frame().samples.findIndex(s=>n===3?s.spans.some(([x])=>/SQL|Postgres/.test(x)):n===1?s.status===503:true))
 inspect()
 if(innerWidth<961)$('inspect').parentElement.scrollIntoView({block:'center'})
}
for(const k of ['trace','redis','kafka'])$(k).onclick=()=>{tab=k;inspect()}
$('a').onclick=()=>{branch=false;render()}
$('b').onclick=()=>{branch=true;render()}
$('play').onclick=()=>{
 if(playing)return pause()
 if(t===59)seek(0)
 $('play').textContent='Ⅱ  Pause'
 playing=setInterval(()=>{seek(t+1);if(t===59)pause()},1000)
}
$('before').onclick=()=>{pause();seek(11)}
$('seek').oninput=()=>{pause();seek(+$('seek').value)}
$('metric').onchange=plot;$('action').onchange=hint
$('events').onclick=e=>{if(e.target.dataset.t){pause();branch=true;seek(+e.target.dataset.t)}}
$('apply').onclick=()=>apply($('action').value)
$('undo').onclick=()=>{
 pause();events=history.pop();branch=!!events.length;B=branch?run(c,events):A
 if(audio.enabled)audio.motion(false)
 render()
}
$('sound').onclick=()=>{audio.toggle();previous=null;$('sound').textContent=audio.enabled?'Mute':'Enable sound';render()}
$('jump').onclick=()=>{
 const start=current().frames.find(f=>f.fail||f.lag)
 if(!start)return
 pause();tab=start.lag?'kafka':'trace'
 sample=Math.max(0,start.samples.findIndex(s=>s.status!==200))
 seek(start.t)
}
for(const id of ['inspect','map','action','events']){
 $(id).addEventListener('focusin',pause)
 $(id).addEventListener('pointerdown',pause)
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
$('scenario').onchange=init;$('reset').onclick=init
init()

$('share').onclick=async()=>{
 pause()
 const url=new URL(location.pathname,location.origin)
 url.searchParams.set('case',cases.indexOf(c))
 url.searchParams.set('at',t)
 url.searchParams.set('view',branch?'b':'a')
 url.searchParams.set('tab',tab)
 url.searchParams.set('sample',sample)
 url.searchParams.set('metric',$('metric').value)
 url.searchParams.set('plan',events.map(e=>e.t+'-'+e.id).join(','))
 try{await navigator.clipboard.writeText(url.href);$('share').textContent='Link copied'}
 catch{window.prompt('Copy your replay link',url.href)}
}
if(params.has('at')&&cases.includes(c)){
 for(const step of (params.get('plan')||'').split(',').slice(0,12)){
  const [second,id]=step.split('-'),at=+second
  if(!Number.isInteger(at)||at<0||at>=60||at<(events.at(-1)?.t??0)||!choices(c,events).includes(id))break
  history.push(events);events=[...events,{t:at,id}]
 }
 if(events.length){B=run(c,events);branch=params.get('view')!=='a'}
 if(['trace','redis','kafka'].includes(params.get('tab')))tab=params.get('tab')
 if(['lag','p99','fail'].includes(params.get('metric')))$('metric').value=params.get('metric')
 const at=+params.get('at')
 if(Number.isInteger(at)&&at>=0&&at<60)t=at
 const index=Number(params.get('sample'))
 if(params.has('sample')&&Number.isInteger(index)&&frame().samples[index])sample=index
 render()
}
