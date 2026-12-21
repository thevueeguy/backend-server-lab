import {assessment,enablePrint} from './assessment.js'
import {mountDeck} from './deck.js'
import {catalog,incidents,defaults,limits,settings,tick,blank,cost} from './plant.js'
import {course,groups,groupOf,complete,progress,primers} from './course.js'
import {header,$,num,fmt} from './shared.js'
import * as audio from './audio.js'
const params=new URLSearchParams(location.search)
const index=Number(params.get('chapter'))-1, lesson=course[index]
const exam=!!lesson&&(index===14||params.get('mode')==='test')
const starter={...defaults,api:2,lb:1,cache:1,kafka:1,worker:1}
const keys=Object.keys(catalog)
const names={edge:'Edge',lb:'Balancer',api:'EC2',cache:'Redis',db:'SQL',replica:'Replica',kafka:'Kafka',worker:'Worker'}
const pos=[[10,49],[29,49],[48,49],[67,19],[67,49],[87,49],[67,80],[87,80]]
const store='architect-studio-v1'
const resources={
 api:['Amazon EC2 basics','https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/concepts.html'],
 kafka:['Kafka introduction','https://kafka.apache.org/intro/'],worker:['Consumer groups','https://kafka.apache.org/intro/'],
 cache:['Redis key expiration','https://redis.io/docs/latest/commands/expire/'],
 replica:['PostgreSQL standby servers','https://www.postgresql.org/docs/current/warm-standby.html'],
 db:['PostgreSQL partitioning','https://www.postgresql.org/docs/current/ddl-partitioning.html'],
 lb:['Health checks','https://docs.aws.amazon.com/elasticloadbalancing/latest/application/target-group-health-checks.html'],
 edge:['AWS WAF and Shield','https://docs.aws.amazon.com/waf/latest/developerguide/what-is-aws-waf.html']
}
function draft(){
 try{
  const r=JSON.parse(localStorage.getItem(store))
  if(!r||!Number.isInteger(r.load)||r.load<100||r.load>12000||!Number.isInteger(r.writes)||r.writes<0||r.writes>100)return null
  for(const k of Object.keys(defaults)){
   const v=r.config[k],allowed={size:[1,2,4],shards:[1,2,3,4],partitions:[1,2,3,4,6],batch:[10,25,50,100]}[k]
   if(!Number.isInteger(v)||(allowed?!allowed.includes(v):v<0||v>(limits[k]||1)))return null
  }
  return r
 }catch{return null}
}
const saved=lesson?null:draft()
let config={...(lesson?.config||saved?.config||starter)},load=lesson?.load??saved?.load??2400,writes=lesson?.writes??saved?.writes??25
let startCost=0
let samples=[],events=[],lastPaper=""
let priorBatch=null,series=[]
let selected=lesson?.part||'api',faults=[],state=blank(),running=!lesson,testing=false,time=0,hold=0,failed=0,last='',log=[],attempted=false
header(2)
$('extra').innerHTML='<button id="sound">Enable sound</button>'
$('main').innerHTML=`
<div class="line title"><div><small>${lesson?'CHAPTER '+num(index)+' / 15 &nbsp; · &nbsp; '+groups[groupOf(index)].toUpperCase():'SANDBOX &nbsp; / &nbsp; SIMULATED TRAFFIC'}</small>
<h1>${lesson?.title||'Server room'}</h1></div><div class="buttons">
${lesson?'<a href="studio.html?chapter='+(index+1)+(exam?'':'&mode=test')+'">'+(index===14?'Restart exam':exam?'Guided mode':'Test yourself')+'</a>':'<a href="room.html">16-bay editor →</a>'}
<button id="lastReport" hidden>Last report</button><button id="reset">Reset</button><button class="primary" id="run"></button></div></div>
<ol class="phases" aria-label="Session progress"><li>01 Design</li><li>02 Observe</li><li>03 Stabilize</li><li>04 Review</li></ol>
<div class="layout">
<aside class="panel brief">
${lesson?`<small>${exam?'PRACTICAL TEST':'THE SCENARIO'}</small><p>${lesson.story}</p>
${exam?'':'<h3>How it works</h3><p>'+primers[index]+'</p>'}
<h3>Pass criteria</h3><p>${lesson.goal}</p><p class="muted">Run the test. Hold a healthy system for 5 seconds after the incident, then answer the checkpoint.</p>
<div id="meter"></div><div id="objective" role="status"></div>
${exam?'':'<details><summary>Need a hint?</summary><p>'+lesson.hint+'</p></details>'}
<a class="back" href="path.html">← All chapters</a>`:`
<small>WORKLOAD</small><label>Customer requests/s <output id="rate"></output><input id="load" type="range" min="100" max="12000" step="100" value="${load}"></label>
<label>Writes <output id="mix"></output><input id="writes" type="range" min="0" max="100" value="${writes}"></label>
<h3>Inject incidents</h3><p class="muted">Combine failures or let the room surprise you. Only simulated counters change.</p>
<div id="faults">${Object.entries(incidents).map(([k,[name]])=>'<button data-fault="'+k+'" aria-pressed="false">'+name+'</button>').join('')}</div>
<div class="buttons"><button id="random">Surprise me</button><button id="clear">Clear</button></div><p id="saved"></p>`}
</aside>
<div class="center">
<div class="stats">${['Served /s','Lost /s','Queue lag','Credits /h'].map((s,i)=>'<div>'+s+'<b id="v'+i+'"></b></div>').join('')}</div>
<section class="stage" id="floor"><div class="line"><span id="health" class="pill"></span><small id="clock"></small><button id="pause">Pause</button></div>
<div class="diagram"><svg viewBox="0 0 100 100" preserveAspectRatio="none" id="paths" aria-hidden="true"></svg>${keys.map((k,i)=>'<button class="device" data-part="'+k+'" style="left:'+pos[i][0]+'%;top:'+pos[i][1]+'%"><img src="plates/'+catalog[k][1]+'.webp" alt=""><b></b></button>').join('')}</div>
<div id="notice" role="status"></div><p class="muted" id="diagnosis"></p><p id="impact"></p></section>
<section class="panel telemetry"><div class="line"><h3>Live telemetry</h3><small>PER SECOND</small></div><div id="numbers"></div><div class="line chartTitle"><span>Served /s</span><span>Lost /s</span><span>Last 30 seconds</span></div><svg id="history" viewBox="0 0 300 42" preserveAspectRatio="none" aria-label="Throughput history" role="img"></svg><div id="offsets"></div></section>
<section class="panel"><div class="line"><h3>Incident log</h3><small id="total"></small></div><ol id="log"></ol></section></div>
<aside class="panel inspect"><small>COMPONENT INSPECTOR</small><p class="muted">Select a machine to install or configure it. Dimmed machines are available to add.</p>
<div id="equipment">${keys.map(k=>'<button data-key="'+k+'">'+names[k]+'</button>').join('')}</div>
<div id="settings"></div><a class="jump" href="#floor">↑ Back to system</a><p id="feedback" role="status"></p>
<details><summary>How this model works</summary><p>Each virtual CPU serves 1,500 requests/s. One shard handles 2,000 operations/s. Kafka buffers 20,000 events. Workers poll 15 times/s. Capacity, perfect filtering and credits are illustrative assumptions. Nothing here sends traffic, provisions cloud resources or tests a real security posture.</p></details></aside>
</div><div id="audioInfo"></div>
<dialog id="report" aria-labelledby="reportTitle"></dialog>`
function record(message){
 if(testing)events.push([time,message])
 log.unshift([time,message]);log=log.slice(0,6)
 $('log').replaceChildren(...log.map(([at,msg])=>{
  const li=document.createElement('li');li.textContent=at+'s · '+msg;return li
 }))
}
function save(){
 if(lesson)return
 try{localStorage.setItem(store,JSON.stringify({config:{...config,batch:priorBatch??config.batch},load,writes}));$('saved').textContent='Layout and workload saved locally.'}
 catch{$('saved').textContent='Temporary session · storage unavailable.'}
}
function inspect(k){
 selected=k
 const [title,,description]=catalog[k],count=config[k],limit=limits[k]||1
 for(const el of document.querySelectorAll('[data-key],[data-part]'))el.setAttribute('aria-pressed',String((el.dataset.key||el.dataset.part)===k))
 let html='<h2>'+title+'</h2><p>'+description+'</p><div class="line count"><span>'+count+' installed</span><div class="buttons"><button id="minus" '+(!count?'disabled':'')+'>Remove</button><button id="plus" class="primary" '+(count>=limit?'disabled':'')+'>+ Add</button></div></div>'
 if(count)for(const [key,label,options] of settings[k]||[]){
  html+=options?'<label>'+label+'<select data-setting="'+key+'">'+options.map(o=>{
   const [value,name]=Array.isArray(o)?o:[o,o]
   return '<option value="'+value+'" '+(config[key]===value?'selected':'')+'>'+name+'</option>'
  }).join('')+'</select></label>':'<label class="switch"><input type="checkbox" data-setting="'+key+'" '+(config[key]?'checked':'')+'>'+label+'</label>'
 }
 if(k==='api'&&count)html+='<p class="muted">API image · Linux · EBS volume<br>'+fmt(config.size*1500)+' requests/s per machine</p>'
 if(k==='worker'&&count)html+='<p class="muted">15 polls/s × '+config.batch+' records = '+fmt(config.batch*15)+' jobs/s per active worker.</p>'
 if(k==='kafka'&&count)html+='<p class="muted">Topic · orders<br>Group · fulfillment<br>Capacity · 20,000 waiting jobs</p>'
 const [link,url]=resources[k]
 $('settings').innerHTML=html+'<a class="back" target="_blank" rel="noopener" href="'+url+'">'+link+' →</a>'
 $('plus').onclick=()=>change(k,count+1)
 $('minus').onclick=()=>change(k,count-1)
 $('feedback').textContent=''
}
function change(key,value){
 if((key==='kafka'||key==='partitions')&&state.offsets.some((n,i)=>n>state.commits[i])&&value<config[key]){
  inspect(selected);$('feedback').textContent='Drain the queue before removing Kafka or reducing partitions.';return
 }
 const prior=config[key]
 if(prior===value)return
 if(testing)hold=0
 config[key]=value
 if(key==='batch'&&faults.includes('batch')){
  faults=faults.filter(id=>id!=='batch')
  priorBatch=null
  record('Consumer configuration updated.')
 }
 if(key==='kafka'&&!value)state=blank()
 if(audio.enabled)audio.motion(value>prior)
 record((catalog[key]?.[0]||settings[selected].find(x=>x[0]===key)[1])+' · '+prior+' → '+value)
 save();inspect(selected);render()
 const control=document.querySelector('[data-setting="'+key+'"]')||$(value>prior?'plus':'minus')
 if(!control.disabled)control.focus({preventScroll:true})
}
$('settings').onchange=e=>{
 const el=e.target
 if(el.dataset.setting)change(el.dataset.setting,el.type==='checkbox'?Number(el.checked):Number(el.value))
}
document.querySelectorAll('[data-key],[data-part]').forEach(el=>el.onclick=()=>{
 inspect(el.dataset.key||el.dataset.part)
 if(el.dataset.part&&window.innerWidth<=1050)$('settings').scrollIntoView({block:'center'})
})
function wires(){
 const path=(a,b)=>'<path d="M'+pos[a].join(' ')+'L'+pos[b].join(' ')+'"/>'
 let svg=''
 if(config.edge)svg+=path(0,config.lb?1:2)
 if(config.lb&&config.api)svg+=path(1,2)
 if(config.api){
  if(config.cache)svg+=path(2,3)
  if(config.db)svg+=path(2,4)+(config.cache?path(3,4):'')
  if(config.kafka)svg+=path(2,6)
 }
 if(config.db&&config.replica)svg+=path(4,5)
 if(config.kafka&&config.worker)svg+=path(6,7)
 if($('paths').dataset.last!==svg){$('paths').innerHTML=svg;$('paths').dataset.last=svg}
}
function chart(){
 const max=Math.max(1,...series.map(x=>x.served+x.lost))
 $('history').innerHTML=series.map((x,i)=>{
  const h=40*x.served/max,l=40*x.lost/max,left=(30-series.length+i)*10
  return '<g><title>'+x.t+'s · '+fmt(x.served)+' served · '+fmt(x.lost)+' lost</title><rect x="'+left+'" y="'+(41-h)+'" width="8" height="'+h+'" fill="#88eac2"/><rect x="'+left+'" y="'+(41-h-l)+'" width="8" height="'+l+'" fill="#ff9d91"/></g>'
 }).join('')
}
function phase(index){
 document.querySelectorAll('.phases li').forEach((el,i)=>{
  if(index===i)el.setAttribute('aria-current','step')
  else el.removeAttribute('aria-current')
 })
}
function render(m=tick(config,load,writes,faults,state)){
 const currentLag=state.offsets.reduce((n,x,i)=>n+x-state.commits[i],0)
 phase(testing?(time<5?1:2):lesson?0:faults.length?2:1)
 document.body.dataset.alarm=String(!m.ok)
 document.body.dataset.paused=String(!running)
 $('impact').className=m.exposed||m.lost?'loss':''
 $('impact').textContent=m.exposed?'Risk remains even if every customer request succeeds.':m.lost?fmt(m.lost)+' of '+fmt(m.demand)+' requests fail each second.':currentLag?fmt(currentLag)+' accepted jobs still waiting · '+fmt(m.incoming)+' in / '+fmt(m.done)+' out per second.':'All '+fmt(m.served)+' requests/s served · queue clear.'
 $('clock').textContent=time+(testing?'/60s · ':'s · ')+fmt(m.demand)+' req/s'
 $('health').textContent=m.health
 $('health').className='pill '+(m.ok?'':m.exposed||m.lost?'danger':'warn')
 $('pause').textContent=running?'Pause':'Resume'
 $('pause').disabled=!!lesson&&!testing
 $('run').textContent=lesson?(testing?'Restart test':attempted?'Retest':'Run test'):'Run 60s test'
 $('lastReport').disabled=testing
 $('run').disabled=!lesson&&testing
 ;[m.served,m.lost,currentLag,cost(config)].forEach((v,i)=>$('v'+i).textContent=fmt(v))
 $('v1').className=m.lost?'bad':''
 $('v2').className=currentLag?'warnText':''
 $('notice').textContent=faults.length?faults.map(id=>incidents[id][0]).join(' · '):lesson&&testing&&time<5?'Baseline · test at 5s':lesson&&!testing?'Design preview · run a test when ready':'Normal traffic'
 $('diagnosis').textContent=exam&&testing?'Use the counters below to find the bottleneck.':m.reason
 $('numbers').innerHTML=[['API demand / capacity',fmt(m.demand+m.residual)+' / '+fmt(m.capacity)],['SQL work / capacity',fmt(m.sqlLoad)+' / '+fmt(m.sql)],['Redis hit rate',Math.round(m.hit*100)+'%'],['Filtered / remaining threats',fmt(m.filtered)+' / '+fmt(m.residual)],['Jobs in / out',fmt(m.incoming)+' / '+fmt(m.done)],['Consumers active',m.consumers+' / '+config.worker]].map(([key,v])=>'<div>'+key+'<b>'+v+'</b></div>').join('')
 $('offsets').innerHTML=config.kafka?'<small>PARTITION LAG · ORDERS</small>'+state.offsets.slice(0,config.partitions).map((v,i)=>{
  const lag=v-state.commits[i]
  return '<div class="partition"><span>P'+i+'</span><div><i style="width:'+100*lag/20000+'%"></i></div><b>'+fmt(lag)+'</b></div>'
 }).join(''):''
 if(config.kafka&&currentLag){
  const delta=m.incoming-m.done
  const note=delta>0?'At this rate the queue fills in '+Math.ceil((20000-currentLag)/delta)+'s.':delta<0?'Estimated drain time at this rate · '+Math.ceil(currentLag/-delta)+'s.':'No net drain. Compare arrivals and active consumers.'
  $('offsets').insertAdjacentHTML('beforeend','<p class="muted">'+note+'</p>')
 }
 $('total').textContent=fmt(failed)+' LOST SO FAR'
 for(const el of document.querySelectorAll('[data-part]')){
  const k=el.dataset.part
  el.classList.toggle('missing',!config[k])
  el.querySelector('b').textContent=(config[k]?'':'+ ')+names[k]+(config[k]>1?' ×'+config[k]:'')
 }
 wires()
 if(lesson){
  $('objective').textContent=testing?time<5?'Baseline · '+(5-time)+'s to test':hold+' / 5s stable · '+(60-time)+'s left'+(m.ok&&!lesson.check(config,m,cost(config))?' · Check design criteria':''):'Test starts with 5s of baseline traffic.'
  $('meter').style.setProperty('--fill',hold*20+'%')
 }
 if(!lesson)document.querySelectorAll('[data-fault]').forEach(el=>el.setAttribute('aria-pressed',String(faults.includes(el.dataset.fault))))
 if(audio.enabled&&running){
  audio.airflow(Math.min(1,m.demand/Math.max(1,m.capacity)),m.active)
  if(last!==m.health){audio.alarm(m.ok?0:2);audio.narrate('',m.ok?'clear':m.lag?'kafka':m.exposed?'edge':'critical',150)}
 }
 last=m.health
}
function inject(ids){
 if(faults.includes('batch')&&!ids.includes('batch')&&priorBatch!==null){
  config.batch=priorBatch;priorBatch=null;inspect(selected)
 }
 if(ids.includes('batch')&&!faults.includes('batch')){
  priorBatch=config.batch;config.batch=10;inspect(selected)
 }
 faults=ids
 for(const id of ids)record(incidents[id][1])
 if(!ids.length)record('Normal traffic restored.')
 render()
}
function begin(){
 series=[];chart();state=blank();log=[];time=hold=failed=0;faults=lesson?[]:faults
 samples=[];events=[];startCost=cost(config)
 testing=running=attempted=true
 if(!lesson){
  for(const b of document.querySelectorAll('.brief button,.brief input'))b.disabled=true
  if(!faults.length)record('Steady load test.')
  for(const key of faults)record(incidents[key][0])
 }
 record('Test started. Counters reset.')
 render()
}
function advance(){
 if(!running||document.hidden)return
 time++
 if(testing&&lesson&&time===5&&lesson.faults.length)inject([...lesson.faults])
 const m=tick(config,load,writes,faults,state)
 series.push({served:m.served,lost:m.lost,t:time})
 if(series.length>30)series.shift()
 chart()
 if(testing)samples.push({...m,t:time})
 state=m;failed+=m.lost
 if(last!==m.health)record(m.health+' · '+(exam?'Check telemetry.':m.reason))
 if(testing&&(!lesson||time>=5))hold=m.ok&&(!lesson||lesson.check(config,m,cost(config)))?hold+1:0
 render(m)
 if(testing&&((lesson&&hold>=5)||time>=60))report()
}
function writeReport(modal){
 modal.innerHTML='<div class="reportBar"><strong>Run review</strong><button id="printReport">Print / Save PDF</button><button id="dismiss">Close</button></div>'+lastPaper+'<div id="outcome"></div>'
 $('printReport').onclick=()=>window.print()
}
$('lastReport').onclick=()=>{
 const modal=$('report')
 if(running)$('pause').click()
 writeReport(modal)
 modal.onclose=()=>{}
 $('dismiss').onclick=()=>modal.close()
 modal.showModal()
 modal.scrollTop=0
}
function report(){
 testing=running=false
 if(audio.enabled)audio.airflow(0,0)
 const modal=$('report'),passed=hold>=5
 if(lesson&&!passed){faults=[];priorBatch=null}
 phase(3)
 lastPaper=assessment({title:lesson?.title||'Server room load test',scope:lesson?'CHAPTER '+num(index):'SANDBOX',samples,events,passed,startCost,endCost:cost(config),hold,goal:lesson?.goal||'Finish a 60-second run with five consecutive healthy seconds.'})
 $('lastReport').hidden=false
 writeReport(modal)
 $('dismiss').onclick=()=>modal.close()
 const out=$('outcome')
 if(lesson&&passed){
  out.innerHTML='<h3>Checkpoint</h3><p>'+lesson.question+'</p>'+lesson.answers.map((a,i)=>'<button data-answer="'+i+'">'+a+'</button>').join('')+'<p role="status" id="answer"></p>'
  out.onclick=e=>{
   if(e.target.dataset.answer===undefined)return
   if(+e.target.dataset.answer!==lesson.correct){$('answer').textContent='Try again. '+lesson.why;return}
   $('dismiss').textContent='Return to room'
   modal.querySelector('.reportBar button').remove()
   const stored=complete(index)
   out.innerHTML='<small>CHAPTER COMPLETE</small><p>'+lesson.why+'</p><p>'+(stored?progress().size+' of 15 complete on this device.':'Storage unavailable. Progress is temporary.')+'</p><div class="buttons"><a href="path.html">Learning path</a><a class="primary" href="'+(index<14?'studio.html?chapter='+(index+2):'studio.html')+'">'+(index<14?'Next chapter →':'Enter server room →')+'</a></div>'
  }
 }else{
  out.innerHTML='<p>'+(passed?'The last five seconds were healthy. Review total losses before deciding whether this design is acceptable.':'The system needs five healthy seconds and must meet all design criteria.')+'</p><p>'+(lesson?lesson.hint:state.reason)+'</p><button class="primary" id="retry">Back to design</button>'
  $('retry').onclick=()=>modal.close()
 }
 if(lesson&&passed){
  $('dismiss').textContent='Exit without credit'
  const jump=document.createElement('button')
  jump.textContent='Checkpoint ↓'
  jump.onclick=()=>{out.scrollIntoView({block:'start'});out.querySelector('button,a')?.focus({preventScroll:true})}
  $('printReport').before(jump)
 }
 modal.onclose=()=>{
  if(lesson){state=blank();faults=[];priorBatch=null;hold=0}
  if(!lesson)for(const b of document.querySelectorAll('.brief button,.brief input'))b.disabled=false
  running=!lesson;render()
 }
 modal.showModal()
 modal.scrollTop=0
}
$('run').onclick=begin
$('pause').onclick=()=>{running=!running;if(!running&&audio.enabled)audio.airflow(0,0);render()}
$('sound').onclick=()=>{audio.toggle();$('sound').textContent=audio.enabled?'Mute':'Enable sound';last='';render()}
$('reset').onclick=()=>{
 if(!lesson&&!window.confirm('Restore the starter layout and clear pending jobs?'))return
 config={...(lesson?.config||starter)};load=lesson?.load??2400;writes=lesson?.writes??25
 series=[];chart();priorBatch=null;running=!lesson;testing=attempted=false;faults=[];state=blank();time=failed=peak=hold=0;log=[]
 if(!lesson){
  for(const b of document.querySelectorAll('.brief button,.brief input'))b.disabled=false
  syncControls()
 }
 inspect(lesson?.part||'api');record('Layout reset.');render();save()
}
function syncControls(){
 $('load').value=load;$('writes').value=writes
 $('rate').textContent=fmt(load);$('mix').textContent=writes+'%'
}
if(!lesson){
 syncControls()
 for(const key of ['load','writes'])$(key).oninput=()=>{
  load=+$('load').value;writes=+$('writes').value;syncControls();render();save()
 }
 $('faults').onclick=e=>{
  const id=e.target.dataset.fault
  if(!id)return
  inject(faults.includes(id)?faults.filter(k=>k!==id):[...faults,id])
 }
 $('clear').onclick=()=>inject([])
 $('random').onclick=()=>{
  const all=Object.keys(incidents).filter(k=>k!=='batch'||config.kafka)
  inject([all[Math.floor(Math.random()*all.length)]])
 }
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&running){running=false;if(audio.enabled){audio.stopSpeech();audio.airflow(0,0)}document.body.dataset.paused='true';$('pause').textContent='Resume'}
})
inspect(selected);record(lesson?'Ready. Run the test to begin.':'Sandbox online.');render();save()
setInterval(advance,1000)
enablePrint()
mountDeck(document.querySelector('.diagram'))
