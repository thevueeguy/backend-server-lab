import {$,fmt} from './shared.js'
const escapeText=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
function trace(samples,key,title,color){
 const values=samples.map(s=>s[key]),max=Math.max(...values)
 const points=values.map((n,i)=>[i*600/(values.length-1),60-56*n/(max||1)].join(',')).join(' ')
 return '<figure><figcaption>'+title+'<b>'+(max?'Peak '+fmt(max)+' at '+(values.indexOf(max)+1)+'s':'None recorded')+'</b></figcaption>'+
 '<svg role="img" aria-label="'+title+' over the full test" viewBox="0 0 600 64" preserveAspectRatio="none" style="color:'+color+'"><polygon fill="currentColor" opacity=".12" points="0,60 '+points+' 600,60"/><polyline fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" points="'+points+'"/></svg><div class="axis"><span>1s</span><span>'+values.length+'s</span></div></figure>'
}
export function assessment({title,samples,events,passed,startCost,endCost,hold,goal,scope}){
 const end=samples.at(-1),first=samples[0]
 const total=key=>samples.reduce((sum,s)=>sum+s[key],0)
 const rate=total('served')/total('demand')*100
 const date=new Date().toISOString()
 const exposure=samples.filter(s=>s.exposed).length
 const peak=key=>Math.max(...samples.map(s=>s[key]))
 const row=(name,key)=>'<tr><th scope="row">'+name+'</th><td>'+fmt(first[key])+'</td><td>'+fmt(peak(key))+'</td><td>'+fmt(end[key])+'</td></tr>'
 const issue=samples.find(s=>!s.ok)
 const verdict=passed?'System stabilized':'Test finished · target missed'
 const finding=issue?'At '+issue.t+'s, the system entered a degraded state. '+issue.reason:'No request loss, backlog or exposure was observed.'
 const final=passed?'The last five samples met the recovery criteria.':end.ok?'The required stability window or design criteria were not met.':end.reason
 return '<article class="paper"><header><strong>◢ Architect</strong><span>ENGINEERING &nbsp; / &nbsp; '+escapeText(scope)+'</span></header>'+
 '<div class="byline">INCIDENT REPORT &nbsp; / &nbsp; '+date.slice(0,10)+' &nbsp; '+date.slice(11,19)+' UTC</div>'+
 '<h2 id="reportTitle">'+escapeText(title)+'</h2><div class="stamp '+(passed?'clear':'miss')+'">'+verdict+'</div>'+
 '<p>'+escapeText(goal)+'</p><div class="results">'+
 [['Requests served',rate.toFixed(2)+'%'],['Failed requests',fmt(total('lost'))],['Exposure',exposure+'s'],['Stable finish',hold+' / '+samples.length+'s']].map(([label,value])=>'<div>'+label+'<strong>'+value+'</strong></div>').join('')+'</div>'+
 '<h3>01 &nbsp; Findings</h3><p>'+escapeText(finding)+' '+escapeText(final)+'</p>'+
 '<div class="evidence"><table><thead><tr><th>Measurement</th><th>First</th><th>Peak</th><th>Final</th></tr></thead><tbody>'+
 row('Demand /s','demand')+row('Served /s','served')+row('Lost /s','lost')+row('Queued jobs','lag')+'</tbody></table></div>'+
 '<p>Operating cost &nbsp; <b>'+startCost+' → '+endCost+' credits/h</b> &nbsp; · &nbsp; '+fmt(total('demand'))+' total requests</p>'+
 '<h3>02 &nbsp; Incident profile</h3><div class="traces">'+trace(samples,'lost','Lost requests/s','#c04133')+trace(samples,'lag','Queue depth','#116f95')+'</div>'+
 '<h3>03 &nbsp; Event timeline</h3><ol>'+events.map(([at,msg])=>'<li><time>'+at+'s</time><span>'+escapeText(msg)+'</span></li>').join('')+'</ol>'+
 '<footer>Architect &nbsp; / &nbsp; Simulated workload · One sample per second · Peak values may occur at different times.</footer></article>'
}
export function enablePrint(){
window.addEventListener('beforeprint',()=>{
 const el=$('report').querySelector('.paper')
 if($('report').open&&el){
  document.body.querySelector(':scope > .paper')?.remove()
  document.body.append(el.cloneNode(true))
 }
})
window.addEventListener('afterprint',()=>document.body.querySelector(':scope > .paper')?.remove())
}
