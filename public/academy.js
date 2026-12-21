import {course,groups,groupOf,progress} from './course.js'
import {catalog} from './plant.js'
import {header,$,num,progressBar} from './shared.js'
if(location.hash==='#systems')location.replace('server.html#systems')
const isPath=document.body.classList.contains('path'),done=progress()
const next=course.findIndex((_,i)=>!done.has(i)),cta=next<0?'Review chapters':next?'Resume learning':'Start learning'
const resume=next<0?'path.html':'studio.html?chapter='+(next+1)
header(isPath?1:0)
const chapters=groups.map((group,g)=>{
 const ids=course.map((_,i)=>i).filter(i=>groupOf(i)===g)
 return '<section class="module"><div class="line"><small>UNIT '+num(g)+'</small><span>'+ids.filter(i=>done.has(i)).length+' / '+ids.length+'</span></div><h2>'+group+'</h2>'+ids.map(i=>'<a class="lesson" href="studio.html?chapter='+(i+1)+'"><span class="number '+(done.has(i)?'passed':'')+'">'+(done.has(i)?'✓':num(i))+'</span><div><strong>'+course[i].title+'</strong><p>'+course[i].story+'</p></div><b>↗</b></a>').join('')+'</section>'
}).join('')
const modules=groups.map((name,i)=>'<a href="studio.html?chapter='+[1,4,8,12][i]+'" class="unit"><small>UNIT '+num(i)+' · '+[3,4,4,4][i]+' LABS</small><img alt="" src="plates/'+['tower','db','cache','gateway'][i]+'.webp"><strong>'+name+' ↗</strong><p>'+['Size a VM, route traffic and survive a failure.','Protect a database from expensive reads and writes.','Unblock Kafka and diagnose consumer lag.','Defend a storefront under pressure.'][i]+'</p></a>').join('')
const extras='<div class="line section"><h2>More ways to practice</h2></div><div class="extras">'+[['server.html','3D server lab','Run timed scaling missions'],['room.html','Room builder','Place equipment in 16 bays'],['server.html#systems','Incident drills','Mix up to four faults'],['replay.html','Time machine','Fork a 60-second replay']].map(([url,name,desc])=>'<a href="'+url+'"><strong>'+name+' ↗</strong><p>'+desc+'</p></a>').join('')+'</div>'
const path='<div class="intro"><div><small>FREE COURSE &nbsp; / &nbsp; 15 CHAPTERS</small><h1>Learning path</h1><p>Read the brief, build a fix and pass a live test. Answer one question to finish each chapter. Start anywhere.</p></div><div class="resume"><div class="line"><strong>Your progress</strong><b>'+done.size+' / 15</b></div>'+progressBar(done)+'<a class="primary" href="'+(next<0?'studio.html?chapter=1':resume)+'">'+cta+' →</a></div></div><div class="modules">'+chapters+'</div>'
const devices=[['gateway',15,54,'Gateway'],['tower',42,31,'EC2'],['tower',42,72,'EC2'],['cache',71,27,'Redis'],['db',81,68,'SQL']]
const art='<div class="preview"><div class="line"><small>01 / CHECKOUT API</small><span class="pill" id="badge"></span></div><div class="diagram"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M15 54 L42 31 L71 27 L81 68 L42 72 Z M42 31 L81 68"/></svg>'+devices.map(([img,x,y,title],i)=>'<div class="device" style="left:'+x+'%;top:'+y+'%" id="d'+i+'"><img alt="" src="plates/'+img+'.webp"><b>'+title+'</b></div>').join('')+'</div><div class="line demo"><div><small>REQUESTS / S</small><strong>2,400</strong></div><div><small>DROPPED / S</small><strong id="lost"></strong></div><button id="toggle"></button></div></div>'
const home='<div class="hero"><div class="copy"><small><i class="dot"></i> FREE SYSTEM DESIGN LAB</small><h1>Build a system.<br><em>Break it. Fix it.</em></h1><p>Learn how servers, caches and queues work together. Handle a traffic surge, rescue a stuck order and see what your decisions cost.</p><div class="links"><a class="primary" href="'+(done.size?resume:'path.html')+'">'+cta+' →</a><a class="secondary" href="studio.html">Enter server room</a></div><p class="fine">15 hands-on chapters &nbsp; / &nbsp; No account or cloud bill</p></div>'+art+'</div><div class="line section"><h2>Learning path</h2><a href="path.html">All 15 chapters →</a></div><div class="units">'+modules+'</div>'
$('main').className='shell'
$('main').innerHTML=(isPath?path:home)+extras+'<footer>Architect &nbsp; / &nbsp; Simulated infrastructure · Progress saved in this browser</footer>'
if(!isPath){
 let two=false
 function update(){
  $('d2').classList.toggle('missing',!two)
  $('badge').textContent=two?'Healthy':'Overloaded'
  $('badge').classList.toggle('danger',!two)
  $('toggle').textContent=two?'Remove instance':'Add instance +'
  $('lost').textContent=two?'0':'900'
  $('lost').className=two?'good':'bad'
 }
 $('toggle').onclick=()=>{two=!two;update()}
 update()
}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
