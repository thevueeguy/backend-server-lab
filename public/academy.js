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
const home='<div class="hero"><div class="copy"><small><i class="dot"></i> FREE SYSTEM DESIGN LAB</small><h1 id="headline"></h1><p id="brief" role="status"></p><div class="links"><button class="primary" id="toggle"></button><a id="continue" href="path.html">Learning path →</a></div></div>'+art+'</div><div class="line section"><h2>15 hands-on chapters</h2>'+start+'</div><div class="units">'+units+'</div><div class="line section sandbox"><div><h2>Build your own system</h2><p>Configure a stack, dial up the load and combine failures.</p></div><a class="secondary" href="studio.html">Enter server room →</a></div>'
$('main').className='shell'
$('main').innerHTML=(isPath?path:home)+extras+'<footer>Architect &nbsp; / &nbsp; Simulated infrastructure · Progress saved in this browser</footer>'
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
