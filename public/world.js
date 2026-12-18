import {hardware} from './hardware.js'
import * as T from './three.js'
const $=id=>document.getElementById(id)
const mint=0x00b9a4,orange=0xf68122,metal=0xb0b6b2,body=0xf9f5e9,black=0x253335
export function world(select){
 const stage=$('scene'),labels=$('labels')
 let renderer
 try{renderer=new T.WebGLRenderer({antialias:true,alpha:true})}catch(e){return fallback(select)}
 stage.append(renderer.domElement)
 renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-6,6,5,-5,.1,100),sun=new T.DirectionalLight(0xfff6e2,2.45)
 sun.position.set(-5,10,5);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);Object.assign(sun.shadow.camera,{left:-10,right:10,bottom:-10,top:10});sun.shadow.normalBias=.012;sun.shadow.bias=-.00025
 scene.add(sun,new T.HemisphereLight(0xffffff,0xb8c4c8,1.12))
 const studio=new T.Scene()
 studio.background=new T.Color(0xaaaaaa)
 for(const [x,y,z,width,height,power] of [[-4,4,2,4,6,3],[3,3,-4,5,3,2.7],[4,0,1,3,5,.05],[1,1,5,1,6,2],[0,-4,0,10,10,.24]]){
 const card=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({color:new T.Color(power,power,power),side:T.DoubleSide}))
 card.position.set(x,y,z);card.lookAt(0,0,0);studio.add(card)
 }
 const pmrem=new T.PMREMGenerator(renderer)
 scene.environment=pmrem.fromScene(studio).texture;scene.environmentIntensity=.62
 pmrem.dispose();studio.children.forEach(c=>{c.geometry.dispose();c.material.dispose()})
 const rim=new T.DirectionalLight(0xcceaff,1.45);rim.position.set(6,4,-5);scene.add(rim)
 const floor=new T.Mesh(new T.PlaneGeometry(80,80),new T.ShadowMaterial({opacity:.17}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor)
 const marks=[]
 for(let i=-16;i<=16;i++)for(let j=-16;j<=16;j++)marks.push(i-.055,0,j,i+.055,0,j,i,0,j-.055,i,0,j+.055)
 scene.add(new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(marks,3)),new T.LineBasicMaterial({color:0xa7a89d,transparent:true,opacity:.6})))
 let yaw=.33,zoom=1,elev=.68,w=0,h=0,span
 function resize(){
 w=stage.clientWidth;h=stage.clientHeight;renderer.setSize(w,h,false)
 span=Math.max(13.5,10.35*w/h)/zoom
 cam.left=-span/2;cam.right=span/2;cam.top=span*h/w/2;cam.bottom=-cam.top
 cam.position.set(20*Math.sin(yaw)*Math.cos(elev),20*Math.sin(elev)+.55,20*Math.cos(yaw)*Math.cos(elev));cam.lookAt(0,.55,0);cam.updateProjectionMatrix()
 }
 new ResizeObserver(resize).observe(stage);resize()
 $('plus').onclick=()=>{zoom=Math.min(1.9,zoom*1.16);resize()}
 $('minus').onclick=()=>{zoom=Math.max(.66,zoom/1.16);resize()}
 $('home').onclick=()=>{zoom=1;yaw=.33;elev=.68;resize()}
 let drag
 stage.onpointerdown=e=>{drag=[e.clientX,e.clientY,yaw,elev];stage.setPointerCapture(e.pointerId)}
 stage.onpointermove=e=>{if(drag){yaw=drag[2]-(e.clientX-drag[0])*.007;elev=Math.min(1.35,Math.max(.3,drag[3]+(e.clientY-drag[1])*.005));resize()}}
 stage.onpointercancel=()=>drag=null
 stage.onpointerup=e=>{
 if(drag&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<7){
 const rect=stage.getBoundingClientRect(),ray=new T.Raycaster()
 ray.setFromCamera(new T.Vector2((e.clientX-rect.left)*2/w-1,1-(e.clientY-rect.top)*2/h),cam)
 const hit=ray.intersectObjects(records.map(a=>a.obj),true)[0]
 if(hit){let p=hit.object;while(p.parent!==scene)p=p.parent;if(p.userData.id)select(p.userData.id)}
 }drag=null
 }
 function pin(name,id){
 const el=document.createElement('div');el.className='pin'+(id?' api':'');el.textContent=name
 if(id){el.prepend(document.createElement('em'));el.onclick=()=>select(id)}
 labels.append(el);return el
 }
 const records=[]
 function device(name,x,z,id){
 const obj=new T.Group();scene.add(obj);obj.position.set(x,0,z);obj.userData.id=id
 const rec={obj,el:pin(name,id),id,x,z};records.push(rec);return rec}
 for(const [name,x,z,type] of [['Gateway',-4.65,0,'gateway'],['PostgreSQL',4.45,1.65,'db'],['Redis',4.45,-1.8,'cache']]){
 device(name,x,z).obj.add(hardware(type))
 }
 function tower(row){
 const r=device(row.name,row.x,row.z,row.id),g=r.obj
 r.lamp=new T.MeshBasicMaterial({color:mint})
 const model=hardware('tower',r.lamp);g.add(model);r.rotors=model.userData.rotors
 r.ring=new T.Mesh(new T.RingGeometry(1.19,1.245,64),new T.MeshBasicMaterial({color:0x00796b,side:T.DoubleSide,transparent:true}))
 r.ring.rotation.x=-Math.PI/2;r.ring.position.y=.044;g.add(r.ring)
 r.born=performance.now();return r
 }
 let links=[]
 const dot=new T.SphereGeometry(.061,8,6),light=new T.MeshBasicMaterial({color:0xb6fff2})
 function clear(){
 for(const l of links){scene.remove(l.g);l.tube.geometry.dispose();l.tube.material.dispose()}links=[]
 }
 function link(x,z,a,b,id){
 const g=new T.Group();scene.add(g)
 const mid=(x+a)/2
 const path=new T.CatmullRomCurve3((a===x?[[x,z],[x,b]]:[[x,z],[mid-.42,z],[mid+.42,b],[a,b]]).map(([k,j])=>new T.Vector3(k,.036,j)))
 const tube=new T.Mesh(new T.TubeGeometry(path,36,.056,7,false),new T.MeshStandardMaterial({color:mint}))
 g.add(tube)
 const balls=Array.from({length:8},()=>{let m=new T.Mesh(dot,light);g.add(m);return m})
 links.push({g,tube,path,balls,id})
 }
 let state={rows:[],grade:0,u:0},sig=''
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
 function update(next){
 state=next
 const key=next.rows.map(r=>r.id).join()
 if(sig===key)return
 sig=key;clear()
 for(const r of records)if(r.id&&!r.dying&&!next.rows.some(s=>s.id===r.id)){r.dying=performance.now();r.el.remove()}
 for(const row of next.rows){
 const r=records.find(v=>v.id===row.id&&!v.dying)||tower(row)
 r.x=row.x;r.z=row.z
 link(-4.65,0,row.x,row.z,row.id)
 link(row.x,row.z,4.45,row.z<0?-1.8:1.65,row.id)
 }
 link(4.45,-1.8,4.45,1.65,0)
 }
 let phase=0,prev=performance.now()
 function draw(t){
 requestAnimationFrame(draw)
 if(document.hidden||document.body.classList.contains('systems'))return
 const dt=Math.max(0,Math.min(.08,(t-prev)/1000));phase+=dt*(.2+state.u*.4);prev=t
 const pulse=reduce?0:Math.sin(t*.005)*.5+.5
 for(const r of [...records]){
 let p=r.obj.position
 if(r.id){
 const row=state.rows.find(v=>v.id===r.id)
 if(r.dying){
 const f=(t-r.dying)/480
 if(f>=1||reduce){scene.remove(r.obj);records.splice(records.indexOf(r),1);r.ring.geometry.dispose();r.ring.material.dispose();r.obj.traverse(m=>{if(m.isInstancedMesh)m.dispose()});r.lamp.dispose();continue}
 p.y=4*f*f;r.obj.scale.setScalar(1-f);continue
 }
 p.x+=(r.x-p.x)*(reduce?1:.12);p.z+=(r.z-p.z)*(reduce?1:.12)
 const f=reduce?1:Math.min(1,Math.max(0,(t-r.born)/350));p.y=3*(1-f)**3;r.obj.scale.setScalar(.75+.25*f)
 if(row.on&&!reduce)for(const fan of r.rotors)fan.rotation.x+=dt*(2+state.u*9)
 const color=!row.on?0x85332d:state.grade>=2?0xe74312:state.grade?orange:mint
 r.lamp.color.setHex(color).multiplyScalar(!row.on?.3:1+state.grade*pulse)
 r.ring.visible=state.sel===r.id||state.grade>0||!row.on
 r.ring.material.color.setHex(row.on&&!state.grade?0x00796b:color)
 r.ring.material.opacity=state.grade&&row.on?.52+.48*pulse:1
 r.ring.scale.setScalar(state.grade&&row.on?1+pulse*.13:1)
 r.el.classList.toggle('selected',state.sel===r.id);r.el.style.setProperty('--lamp','#'+color.toString(16).padStart(6,'0'))
 }
 const point=p.clone().project(cam)
 r.el.style.left=(point.x+1)*w/2+'px';r.el.style.top=((1-point.y)*h/2+(.58*w/span))+'px'
 }
 for(let l of links){
 const on=l.id?state.rows.find(r=>r.id===l.id).on:state.rows.some(r=>r.on)
 l.tube.material.color.setHex(!on?0x909893:state.grade>1?0xef5e22:state.grade?orange:0x00897a)
 l.balls.forEach((b,j)=>{b.visible=on&&j<Math.ceil(state.u*8);if(b.visible)b.position.copy(l.path.getPoint((j/8+(reduce?0:phase))%1))})
 }
 renderer.render(scene,cam)
 }
 requestAnimationFrame(draw);return update
}
function fallback(select){
 $('hint').textContent='Fixed view · Select a server'
 $('home').parentElement.hidden=true
 const scene=$('scene')
 scene.className='fixed'
 let last='',prior=new Set()
 return s=>{
 const key=JSON.stringify(s.rows)+s.grade+s.sel
 if(key===last)return;last=key
 const color=['#008779','#ea861c','#e14218','#863e35'][s.grade]
 const nodes=[['gateway','Gateway',13,50],['cache','Redis',85,34],['db','PostgreSQL',85,66]]
 let paths=''
 for(const r of s.rows){
 const x=50+r.x*8,y=50+r.z*8.2
 nodes.push(['tower',r.name,x,y,r])
 paths+='<path class="'+(r.on?'flow':'')+'" d="M13 50 L'+x+' '+y+' L85 '+(y<50?34:66)+'" stroke="'+(r.on?color:'#adb2ae')+'"/>'
 }
 scene.innerHTML='<svg viewBox="0 0 100 100" preserveAspectRatio="none"><g fill="none" stroke-width=".65">'+paths+'</g></svg>'
 for(const [type,label,x,y,r] of nodes){
 const el=document.createElement(r?'button':'div')
 el.className='plate'+(r&&!r.on?' off':'')
 el.style.cssText='left:'+x+'%;top:'+y+'%;--lamp:'+(r&&!r.on?'#863e35':color)
 el.innerHTML='<img alt="" src="'+(window.plates?.[type]||'plates/'+type+'.webp')+'"><span class="pin'+(r&&s.sel===r.id?' selected':'')+'">'+(r?'<em></em>':'')+label+(r&&!r.on?' · Off':'')+'</span>'
 if(r){el.onclick=()=>select(r.id);if(!prior.has(r.id))el.classList.add('placed')}
 scene.append(el)
 }
 prior=new Set(s.rows.map(r=>r.id))
 }
}
