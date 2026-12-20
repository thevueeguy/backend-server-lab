import {catalog,demand,record,result} from "./missions.js"
import * as audio from './audio.js'
import {world} from './world.js'
import {measure} from './model.js'
const $=id=>document.getElementById(id)
const icons={speaker:'M11 4 5 9H2v6h3l6 5z M15 8q4 4 0 8 M18 4q8 8 0 16',mute:'M11 4 5 9H2v6h3l6 5z M16 9l6 6m0-6-6 6',add:'M12 4v16M4 12h16',bolt:'M14 2 4 14h7l-1 8 10-13h-7z',reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7',power:'M12 2v9M6 5a9 9 0 1 0 12 0',trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4 0v7',fit:'M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5',activity:'M1 12h6l3-9 4 18 3-9h6',server:'M3 4h18v6H3zM3 14h18v6H3zM6 7h1m-1 10h1'}
const icon=k=>'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+icons[k]+'"/></svg>'
document.querySelectorAll('[data-i]').forEach(i=>i.innerHTML=icon(i.dataset.i))
let rows=[],sel,serial=0,current,acked=false,timer,lastGrade=0,savedRate,history=[],lastRepeat=0
const statusNames=['Healthy','Warning','Critical','Offline'],colors=['#006f60','#9d5700','#bd3b13','#a82925']
const fmt=n=>n.toLocaleString('en-US')
const scene=world(select)
function log(text){
 const line=document.createElement('div');line.textContent=new Date().toLocaleTimeString()+' · '+text
 $('events').prepend(line);if($('events').children.length>12)$('events').lastChild.remove()
}
function select(id){sel=id;display()}
function create(){
 const id=++serial;rows.push({id,name:'API '+String(id).padStart(2,'0'),on:true});sel=id
}
const selected=()=>rows.find(r=>r.id===sel)
function soundStatus(){
 $('sound').querySelector('span').textContent=audio.enabled?'Mute sound':'Enable sound'
 $('sound').querySelector('i').innerHTML=icon(audio.enabled?'speaker':'mute')
 $('sound').setAttribute('aria-pressed',audio.enabled)
 $('audioInfo').textContent=audio.enabled?'Control room · Automatic fan dimming on.':'Enable sound to hear the simulation.'
}
function summary(){
 const {n,grade,load,error}=current
 if(grade===3)return ['All servers offline. Restore a server immediately.','down']
 if(grade===2)return ['Critical. '+n+' servers online at '+load+' percent load. '+(error>0?error.toFixed(1)+' percent of requests dropped. ':'')+'Add capacity or reduce traffic.',error>0?(n===4?'over':'dropped'):(n===4?'full':'critical')]
 if(grade===1)return ['Warning. Server load at '+load+' percent.','warn']
 if(n<rows.length)return ['Server offline. Remaining capacity at '+load+' percent load.','reduced']
 return ['All systems healthy. '+n+' servers online at '+load+' percent load.','clear']
}
function announce(force=false){
 const {grade,n}=current
 let [text,key]=summary()
 if(!force&&grade===lastGrade)return
 if(!force&&grade===0&&lastGrade>0&&n===rows.length){text='Recovered. '+text;key='recover'}
 if(!force&&lastGrade===3)key=grade===0?(n===rows.length?'up':'partial'):grade===1?'hot':key
 if(force&&key==='clear')key='online'
 lastGrade=grade;lastRepeat=Date.now()
 log(text)
 if(!acked||!grade){audio.alarm(grade);audio.narrate(text,key,grade>1?820:490)}
}
let drill=false
$('practice').onclick=()=>{
 if(drill){reset();return}
 reset()
 drill=true
 $('spike').click()
}
function coach(online,rps){
 if(!drill)return
 const solved=online===3
 $('goal').textContent=solved?'Checkout recovered':online>3?'Make it cost-efficient':'Keep checkout online'
 $('objective').textContent=solved?'Three servers handle 15,000 requests/s. You have 2,600 requests/s of headroom. What happens if a cache fails?':
  online>3?'No drops, but you are paying for spare capacity. Try taking one server offline.':
  fmt(rps-online*5000)+' requests/s dropped. Each online API adds 5,000 requests/s. Add a server or restore an offline one.'
 $('continue').hidden=!solved
 $('practice').textContent='End drill'
}
function display(){
 const rps=+$('load').value,prev=current
 current=measure(rows,rps)
 const {n,u,grade,load,served,latency,error}=current;document.body.dataset.alert=grade
 const coords=rows.length===1?[[0,0]]:rows.length===2?[[0,-1.95],[0,1.95]]:rows.length===3?[[-1.4,-1.95],[1.4,-1.95],[0,1.95]]:[[-1.4,-1.95],[1.4,-1.95],[-1.4,1.95],[1.4,1.95]]
 rows.forEach((r,i)=>{[r.x,r.z]=coords[i]})
 scene({rows,sel,grade,u});audio.airflow(u,n)
 if(prev&&(grade!==prev.grade||grade===2&&((error>0)!==(prev.error>0)||prev.n!==n))){
  acked=false;clearTimeout(timer);audio.stopSpeech();lastRepeat=Date.now()
  timer=setTimeout(()=>announce(grade===2&&lastGrade===2),380)
 }
 $('rate').textContent=fmt(rps)+' req/s'
 $('status').textContent=statusNames[grade];document.body.style.setProperty('--state',colors[grade])
 $('cpu').textContent=n?load+'%':'—';$('count').textContent=n+' of '+rows.length+' online'
 $('meter').style.setProperty('--u',load+'%')
 $('caption').textContent=grade===3?'No capacity. Bring a server online.':grade===2?(error>0?fmt(rps-served)+' req/s dropped. ':'Almost saturated. ')+'Add capacity or reduce traffic.':grade===1?'Approaching capacity. Watch for rising latency.':n<rows.length?'Reduced redundancy. '+fmt(5000*n-rps)+' req/s spare.':fmt(n*5000-rps)+' req/s available before saturation.'
 $('ack').hidden=grade<2;$('ack').textContent=acked?'Resume alarm':'Silence alarm'
 if(!prev||prev.grade!==grade||$('list').dataset.sig!==JSON.stringify([sel,rows])){
 $('list').dataset.sig=JSON.stringify([sel,rows])
 $('list').replaceChildren(...rows.map(r=>{
  const el=document.createElement('button');el.className='server'+(r.id===sel?' selected':'');el.setAttribute('aria-pressed',r.id===sel)
  el.style.setProperty('--lamp',colors[r.on?grade:3]);el.innerHTML='<i>'+icon('server')+'</i>'+r.name+'<small>'+(r.on?'On':'Off')+'</small>';el.onclick=()=>select(r.id);return el
 }))
 }
 $('add').disabled=rows.length>=4;$('remove').disabled=rows.length<=1
 $('fail').querySelector('span').textContent=selected().on?'Take offline':'Restore'
 $('spike').querySelector('span').textContent=savedRate!==undefined?'End spike':'Traffic spike'
 ;[fmt(served),latency||'—',error.toFixed(1)].forEach((v,i)=>$('val'+i).textContent=v)
 if(drill&&rps!==12400)endDrill()
 coach(n,rps)
 if(run)drawHUD()
}
$('sound').onclick=()=>{audio.toggle();soundStatus();audio.airflow(current.u,current.n);if(audio.enabled){clearTimeout(timer);announce(true)}}
$('load').oninput=()=>{savedRate=undefined;display()}
$('spike').onclick=()=>{
 if(savedRate===undefined){savedRate=+$('load').value;$('load').value=Math.min(20000,Math.max(savedRate,Math.round(current.n*6200)))}
 else{$('load').value=savedRate;savedRate=undefined}
 display()
}
$('add').onclick=()=>{
 create();display();audio.motion(true,selected().x/4);log(selected().name+' installed.');recordAction(selected().name+' installed')
}
$('remove').onclick=()=>{
 const old=selected();audio.motion(false,old.x/4);rows=rows.filter(r=>r!==old);sel=rows.at(-1).id;display();log(old.name+' removed.');recordAction(old.name+' removed')
}
$('fail').onclick=()=>{
 const r=selected(),grade=current.grade;r.on=!r.on;audio.motion(r.on,r.x/4);display()
 const text=r.name+(r.on?' restored.':' offline.');log(text);recordAction(text)
 if(current.grade===grade){
 const [description,k]=summary()
 audio.narrate(text+' '+description,r.on?'restored':k,400)
 }
}
$('ack').onclick=()=>{acked=!acked;audio.stopSpeech();if(!acked)announce(true);display()}
$('test').onclick=()=>{
 if(!audio.enabled){audio.toggle();soundStatus();audio.airflow(current.u,current.n)}
 audio.motion(true);audio.narrate('','test',400)
}
for(let key of Object.keys(audio.levels)){
 const row=document.createElement('div');row.className='mix'
 row.innerHTML='<label for="vol'+key+'">'+key+'</label><input type="range" id="vol'+key+'" min="0" max="100" value="'+Math.round(audio.levels[key]*100)+'"><button aria-label="Toggle '+key+'">'+icon('speaker')+'</button>'
 const input=row.querySelector('input'),btn=row.querySelector('button')
 function change(){
 audio.levels[key]=input.value/100;audio.sync()
 const off=audio.muted[key]||!audio.levels[key];btn.classList.toggle('off',!!off);btn.innerHTML=icon(off?'mute':'speaker');btn.setAttribute('aria-pressed',!off)
 }
 btn.onclick=()=>{if(!+input.value){input.value=50;audio.muted[key]=false}else audio.muted[key]=!audio.muted[key];change()}
 input.oninput=()=>{audio.muted[key]=false;change()}
 $('mixer').append(row);change()
}
const metricNames=['Throughput','P95 latency','Error rate']
$('metrics').innerHTML=metricNames.map((k,i)=>'<article><span>'+k+'</span><div><b id="val'+i+'"></b> <span>'+['req/s','ms','%'][i]+'</span></div><canvas id="chart'+i+'"></canvas></article>').join('')
function sample(){
 history.push([current.served,current.latency,current.error]);if(history.length>120)history.shift()
 for(let i=0;i<3;i++){
 const el=$('chart'+i),w=el.width=2*el.clientWidth,h=el.height=2*el.clientHeight,c=el.getContext('2d')
 const peak=Math.max(...history.map(a=>a[i]),[10000,100,5][i])
 c.beginPath()
 history.forEach((a,j)=>c.lineTo(w*(120-history.length+j)/119,h-5-a[i]/peak*(h-15)))
 const color=['#007a6d','#364749','#c64724'][i];c.lineWidth=4;c.strokeStyle=color;c.stroke()
 c.lineTo(w,h);c.lineTo(w*(120-history.length)/119,h);c.closePath()
 const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,color+'42');g.addColorStop(1,color+'05');c.fillStyle=g;c.fill()
 }
 if(audio.enabled&&!acked&&current.grade>=2&&Date.now()-lastRepeat>=8000){lastRepeat=Date.now();audio.alarm(current.grade)}
}
function endDrill(){
 drill=false
 $('goal').textContent='Can checkout handle a rush?'
 $('objective').textContent='Serve 12,400 requests/s with zero drops using the fewest online servers. Start with a fresh two-server cluster.'
 $('continue').hidden=true
 $('practice').textContent='Start traffic drill'
}
function reset(){
 endDrill()
 rows=[];create();create();sel=rows[0].id;history=[];savedRate=undefined;acked=false;current=null;lastGrade=0
 clearTimeout(timer);audio.stopSpeech();$('load').value=6400;$('events').replaceChildren();display();log('Simulation started.');sample()
}
$('reset').onclick=()=>{reset();$('home').click();if(audio.enabled)announce(true)}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&audio.enabled){audio.toggle();soundStatus()}})
let run=null;reset();setInterval(()=>{if($('lab').hidden&&(!run||!run.paused))sample()},500)

const panel=$('panel')
function show(title,body,buttons){
 $('content').innerHTML='<small>ARCHITECT &nbsp; / &nbsp; INCIDENT LAB</small><h2 id="heading">'+title+'</h2>'+body+'<div class="choices"></div>'
 for(const [label,action,primary] of buttons){
 const b=document.createElement('button');b.textContent=label;b.onclick=action
 if(primary)b.className='primary'
 panel.querySelector('.choices').append(b)
 }
 if(!panel.open)panel.showModal()
}
function best(spec,value){
 try{
 const key='architect-v1-'+spec.name
 if(value>Number(localStorage.getItem(key)))localStorage.setItem(key,String(value))
 return localStorage.getItem(key)||'—'
 }catch{return '—'}
}
function menu(){
 show('Choose an incident',`<p>Keep checkout online for 60 seconds. Each online server handles 5,000 requests per second and costs one credit per second. Add, remove or restore servers as traffic changes.</p>
 <div id="catalog">${catalog.map(s=>`<button><div><small>${s.level} · Best ${best(s)}</small><strong>${s.name}</strong><span>${s.brief}</span></div><b>≥ ${s.target}% served<br>≤ ${s.budget} credits</b></button>`).join('')}</div><p>Start with a fresh cluster. A adds a server, R restores the selected server, X removes it and Esc pauses.</p>`,[['Free play',()=>panel.close()], [audio.enabled?'Mute sound':'Enable sound',()=>{$('sound').click();menu()}]])
 document.querySelectorAll('#catalog button').forEach((b,i)=>b.onclick=()=>start(catalog[i]))
}
function start(spec){
 panel.close();reset()
 run={spec,t:0,cost:0,lost:0,total:0,actions:[],samples:[],paused:false}
 $('hud').hidden=false;document.body.classList.add('playing')
 $('load').disabled=true;$('spike').hidden=true;$('reset').hidden=true
 $('missions').querySelector('span').textContent='Pause'
 $('missionName').textContent=spec.name+' · Goal ≥ '+spec.target+'%'
 $('forecast').setAttribute('d','M0 36 '+spec.waves.map(([t,v])=>'H'+t*4+' V'+(36-v*.0017)).join(' ')+' H240 V36 Z')
 phase();run.timer=setInterval(step,1000)
 if(audio.enabled){clearTimeout(timer);announce(true)}
}
function phase(){
 const {spec,t,cost}=run
 $('load').value=demand(spec,t)
 if(spec.faults.includes(t)){
 const r=rows.find(v=>v.on)
 if(r){sel=r.id;r.on=false;audio.motion(false);recordAction(r.name+' tripped');log(r.name+' tripped.')}
 }
 display()
}
function recordAction(text){if(run)run.actions.push([run.t,text+' ('+rows.filter(row=>row.on).length+' credits/s)'])}
function drawHUD(){
 const {spec,t,cost}=run
 const next=spec.waves.find(([at])=>at>t)
 const off=rows.find(r=>!r.on)
 const hint=off?off.name+' offline · Select & restore':current.error?'Dropping requests · Add capacity':next?fmt(next[1])+' req/s in '+(next[0]-t)+'s':'Final stretch · Check costs'
 if($('dispatch').textContent!==hint)$('dispatch').textContent=hint
 $('time').textContent=60-t+'s';$('time').parentNode.style.setProperty('--time',6*t+'deg')
 $('cursor').setAttribute('d','M'+4*t+' 0v36')
 $('capacity').setAttribute('d','M0 '+(36-current.n*8.5)+'h240')
 $('credits').textContent=cost+' / '+spec.budget
 $('success').textContent=result(run).pct.toFixed(2)+'%'
 $('success').classList.toggle('risk',result(run).pct<spec.target)
 $('credits').classList.toggle('risk',cost+current.n*(60-t)>spec.budget)
 $('credits').title='Projected spend at current capacity · '+(cost+current.n*(60-t))
}
function step(){
 if(!run||run.paused)return
 record(run,current.n)
 if(run.t===60)finish(true)
 else phase()
}
function pause(){
 if(!run||run.paused)return
 run.paused=true;clearInterval(run.timer);clearTimeout(timer);audio.stopSpeech();audio.airflow(0,0)
 show('Incident paused','<p>'+run.spec.name+' · '+(60-run.t)+' seconds remaining. The dashed line shows capacity. The filled area shows demand. Amber credits mean current spending would exceed your budget.</p>',[['End run',()=>finish(false)],['Resume',resume,true]])
}
function resume(){
 panel.close();run.paused=false;audio.airflow(current.u,current.n);run.timer=setInterval(step,1000)
 if(audio.enabled&&!acked)announce(true)
}
function finish(complete){
 const r=run;clearInterval(r.timer);run=null;panel.close()
 $('hud').hidden=true;document.body.classList.remove('playing')
 $('load').disabled=false;$('spike').hidden=false;$('reset').hidden=false
 $('missions').querySelector('span').textContent='Missions'
 reset()
 if(!complete)return
 const {pass,pct,score}=result(r),{spec}=r
 const worst=r.samples.reduce((i,v,j,a)=>v.lost>a[i].lost?j:i,0)
 const minimum=r.samples.reduce((sum,v)=>sum+Math.ceil(v.load/5000),0)
 const saved=best(spec,pass?score:0)
 const tip=r.lost?'At '+worst+'s, '+r.samples[worst].n+' servers faced '+fmt(r.samples[worst].load)+' req/s. You needed '+Math.ceil(r.samples[worst].load/5000)+' online for full coverage.':'No requests dropped. Perfectly timed scaling would cost '+minimum+' credits.'
 const chart=r.samples.map(({lost,load,n},i)=>'<rect x="'+i*8+'" y="'+(64-load*.003)+'" width="7" height="'+load*.003+'" fill="'+(lost?'#df542c':'#119684')+'"><title>'+i+'s · '+fmt(lost)+' lost · '+n+' online</title></rect>').join('')
 show(pass?'Mission complete':'Target missed',`<p>${spec.name} · ${score} points · Best passing score ${saved}</p><div class="report"><b>${pct.toFixed(2)}% served<small>Goal ≥ ${spec.target}%</small></b><b>${r.cost} credits<small>Budget ${spec.budget}</small></b><b>${fmt(r.lost)} lost<small>${fmt(r.total)} requests</small></b></div>
 <svg class="summary" viewBox="0 0 480 64">${chart}</svg><small>60s demand · Orange marks dropped requests</small><div id="replay"><input aria-label="Inspect incident second" id="scrub" type="range" min="0" max="59" value="${worst}"><div id="inspect"></div></div><p>${tip} ${r.cost>spec.budget?'Cut '+(r.cost-spec.budget)+' server-seconds to meet budget.':''}</p>
 <details><summary>Decision log · ${r.actions.length} events</summary>${r.actions.map(([t,a])=>'<p>'+t+'s · '+a+'</p>').join('')}<p>Score starts at 1,000. Each credit costs 2 points, each percentage point lost costs 50 and each excess credit costs another 8.</p></details>`,[['Free play',()=>panel.close()],['Missions',menu],['Retry',()=>start(spec),true]])
 $('scrub').oninput=()=>{
 const t=+$('scrub').value,{n,load,lost}=r.samples[t]
 const changes=r.actions.filter(([at])=>at===t).map(([,a])=>a)
 $('inspect').textContent=t+'s · '+n+' online · '+fmt(load)+' req/s · '+fmt(lost)+' lost'+(changes.length?' · '+changes.join(', '):'')
 }
 $('scrub').oninput()
}
$('missions').onclick=()=>run?pause():menu()
panel.oncancel=e=>{if(run){e.preventDefault();resume()}}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
document.addEventListener('keydown',e=>{
 if(panel.open||!run||e.repeat||e.metaKey||e.ctrlKey||e.altKey||e.target.tagName==='INPUT')return
 if(e.key==='Escape')pause()
 if(e.key.toLowerCase()==='a')$('add').click()
 if(e.key.toLowerCase()==='r'&&!selected().on)$('fail').click()
 if(e.key.toLowerCase()==='x')$('remove').click()
})

import {systems} from './lab.js'
systems(()=>{clearTimeout(timer);audio.stopSpeech();audio.airflow(0,0)},()=>{soundStatus();display()})
if(window.location.hash==='#systems')$('systems').click()
