import {parts,max,lessons,blueprints,evaluate,validRoom} from './engine.js'
import * as audio from './audio.js'
const $=k=>document.getElementById(k),fmt=n=>n.toLocaleString('en-US')
const order=[9,6,1,10,5,14,4,11,2,13,8,7,0,15,3,12]
const xy=i=>[500+(i%4-(i>>2))*118,295+(i%4+(i>>2)-3)*64]
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem('architect-room-'+k))??d}catch{return d}}
const write=(k,v)=>{try{localStorage.setItem('architect-room-'+k,JSON.stringify(v));return true}catch{return false}}
function list(k){
 const items=read(k,[])
 return Array.isArray(items)?items:[]
}
const progress=new Set(list('lessons').filter(i=>Number.isInteger(i)&&lessons[i]))
let lastDraft=''
function autosave(){
 if(lesson>=0){lastDraft='';$('draft').textContent='Practice · sandbox preserved';return}
 const data=JSON.stringify(room)
 if(data!==lastDraft){
  lastDraft=data
  $('draft').textContent=write('draft',room)?'Autosaved on this device':'Storage unavailable · temporary room'
 }
}
let room,lag=0,history=[],lesson=-1,focus='api',selected=-1,paused=false,speed=1,stable=0,cleared=false,drag=null,prior='',pending=-1
const modal=$('modal')
function notice(s){$('note').textContent=s}
function layout(spec){
 const [name,keys,load,writes,fault]=spec,slots=Array(16).fill('')
 if(keys)keys.split(' ').forEach((k,i)=>slots[order[i]]=k)
 return {name,slots,load,writes,fault}
}
function reset(data,index=-1){
 room=structuredClone(data);lesson=index;history=[];lag=stable=0;paused=cleared=false;prior='';pending=-1
 $('name').textContent=room.name;$('mode').textContent=lesson<0?'CUSTOM ROOM':'PATTERN '+(index+1)+' / '+lessons.length
 $('task').hidden=index<0
 for(const k of ['load','writes','fault']){$(k).value=room[k];$(k).disabled=index>=0}
 modal.close();notice(index<0?'Select a machine or a free bay.':'Meet the objective for 3 seconds.')
 inspect('api');draw();refresh()
}
function inspect(k,i=-1){
 focus=k;selected=i
 const [name,,price,why,trade]=parts[k]
 $('info').innerHTML=`<small>${i>=0?'BAY '+(i+1):'COMPONENT GUIDE'}</small><h2>${name}</h2><p>${why}</p><strong>Tradeoff</strong><p>${trade}</p><div class="row"><button id="install" class="primary">Add · ${price} cr/h</button>${i<0?'':'<button id="remove">Remove</button>'}</div><p id="preview"></p>`
 $('install').onclick=()=>add(k)
 if(i>=0)$('remove').onclick=()=>{
 if(k==='queue'&&lag){notice('Drain the queue before removing Kafka.');return}
 remember();room.slots[i]='';audio.motion(false);inspect(k);notice(name+' removed.');draw();refresh()
 }
 document.querySelectorAll('[data-kind]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.kind===k))
 document.querySelectorAll('[data-bay]').forEach(b=>b.classList.toggle('selected',+b.dataset.bay===selected))
 if(room)refresh()
}
function remember(){history.push(structuredClone(room));if(history.length>40)history.shift();stable=0}
function empty(){return pending>=0&&!room.slots[pending]?pending:order.find(i=>!room.slots[i])}
function add(k,i=empty()){
 if(i===undefined||room.slots[i]||evaluate(room,lag).n[k]>=max[k]){notice('Choose an empty bay and check component limits.');return}
 remember();room.slots[i]=k;pending=-1;audio.motion(true);inspect(k,i);draw();refresh();notice(parts[k][0]+' installed in bay '+(i+1)+'.')
}
function draw(){
 const sockets={},paths=[]
 $('bays').replaceChildren()
 room.slots.forEach((k,i)=>{
 const [x,y]=xy(i),b=document.createElement('button')
 b.className='bay '+(k||'empty')+(i===selected?' selected':'')+(i===pending?' target':'')
 b.dataset.bay=i;b.style.cssText='left:'+x/10+'%;top:'+y/5.6+'%;z-index:'+y
 b.title=k?parts[k][0]+' · Bay '+(i+1):'Empty bay '+(i+1)
 b.setAttribute('aria-label',b.title)
 b.innerHTML='<span class="tile"></span>'
 if(k){
 const list=sockets[k]??=[];list.push(i)
 b.innerHTML+='<img draggable="false" alt="" src="plates/'+parts[k][1]+'.webp"><strong>'+({lb:'Balancer',api:'API',db:'SQL',cache:'Redis',queue:'Kafka',replica:'Replica',shard:'Shard',worker:'Worker',guard:'Limiter'}[k])+(max[k]>1?' '+list.length:'')+'</strong>'
 makeMovable(b,{i})
 if(k==='api'&&list.length===1&&room.fault==='down'){b.classList.add('offline');b.querySelector('strong').textContent='Offline'}
 }else b.innerHTML+='<span class="plus">+</span>'
 b.onclick=()=>{
 if(k){pending=-1;inspect(k,i);draw();notice('Drag to move, or tap an empty bay to relocate.')}
 else if(selected>=0)move(selected,i)
 else{pending=i;draw();notice('Bay '+(i+1)+' ready. Choose equipment and press Add.');refresh()}
 }
 $('bays').append(b)
 })
 function link(a,b){for(const i of sockets[a]||[])for(const j of sockets[b]||[]){
 if(!sockets.lb&&a==='api'&&i!==sockets.api[0])continue
 paths.push('<path d="M'+xy(i).join(' ')+' L'+xy(j).join(' ')+'"/>')
 }}
 link('guard',sockets.lb?'lb':'api');link('lb','api')
 for(const k of ['cache','db','queue'])link('api',k)
 link('db','replica');link('db','shard');link('queue','worker')
 $('wires').innerHTML=paths.join('')
}
function move(i,j){if(!room.slots[i]||room.slots[j])return
 remember();const k=room.slots[i];room.slots[j]=k;room.slots[i]='';pending=-1;inspect(k,j);draw();audio.motion(true);notice('Moved to bay '+(j+1)+'. Connections updated.')}
function refresh(){
 autosave()
 const m=evaluate(room,lag)
 $('progress').textContent=progress.size+'/'+lessons.length
 $('pause').textContent=paused?'Resume':'Pause';$('undo').disabled=!history.length
 $('rps').textContent=fmt(room.load)+'/s';$('mix').textContent=room.writes+'%'
 for(const id of ['served','loss','bill'])$(id).textContent=fmt(m[id])
 $('lag').textContent=fmt(lag);$('loss').className=m.loss?'bad':''
 $('cause').textContent=m.cause;$('why').textContent=m.why;$('coach').classList.toggle('bad',!m.ok)
 $('recommend').hidden=!m.add
 if(m.add){$('recommend').textContent='Inspect '+parts[m.add][0];$('recommend').onclick=()=>{inspect(m.add);draw();$('info').scrollIntoView({block:'nearest'})}}
 $('meter').innerHTML='<small>CAPACITY / SECOND</small>'+[['API after filtering',m.compute],['SQL work',m.sql+' / '+m.storage],['Cache hits',Math.round(m.hit*100)+'%'],['Jobs in / out',m.incoming+' / '+m.done],['Worker capacity',m.drain]].map(([s,v])=>'<div>'+s+'<b>'+v+'</b></div>').join('')
 for(const k in parts)$('count-'+k).textContent=m.n[k]+' / '+max[k]
 const full=m.n[focus]>=max[focus],i=empty()
 $('install').disabled=full||i===undefined
 if($('install').disabled)$('preview').textContent=full?'Component limit reached.':'No free bays.'
 else{
 const alt=structuredClone(room);alt.slots[i]=focus
 const a=evaluate(alt,lag),gain=a.served-m.served
 $('preview').textContent='If added now · '+(gain>=0?'+':'')+fmt(gain)+' requests/s · '+fmt(a.next)+' queued after 1s'
 }
 if(lesson>=0){
 const goal=lessons[lesson]
 $('task').innerHTML='<b>'+(cleared?'Completed':stable+' / 3s')+'</b> '+(cleared?goal[6]:goal[5])+'<button id="next">'+(cleared?'Next lesson':'Show principle')+'</button>'
 $('next').onclick=()=>cleared?chooseLesson((lesson+1)%lessons.length):notice(goal[6])
 }
 if(!paused&&audio.enabled){
 audio.airflow(Math.min(1,room.load/Math.max(1,m.active*3000)),m.active)
 if(prior!==m.cause){if(prior||!m.ok)audio.alarm(m.ok?0:1);prior=m.cause}
 }
}
for(const [k,[name,img,cost]] of Object.entries(parts)){
 const b=document.createElement('button');b.dataset.kind=k;b.draggable=false
 b.innerHTML='<img src="plates/'+img+'.webp" draggable="false" alt=""><span>'+name+'<em>'+cost+' cr/h</em></span><b id="count-'+k+'"></b>'
 makeMovable(b,{k})
 b.onclick=()=>{inspect(k);draw();if(innerWidth<960)$('info').scrollIntoView({block:'center'})}
 $('parts').append(b)
}
function makeMovable(button,payload){
 button.draggable=false
 button.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return
 drag={...payload,id:e.pointerId,x:e.clientX,y:e.clientY}
 }
}
let suppress=false
function dropTarget(e){
 return document.elementFromPoint(e.clientX,e.clientY)?.closest('.bay.empty')
}
document.addEventListener('pointermove',e=>{
 if(!drag||drag.id!==e.pointerId)return
 if(!drag.ghost){
 if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return
 const k=drag.k||room.slots[drag.i]
 const g=document.createElement('img');g.src='plates/'+parts[k][1]+'.webp';g.id='ghost';g.alt='';drag.ghost=g;document.body.append(g)
 }
 drag.ghost.style.left=e.clientX+'px';drag.ghost.style.top=e.clientY+'px'
 const bay=dropTarget(e)
 if(drag.hover!==bay){drag.hover?.classList.remove('hover');bay?.classList.add('hover');drag.hover=bay}
})
function drop(e){
 if(!drag||drag.id!==e.pointerId)return
 const d=drag;drag=null
 if(!d.ghost)return
 d.ghost.remove();d.hover?.classList.remove('hover')
 if(e.type==='pointercancel')return
 suppress=true;setTimeout(()=>suppress=false,0)
 const bay=dropTarget(e)
 if(!bay){notice('Drop equipment on an empty bay.');return}
 const i=Number(bay.dataset.bay)
 if(d.k)add(d.k,i);else move(d.i,i)
}
document.addEventListener('click',e=>{if(suppress){e.preventDefault();e.stopImmediatePropagation()}},true)
document.addEventListener('pointerup',drop)
document.addEventListener('pointercancel',drop)
$('pause').onclick=()=>{paused=!paused;if(paused)audio.airflow(0,0);refresh()}
$('sound').onclick=()=>{audio.toggle();$('sound').textContent=audio.enabled?'Mute':'Enable sound';refresh()}
$('speed').onclick=()=>{speed=speed===1?5:1;$('speed').textContent=speed+'×'}
$('undo').onclick=()=>{
 if(!history.length)return
 if(lag&&!history.at(-1).slots.includes('queue')){notice('Drain pending jobs before undoing Kafka.');return}
 const last=history.pop();room.slots=last.slots;pending=-1;stable=0;inspect(focus);draw();notice('Layout restored. Traffic and queue history retained.')
}
for(const k of ['load','writes','fault'])$(k).oninput=()=>{room[k]=k==='fault'?$(k).value:+$(k).value;draw();refresh()}
function dialog(title,body){
 modal.innerHTML='<div class="title"><h2>'+title+'</h2><button id="close">Close</button></div>'+body
 $('close').onclick=()=>modal.close();modal.showModal()
}
function chooseLesson(i){reset(layout(lessons[i]),i)}
$('study').onclick=()=>{
 dialog('System design patterns','<p>Each lesson loads a fresh room with a fixed workload. Save your current design first. Meet the goal with no losses and no backlog for three simulated seconds.</p><div id="choices"></div>')
 lessons.forEach(([label,,, ,fault,goal],i)=>{
 const b=document.createElement('button');b.innerHTML='<strong>'+(progress.has(i)?'✓ ':i+1+'. ')+label+'</strong><p>'+goal+'</p>'
 b.onclick=()=>chooseLesson(i);$('choices').append(b)
 })
}
$('save').onclick=()=>{
 dialog('Save on this device','<form><label>Room name<input required maxlength="40" id="roomName"></label><p>Save your layout and workload as a new sandbox. Pending jobs and lesson progress are separate.</p><button class="primary">Save design</button></form>')
 $('roomName').value=room.name;$('roomName').select()
 modal.querySelector('form').onsubmit=e=>{e.preventDefault();const name=$('roomName').value.trim();if(!name)return
 const rooms=list('rooms');rooms.push({...room,name});notice(write('rooms',rooms)?'Saved to Rooms.':'Storage unavailable.');modal.close()}
}
$('open').onclick=()=>{
 dialog('Choose a room','<p>Opening a room replaces the current layout and clears pending jobs.</p><div id="choices"></div>')
 const saved=read('draft',null)
 const resume=lesson>=0&&validRoom(saved)?[saved]:[]
 for(const data of [...blueprints.map(layout),...list('rooms').filter(validRoom),...resume]){
 const b=document.createElement('button');b.textContent=(resume.includes(data)?'Resume sandbox · ':'')+data.name+' · '+fmt(data.load)+'/s';b.onclick=()=>reset(data);$('choices').append(b)
 }
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&audio.enabled)$('sound').click()})
const draft=read('draft',null)
reset(validRoom(draft)?draft:layout(blueprints[0]))
if(validRoom(draft))notice('Restored your layout and workload. Queue starts empty.')
setInterval(()=>{
 if(paused||modal.open||document.hidden)return
 for(let t=0;t<speed;t++){
 const m=evaluate(room,lag);lag=m.next
 if(lesson>=0&&!cleared){
 stable=m.ok&&lessons[lesson][7](m)?stable+1:0
 if(stable>=3){cleared=true;progress.add(lesson);write('lessons',[...progress]);audio.alarm(0);notice('Pattern completed. Try the next design.')}
 }
 }
 refresh()
},1000)
$('replay').onclick=e=>{
 try{sessionStorage.setItem('replay-room',JSON.stringify(room))}
 catch{e.preventDefault();notice('Allow session storage to replay this room.')}
}
