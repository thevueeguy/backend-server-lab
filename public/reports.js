import {cases} from './cases.js'
import {course} from './course.js'
import {header,$,num} from './shared.js'
header(3)
const card=(c,i)=>`<a class="caseLink" href="reports.html#${c.id}"><small>RCA / ${num(i)} &nbsp; · &nbsp; ${c.date}</small><strong>${c.org}</strong><span>${c.topic} →</span></a>`
$('main').innerHTML=`<div class="mast"><div><small>FIELD LIBRARY &nbsp; / &nbsp; REAL INCIDENTS</small><h1>Failure reports</h1><p>Investigate the outage, make a call, then compare your decision with the incident team’s response.</p></div><button id="printCase">Print / Save PDF</button></div>
<div class="reader"><aside><nav aria-label="Select a report">${cases.map(card).join('')}</nav></aside><div id="file"></div></div>`
$('printCase').onclick=()=>window.print()
function read(focus){
 const i=Math.max(0,cases.findIndex(c=>c.id===location.hash.slice(1)))
 const c=cases[i],next=cases[(i+1)%cases.length]
 document.title=c.org+' · '+c.title+' | Architect'
 document.querySelectorAll('.caseLink').forEach((a,k)=>k===i?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'))
 $('file').innerHTML=`<article class="paper" tabindex="-1" aria-labelledby="subject">
 <header><strong>◢ Architect</strong><span>ROOT CAUSE ANALYSIS &nbsp; / &nbsp; ${num(i)}</span></header>
 <div class="byline">${c.org} &nbsp; / &nbsp; ${c.date} &nbsp; / &nbsp; ${c.topic}</div>
 <h2 id="subject">${c.title}</h2>
 <div class="impact"><div><strong>${c.metric}</strong>${c.unit}</div><p>${c.impact}</p></div>
 <h3>01 &nbsp; Failure sequence</h3>
 <ol class="chain">${c.sequence.map(s=>'<li>'+s+'</li>').join('')}</ol>
 <p>${c.trigger}</p>
 <h3>02 &nbsp; Root cause analysis</h3><p>${c.cause}</p>
 <details><summary>On call &nbsp; / &nbsp; ${c.question}</summary><p>${c.answer}</p></details>
 <h3>03 &nbsp; Response timeline</h3><ol class="timeline">${c.timeline.map(([t,s])=>'<li><b>'+t+'</b><span>'+s+'</span></li>').join('')}</ol>
 <h3>04 &nbsp; How service was restored</h3><p>${c.fix}</p>
 <h3>05 &nbsp; Prevention and follow-up</h3><p>${c.follow}</p>
 <footer>Architect summary of the operator’s account &nbsp; / &nbsp; <a href="${c.source}" target="_blank" rel="noopener">Read the original ${c.org} postmortem →</a></footer>
 <section class="exercise"><small>ARCHITECT EXERCISE &nbsp; / &nbsp; RELATED CONCEPT</small><p>${c.practice}</p><a href="studio.html?chapter=${c.chapter}">Lab ${num(c.chapter-1)} · ${course[c.chapter-1].title} →</a></section>
 </article><div class="line nextCase"><a href="#head">↑ All reports</a><a href="#${next.id}">Next · ${next.org} →</a></div>`
 if(focus){const paper=$('file').firstElementChild;paper.focus({preventScroll:true});paper.scrollIntoView({block:'start'})}
}
window.addEventListener('hashchange',()=>{if(location.hash!=='#head')read(true)})
read(location.hash.length>1&&location.hash!=='#head')
let opened=false
window.addEventListener('beforeprint',()=>{
 const el=document.querySelector('.paper details')
 opened=el.open
 el.open=true
})
window.addEventListener('afterprint',()=>{document.querySelector('.paper details').open=opened})
