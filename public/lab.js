import {actions,nodes,faults,drills,simulate,allowance} from './system.js'
import * as audio from './audio.js'
const names=Object.keys(nodes)
const fmt=n=>n.toLocaleString('en-US')
const $=id=>document.getElementById(id)
const plate=k=>window.plates?.[k]||'plates/'+k+'.webp'
const glyphs={
 sound:'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
 mute:'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',
 reset:'M4 4v6h6 M4 10a8 8 0 1 1 1 7',
 clue:'M9 18h6m-5 3h4M9 15c0-3-4-3-4-7a7 7 0 0 1 14 0c0 4-4 4-4 7Z',
 pause:'M8 5v14m8-14v14', play:'M6 4l13 8-13 8Z',
 cube:'M12 2 2 7l10 5 10-5zM2 7v10l10 5 10-5V7M12 12v10',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'
}
const glyph=k=>`<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${glyphs[k]}"/></svg>`
const art=['gateway','tower','cache','db','gateway','db','tower']
const positions=[[12,27],[37,27],[62,27],[87,27],[87,73],[62,73],[37,73]]
const item=(k,i)=>`<button id="node-${k}" class="machine ${k}" style="--x:${positions[i][0]}%;--y:${positions[i][1]}%">
<div class="gear"><i class="base"></i>${Array.from({length:[1,2,1,1,1,3,2][i]},()=>'<img alt="" src="'+plate(art[i])+'">').join('')}</div>
<strong>${nodes[k][0]}</strong><span></span></button>`
const links=positions.slice(1).map(([x,y],i)=>`<path d="${i===3?'M87 27 H97 Q99 27 99 30 V70 Q99 73 97 73 H87':'M'+positions[i].join(' ')+' L'+x+' '+y}"/>`).join('')
function markup(){
 return `<div class="labbar"><b><svg width="33" height="30" viewBox="0 0 36 33" fill="var(--lime)" aria-hidden="true"><path d="M0 29 15 3l3 5-12 21zm10 0L23 6l13 23H21l-3-5h9l-4-7-7 12z"/></svg>Architect <span>Systems lab</span></b><a class="roomLink" href="replay.html">Time machine</a><a class="roomLink" href="studio.html">Server room</a><button id="exitLab">${glyph("cube")}Server lab</button><div class="push"></div><button id="lsound"></button><button id="choose">${glyph("grid")}Scenarios</button><button id="hold">Pause</button></div>
 <div class="labbody"><section class="mapcol">
 <div class="labtitle"><div><small id="mode"></small><h1 id="case"></h1><div id="impact"></div></div><div class="push"></div><button id="hintLab">Hint</button><button id="againLab">${glyph("reset")}Restart</button></div>
 <div class="plane"><svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none"><g>${links}</g><g class="travel">${links}</g></svg>
 ${positions.slice(1).map(([x,y],i)=>`<i class="direction" aria-hidden="true" style="left:${i===3?99:(x+positions[i][0])/2}%;top:${(y+positions[i][1])/2}%;rotate:${i<3?0:i===3?90:180}deg"></i>`).join('')}
 ${names.map(item).join('')}<div id="health"><small>Recovery</small><b id="streak"></b><div id="ticks"></div></div></div>
 <div id="speech"></div><div class="vitals">${['Shoppers /s','Checkouts /s','Unfulfilled','Lost so far'].map((v,i)=>`<div><small>${v}</small><b id="stat${i}"></b><svg viewBox="0 0 150 30" preserveAspectRatio="none"><path id="graph${i}"/></svg></div>`).join('')}</div>
 <div class="labfoot"><span id="elapsed"></span><span id="message" role="status"></span></div>
 </section><section class="inspector"><small>COMPONENT INSPECTOR</small><div class="parthead"><h2 id="part"></h2><span id="nodeState"></span></div><p id="desc"></p><div id="readings"></div>
 <div class="controlhead"><b>Interventions</b><span id="price"></span></div><div id="switches"></div>
 <div id="active"></div><div id="lesson"></div><details><summary>How this model works</summary><p>Every simulated second, shoppers pass through admission, application, catalog and payment checks. Redis serves reads. PostgreSQL handles misses and writes. Accepted orders enter a 24,000-event outbox before Kafka. One event represents one order. Unfulfilled orders include the outbox and consumer lag. A full outbox limits checkout.</p><p>Each intervention reserves credits while enabled. Disable it for a refund. Clear both queues, serve all shoppers and hold for five ticks. The costs and capacities are illustrative. All traffic is simulated.</p></details></section></div>
 <dialog id="labmodal"></dialog>`
}
export function systems(enter,exit){
 const root=$('lab');root.innerHTML=markup()
 const modal=$('labmodal'),broadcast=$('broadcast'),home=broadcast.parentElement
 let ids,fixes,focus,title,blind,prev,untreated,now,elapsed,history,lost,baseLost,stable,budget,timer,paused,finished,lastIssue,actionsTaken,clue,wasRunning,peak
 function modalOpen(html){
 if(!modal.open){wasRunning=!paused&&!finished;if(!finished)stop();modal.showModal()}
 modal.innerHTML=html;modal.scrollTop=0
 }
 function close(){
 modal.close()
 if(wasRunning&&!finished)play()
 else if(finished){$('hold').textContent='Report';$('message').textContent='Recovered. Open the report or start another incident.'}
 }
 modal.oncancel=e=>{e.preventDefault();close()}
 function library(){
 modalOpen(`<div class="controlhead"><small>SCENARIO LIBRARY</small><button id="backLab">Back</button></div><h2>Pick an incident</h2>
 <p>Recover full throughput and clear pending orders for five seconds. Pause to experiment, or combine faults in a custom drill.</p>
 <div class="pick"><button id="mystery">Mystery incident</button><button id="mixLab">Mix failures</button></div>
 <h3>Single failures</h3><div class="drills">${drills.map(([name,keys,area],i)=>(i===Object.keys(faults).length?'</div><h3>Cascading incidents</h3><div class="drills">':'')+`<button data-drill="${i}"><small>${area}</small>${name}</button>`).join('')}</div>`)
 $('backLab').onclick=close
 modal.querySelectorAll('[data-drill]').forEach(el=>el.onclick=()=>begin(...drills[+el.dataset.drill].slice(0,2)))
 $('mystery').onclick=()=>begin('Mystery incident',drills[Math.floor(Math.random()*drills.length)][1],true)
 $('mixLab').onclick=custom
 }
 function custom(){
 modalOpen(`<small>FAULT INJECTION</small><h2>Build a cascade</h2><p>Choose up to four simultaneous failures. All traffic stays inside this simulation.</p><div class="drills">${Object.entries(faults).map(([id,[,name]])=>`<button data-fault="${id}" aria-pressed="false">${name}</button>`).join('')}</div><div class="controlhead"><button id="cancelMix">Back</button><button id="inject" disabled>Inject failures</button></div>`)
 let choice=[]
 const buttons=modal.querySelectorAll('[data-fault]')
 $('cancelMix').onclick=library
 buttons.forEach(b=>b.onclick=()=>{
 const id=b.dataset.fault
 choice=choice.includes(id)?choice.filter(i=>i!==id):[...choice,id]
 buttons.forEach(x=>{const on=choice.includes(x.dataset.fault);x.disabled=!on&&choice.length===4;x.setAttribute('aria-pressed',on)})
 $('inject').disabled=!choice.length;$('inject').textContent='Inject '+choice.length+' failures'
 })
 $('inject').onclick=()=>begin('Custom cascade',choice)
 }
 function soundLabel(){$('lsound').innerHTML=audio.enabled?glyph('sound')+'Mute':glyph('mute')+'Enable sound'}
 function begin(name,keys,hidden=false){
 modal.close();clearInterval(timer);audio.stopSpeech()
 ids=keys;title=name;blind=hidden;prev={};untreated={};fixes=[];actionsTaken=[];history=[]
 stable=lost=baseLost=elapsed=peak=0;finished=false;paused=false;clue=false;lastIssue=''
 budget=allowance(ids)
 $('case').textContent=title;$('mode').textContent=hidden?'DIAGNOSIS DRILL':ids.length+' INJECTED FAULT'+(ids.length>1?'S':'')+'  /  GUIDED'
 $('hintLab').innerHTML=glyph('clue')+'Hint';$('message').textContent='Select a component. Serve all shoppers and drain both queues.'
 focus=hidden?'api':faults[ids[0]][0]
 if(hidden)focus='edge'
 $('switches').parentNode.scrollTop=0
 select(focus);play()
 }
 function stop(){
 paused=true;clearInterval(timer);root.classList.add('frozen');$('hold').innerHTML=glyph('play')+'Resume';audio.stopSpeech();audio.airflow(0,0)
 }
 function play(){
 clearInterval(timer);paused=false;root.classList.remove('frozen');$('hold').innerHTML=glyph('pause')+'Pause'
 lastIssue='';paint();timer=setInterval(tick,1000)
 }
 function tick(){
 if(paused||finished)return
 prev=simulate(ids,fixes,prev);untreated=simulate(ids,[],untreated)
 elapsed++;lost+=prev.loss;baseLost+=untreated.loss;peak=Math.max(peak,prev.backlog)
 stable=prev.ok?stable+1:0
 history.push([prev.demand,prev.served,prev.backlog,lost]);if(history.length>50)history.shift()
 paint()
 if(stable>=5)report()
 }
 function select(k){
 focus=k
 names.forEach(n=>$('node-'+n).setAttribute('aria-pressed',n===k))
 $('part').textContent=nodes[k][0];$('desc').textContent=nodes[k][1]
 $('switches').innerHTML=Object.entries(actions).filter(([,v])=>v[0]===k).map(([id,[,label,cost,desc]])=>`<button data-fix="${id}"><strong>${label}</strong><b>${cost} cr</b><span>${desc}</span><em></em></button>`).join('')
 $('switches').querySelectorAll('button').forEach(b=>b.onclick=()=>change(b.dataset.fix))
 paint()
 }
 function change(k){
 if(finished)return
 const on=!fixes.includes(k)
 if(on&&now.cost+actions[k][2]>budget)return
 fixes=on?[...fixes,k]:fixes.filter(i=>i!==k)
 const before=now.served
 const after=simulate(ids,fixes,prev).served
 const msg=(on?'Enabled ':'Released ')+actions[k][1]+' · '+(after>before?'+':'')+fmt(after-before)+' checkouts/s'
 actionsTaken.push(elapsed+'s · '+msg);$('message').textContent=msg
 audio.motion(on);paint()
 }
 function paint(){
 now=simulate(ids,fixes,prev)
 const m=now,delta=m.backlog-(prev.backlog||0)
 m.metrics.kafka[0]=(prev.out||0)+' in outbox';m.metrics.worker[0]=(prev.lag||0)+' pending'
 if(!m.ok)stable=0
 const issue=m.loss?'Losing '+fmt(m.loss)+' checkouts/s':delta>0?'Backlog growing by '+fmt(delta)+'/s':prev.backlog?fmt(prev.backlog)+' orders pending':'All shoppers served'
 $('impact').textContent=issue
 $('impact').classList.toggle('bad',!!(m.loss||delta>0))
 $('nodeState').textContent=m.status[focus]?'Degraded':'Healthy'
 $('nodeState').classList.toggle('bad',m.status[focus])
 $('health').classList.toggle('recovering',!!stable)
 const info=[fmt(m.rates.edge[1])+'/s',m.apiN+' replicas',m.hit+'% hits',fmt(m.rates.sql[1])+'/s',fmt(m.rates.pay[1])+'/s',fmt(prev.out||0)+' outbox',fmt(prev.lag||0)+' lag']
 names.forEach((k,i)=>{
 const n=$('node-'+k);n.classList.toggle('trouble',m.status[k])
 n.querySelector('span').textContent=(m.status[k]?'! ':'')+info[i]
 if(i)root.querySelectorAll('.travel path')[i-1].classList.toggle('trouble',m.status[k])
 })
 $('readings').innerHTML=m.metrics[focus].map(v=>'<div>'+v+'</div>').join('')
 $('price').textContent=m.cost+' / '+budget+' credits'
 $('switches').querySelectorAll('button').forEach(b=>{
 const key=b.dataset.fix,on=fixes.includes(key)
 b.setAttribute('aria-pressed',on);b.disabled=!on&&m.cost+actions[key][2]>budget
 b.querySelector('b').textContent=on?'Undo':actions[key][2]+' cr'
 const alt=simulate(ids,on?fixes.filter(k=>k!==key):[...fixes,key],prev)
 const gain=alt.served-m.served, pending=alt.backlog-m.backlog
 const sign=n=>(n>0?'+':'')+fmt(n)
 const preview=b.querySelector('em')
 preview.hidden=blind&&!clue
 preview.textContent=b.disabled?'Release credits to enable':(on?'If removed · ':'Estimate · ')+(gain?sign(gain)+' checkouts/s':pending?sign(pending)+' pending after 1s':'No immediate change')
 preview.classList.toggle('benefit',!b.disabled&&(gain>0||!gain&&pending<0))
 })
 if($('active').dataset.list!==fixes.join()){
 $('active').dataset.list=fixes.join()
 $('active').innerHTML=fixes.length?'<small>ACTIVE · CLICK TO RELEASE</small>'+fixes.map(k=>'<button data-release="'+k+'">'+actions[k][1]+' ×</button>').join(''):''
 $('active').querySelectorAll('button').forEach(b=>b.onclick=()=>change(b.dataset.release))
 }
 const drift=(prev.backlog||m.backlog)?(delta<0?'Draining in ~'+Math.ceil((prev.backlog||0)/(-delta))+'s':delta===0?'Backlog stalled. Processing must exceed arrivals.':'Backlog growing by '+fmt(delta)+'/s'):m.loss?'Trace the bottleneck':'No pending orders'
 $('lesson').innerHTML='<strong>'+drift+'</strong><p>'+(clue?ids.map(id=>faults[id][2]).join(' '):m.loss?'Follow the flow from the gateway. Inspect the first component where customer throughput falls.':m.backlog?'Compare publishing and consumer throughput. Check useful partitions before adding workers.':'Keep the system clear for five seconds.')+'</p>'
 $('streak').textContent=stable+' / 5s';$('ticks').style.setProperty('--progress',stable*20+'%')
 $('elapsed').textContent=(paused?'Paused · ':'Live · ')+elapsed+'s'
 ;[m.demand,m.served,prev.backlog||0,lost].forEach((v,i)=>{
 $('stat'+i).textContent=fmt(v)
 const series=history.map(a=>a[i]),max=Math.max(1,i<2?m.demand:0,...series)
 $('graph'+i).setAttribute('d',series.map((n,j)=>(j?'L':'M')+(150*j/Math.max(1,series.length-1))+' '+(28-26*n/max)).join(' '))
 })
 if(!paused&&!finished){
 audio.airflow(0.25+0.55*(1-m.served/m.demand)+Math.min(.2,m.backlog/120000),m.apiN)
 if(lastIssue!==m.issue){
 if(m.issue){audio.stopSpeech();if(delta>=0||m.loss){audio.alarm(m.loss?2:1);if(!blind)audio.narrate('',m.issue,500)}}
 else{audio.stopSpeech();audio.alarm(0)}
 lastIssue=m.issue
 }
 }
 }
 function report(){
 finished=true;stop();$('hold').textContent='Report';audio.alarm(0);audio.narrate('','stable',420)
 modalOpen(`<small>INCIDENT CONTAINED · ${elapsed}s</small><h2>${ids.map(k=>faults[k][1]).join(' + ')}</h2>
 <div class="outcome"><b>${fmt(lost)}<small>Lost checkouts</small></b><b>${fmt(peak)}<small>Peak backlog</small></b><b>${now.cost} / ${budget}<small>Credits</small></b></div>
 <h3>What changed</h3><p>Over the same ${elapsed} seconds, doing nothing would have lost ${fmt(baseLost)} checkouts and left ${fmt(untreated.backlog)} pending orders. Your final backlog was zero.</p>
 ${ids.map(id=>'<p><b>'+nodes[faults[id][0]][0]+'</b> · '+faults[id][2]+'</p>').join('')}
 <details><summary>Decision log · ${actionsTaken.length}</summary>${actionsTaken.map(e=>'<p>'+e+'</p>').join('')}</details>
 <div class="pick"><button id="retryLab">Retry</button><button id="nextLab">Choose incident</button></div>`)
 $('retryLab').onclick=()=>begin(title,ids,blind);$('nextLab').onclick=library
 }
 names.forEach(k=>$('node-'+k).onclick=()=>{select(k);if(window.innerWidth<=900)$('part').closest('section').scrollIntoView({block:'start'})})
 $('choose').onclick=library
 $('againLab').onclick=()=>begin(title,ids,blind)
 $('hintLab').onclick=()=>{clue=!clue;$('hintLab').innerHTML=glyph('clue')+(clue?'Hide hint':'Hint');paint()}
 $('hold').onclick=()=>finished?report():paused?play():(stop(),paint())
 $('lsound').onclick=()=>{audio.toggle();soundLabel();lastIssue='';paint()}
 $('systems').onclick=()=>{
 enter();root.hidden=false;document.body.classList.add('systems');$('speech').append(broadcast)
 soundLabel();begin('Cache stampede',['expiry'])
 }
 $('exitLab').onclick=()=>{stop();home.append(broadcast);root.hidden=true;document.body.classList.remove('systems');exit()}
 document.addEventListener('visibilitychange',()=>{if(!root.hidden&&document.hidden){if(!finished){stop();paint()}soundLabel()}})
}
