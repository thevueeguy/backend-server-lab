import {assessment,enablePrint} from './assessment.js'
import {mountDeck} from './deck.js'
import {course,groups,groupOf,progress} from './course.js'
import {defaults,tick,cost} from './plant.js'
import {header,$,num,fmt,progressBar} from './shared.js'
if(location.hash==='#systems')location.replace('server.html#systems')
const isPath=document.body.classList.contains('path'),done=progress()
const next=course.findIndex((_,i)=>!done.has(i))
const link=i=>'studio.html?chapter='+(i+1)
const cta=next<0?'Revisit chapter 01':done.size?'Resume chapter '+num(next):'Start chapter 01'
header(isPath?1:0)
const units=groups.map((name,g)=>{
 const ids=course.map((_,i)=>i).filter(i=>groupOf(i)===g)
 const img='<img alt="" src="plates/'+['tower','cache','db','gateway'][g]+'.webp">'
 const label='<small>UNIT '+num(g)+' &nbsp; / &nbsp; '+ids.filter(i=>done.has(i)).length+' OF '+ids.length+'</small>'
 if(!isPath)return '<a href="path.html#unit'+g+'" class="unit">'+img+'<div>'+label+'<h3>'+name+' →</h3></div></a>'
 return '<section class="module" id="unit'+g+'"><div class="unit">'+img+'<div>'+label+'<h2>'+name+'</h2></div></div>'+ids.map(i=>
 '<a class="lesson '+(next===i?'current':'')+'" href="'+link(i)+'"><span class="number '+(done.has(i)?'passed':'')+'">'+(done.has(i)?'✓':num(i))+'</span><div><strong>'+course[i].title+'</strong> '+(next===i?'<small>UP NEXT</small>':done.has(i)?'<small>COMPLETE</small>':'')+'<p>'+course[i].story+'</p></div><b>→</b></a>').join('')+'</section>'
}).join('')
const extras='<div class="line section"><h2>Practice floor</h2></div><div class="extras">'+[['server.html','3D server lab','Run timed scaling missions'],['room.html','Room builder','Place equipment in 16 bays'],['server.html#systems','Incident drills','Mix up to four faults'],['replay.html','Time machine','Fork a 60-second replay']].map(([url,name,desc])=>'<a href="'+url+'"><strong>'+name+' →</strong><p>'+desc+'</p></a>').join('')+'</div>'
const start='<a class="primary" href="'+link(Math.max(next,0))+'">'+cta+' →</a>'
const path='<div class="route"><aside><small>FIELD TRAINING &nbsp; / &nbsp; 04 UNITS</small><h1>Learning path</h1><p>Pick any incident. Keep the system healthy for five seconds under test, then explain your fix.</p><div class="line section"><strong>Chapters complete</strong><b>'+done.size+' / 15</b></div>'+progressBar(done)+start+'<nav aria-label="Units">'+groups.map((name,i)=>'<a href="#unit'+i+'">'+num(i)+' &nbsp; '+name+'</a>').join('')+'</nav></aside><div>'+units+'</div></div>'
const devices=[['gateway',12,52,'Balancer'],['tower',40,27,'EC2 · A'],['tower',40,75,'EC2 · B'],['cache',70,26,'Redis'],['db',85,67,'SQL']]
const art='<div class="preview"><div class="line"><small>CHECKOUT &nbsp; / &nbsp; SIMULATION</small><span class="pill" id="badge"></span></div><div class="diagram"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M12 52L40 27L70 26L85 67 M40 27L85 67"/><path id="branch" d="M12 52L40 75L85 67 M40 75L70 26"/></svg>'+devices.map(([img,x,y,title],i)=>'<div class="device" style="left:'+x+'%;top:'+y+'%" id="d'+i+'"><img alt="" src="plates/'+img+'.webp"><b>'+title+'</b></div>').join('')+'</div><div class="stats">'+['Incoming /s','Served /s','Lost /s','Credits /h'].map((label,i)=>'<div>'+label+'<b id="'+['demand','served','lost','cost'][i]+'"></b></div>').join('')+'</div></div>'
const home='<div class="hero"><div class="copy"><small><i class="dot"></i> FREE SYSTEM DESIGN LAB</small><h1 id="headline"></h1><p id="brief" role="status"></p><div class="links"><button class="primary" id="toggle"></button><a id="continue" href="path.html">Learning path →</a></div></div>'+art+'</div><div class="line section"><h2>15 hands-on chapters</h2>'+start+'</div><div class="units">'+units+'</div><section class="sample"><div><small>FIELD REPORT &nbsp; / &nbsp; 10</small><h2>Why did shipping stall?</h2><p>Checkout stayed online while orders piled up. Trace the incident from the first warning to the fix.</p><button id="example">Read sample report →</button></div><div class="sheet" aria-hidden="true"><strong>◢ Architect</strong><hr>INCIDENT REPORT<h3>Find a stuck queue</h3><svg viewBox="0 0 290 58"><path d="M0 54H48L72 5L192 54H290" fill="#ccedf5" stroke="#0f6e92" stroke-width="2"/></svg>QUEUE DEPTH &nbsp; / &nbsp; PEAK 2,220</div></section><dialog id="report" aria-labelledby="reportTitle"></dialog><div class="line section sandbox"><div><h2>Build your own system</h2><p>Configure a stack, dial up the load and combine failures.</p></div><a class="secondary" href="studio.html">Enter server room →</a></div>'
$('main').className='shell'
$('main').innerHTML=(isPath?path:home)+'<section class="archiveLink"><div><small>REAL INCIDENTS &nbsp; / &nbsp; ROOT CAUSE ANALYSIS</small><h2>Failure reports</h2><p>Why did a 43-second network split disrupt GitHub for a day? Explore five engineering postmortems, from database failover to global routing failures.</p></div><a class="primary" href="reports.html">Browse reports →</a></section>'+extras+'<footer>Architect &nbsp; / &nbsp; Simulated infrastructure · Progress saved in this browser</footer>'
if(!isPath){
 let two=false
 function update(){
  const config={...defaults,lb:1,api:two?2:1,cache:1}
  const m=tick(config,2400,25)
  $('d2').classList.toggle('missing',!two)
  $('branch').style.opacity=two?1:.1
  $('badge').textContent=m.health
  $('badge').classList.toggle('danger',!m.ok)
  $('headline').innerHTML=two?'Checkout is<br><em>back online.</em>':'Checkout is<br><em class="bad">dropping traffic.</em>'
  $('brief').textContent=two?'The balancer splits traffic across two instances. Capacity doubled to 3,000 requests/s for 2 extra credits per hour. All 2,400 requests get through.':'A sale just started. One server can handle 1,500 requests a second. Another 900 are failing. Can you get them through?'
  $('toggle').textContent=two?'Remove instance':'＋ Add EC2 instance'
  $('toggle').className=two?'secondary':'primary'
  $('continue').href=two?link(1):'path.html'
  $('continue').textContent=two?'Try load balancing →':'Learning path →'
  for(const key of ['demand','served','lost'])$(key).textContent=fmt(m[key])
  $('cost').textContent=cost(config)
  $('lost').className=m.ok?'good':'bad'
 }
 $('toggle').onclick=()=>{two=!two;update()}
 update()
}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
if(!isPath){
 enablePrint()
 mountDeck(document.querySelector('.diagram'))
 $('example').onclick=()=>{
  const lab=course[9],config={...lab.config},samples=[]
  const events=[[0,'Test started.'],[5,'Consumer batch reduced to 10 records.'],[7,'Batch restored to 100 records before the next sample.'],[16,'Backlog cleared.'],[20,'Five healthy seconds recorded.']]
  for(let t=1;t<=20;t++){
   config.batch=t===5||t===6?10:100
   samples.push({...tick(config,lab.load,lab.writes,[],samples.at(-1)),t})
  }
  const modal=$('report')
  modal.innerHTML='<div class="reportBar"><strong>Sample run</strong><button id="printReport">Print / Save PDF</button><button id="dismiss">Close</button></div>'+assessment({scope:'SAMPLE · CHAPTER 10',title:lab.title,goal:lab.goal,samples,events,passed:true,startCost:cost(config),endCost:cost(config),hold:5})+'<div id="outcome"><a class="primary" href="studio.html?chapter=10">Try this incident →</a></div>'
  $('printReport').onclick=()=>window.print()
  $('dismiss').onclick=()=>modal.close()
  modal.showModal()
  modal.scrollTop=0
 }
}
