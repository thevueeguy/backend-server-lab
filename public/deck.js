// Keep the accessible DOM controls and the routes in the same coordinate space
// as the WebGL hardware. The plates remain usable while modules load.
export function mountDeck(deck){
 if(!window.matchMedia)return
 const motion=matchMedia('(prefers-reduced-motion: reduce)')
 const devices=[...deck.querySelectorAll('.device')]
 const studio=deck.closest('.stage')
 const shell=studio||deck.closest('.preview')
 const tools=document.createElement('div')
 tools.className='deckTools'
 tools.innerHTML='<span>System view</span><button type="button" aria-pressed="false">Expand</button>'
 shell.querySelector('.diagram').after(tools)
 const expand=tools.querySelector('button')
 const collapse=()=>{
  shell.classList.remove('expanded')
  document.body.classList.remove('viewing')
  expand.textContent='Expand';expand.setAttribute('aria-pressed','false')
 }
 expand.onclick=()=>{
  if(shell.classList.contains('expanded'))return collapse()
  shell.classList.add('expanded')
  document.body.classList.add('viewing')
  expand.textContent='Close view';expand.setAttribute('aria-pressed','true')
  expand.focus()
 }
 document.addEventListener('keydown',e=>{if(e.key==='Escape')collapse()})
 deck.addEventListener('click',e=>{if(e.target.closest('[data-part]'))collapse()},true)
 new MutationObserver(()=>{if(document.querySelector('dialog[open]'))collapse()}).observe(document.body,{attributes:true,attributeFilter:['open'],subtree:true})
 if(!motion.matches&&shell.animate)shell.animate([{opacity:.35,transform:'translateY(16px)'},{opacity:1,transform:'none'}],{duration:560,easing:'cubic-bezier(.2,.85,.25,1)'})

 Promise.all([import('./three.js'),import('./hardware.js')]).then(async ([T,{hardware}])=>{
  const canvas=document.createElement('canvas')
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true})

  const scene=new T.Scene(), camera=new T.OrthographicCamera(0,1,1,0,.1,3000)
  camera.position.z=1400
  const key=new T.DirectionalLight(0xfff5e4,2.7),rim=new T.DirectionalLight(0x65caff,3.6)
  key.position.set(-4,7,6);rim.position.set(5,3,-4)
  scene.add(new T.HemisphereLight(0xe1f6ff,0x7596bf,2),key,rim)
  const models=devices.map((el,i)=>{
   const type=el.querySelector('img').src.split('/').pop().split('.')[0]
   const lamp=new T.MeshBasicMaterial({color:0x54ffce})
   const mesh=hardware(type,lamp),rig=new T.Group()
   mesh.position.y=-({tower:1.3,gateway:.54,cache:.93,db:1.05}[type])
   rig.add(mesh);scene.add(rig)
   rig.rotation.order='XYZ'
   return {rig,mesh,lamp,el,i,type,scale:0}
  })
  const renderer=context?new T.WebGLRenderer({canvas,context,alpha:true,antialias:true}):(await import('./software.js')).software(canvas,models)
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.8))
  let tx=0,ty=0,x=0,y=0,visible=true,id,last=0,dirty=true
  function layout(){
   const w=deck.clientWidth,h=deck.clientHeight
   if(!w||!h)return
   renderer.setSize(w,h,false)
   camera.right=w;camera.top=h;camera.updateProjectionMatrix()
   for(const m of models){
    const size=m.el.clientWidth
    m.base=size/(studio?3.6:3.05)
    m.cx=w*parseFloat(m.el.style.left)/100
    m.cy=h*(1-parseFloat(m.el.style.top)/100)+11
   }
   wake()
  }
  const move=e=>{
   const r=deck.getBoundingClientRect()
   tx=(e.clientX-r.left)/r.width-.5;ty=(e.clientY-r.top)/r.height-.5;wake()
  }
  deck.addEventListener('pointermove',move)
  deck.addEventListener('pointerleave',()=>{tx=ty=0;wake()})
  function wake(){
   dirty=true
   if(!id&&visible&&!document.hidden)id=requestAnimationFrame(frame)
  }
  function frame(now){
   id=0
   if(!visible||document.hidden)return
   const dt=Math.min(.08,(now-last)/1000)
   if(!dirty&&dt<.032){id=requestAnimationFrame(frame);return}
   dirty=false;last=now
   const still=motion.matches,paused=document.body.dataset.paused==='true'
   const ease=(a,b)=>still?b:T.MathUtils.damp(a,b,10,dt)
   x=still?0:ease(x,tx);y=still?0:ease(y,ty)
   let moving=false
   for(const m of models){
    const {rig,mesh,el}=m
    const active=!el.classList.contains('missing')
    const focus=el.matches(':hover,[aria-pressed=true]')
    const target=active?(focus?1.1:1):0
    m.scale=ease(m.scale,target)
    if(Math.abs(m.scale-target)>.002)moving=true
    rig.visible=m.scale>.01
    if(!rig.visible)continue
    rig.scale.setScalar(m.base*m.scale)
    rig.position.set(m.cx,m.cy+(1-Math.min(m.scale,1))*m.base*1.7,0)
    rig.rotation.set(.47+y*.44,-.47+x*.95,0)
    const alarm=studio?document.body.dataset.alarm==='true':!!shell.querySelector('.danger')
    m.lamp.color.setHex(alarm&&el.querySelector('b').textContent.includes('EC2')?0xff6257:0x4dffdf)
    if(!still&&!paused)for(const fan of mesh.userData.rotors)fan.rotation.x+=dt*4
   }
   renderer.render(scene,camera)
   if(!deck.classList.contains('rendered'))deck.classList.add('rendered')
   if(!still&&((context&&!paused)||moving||Math.abs(tx-x)+Math.abs(ty-y)>.002))id=requestAnimationFrame(frame)
  }
  canvas.setAttribute('aria-hidden','true');deck.append(canvas)
  tools.firstChild.textContent=motion.matches?'3D view':'3D view · Move to tilt'
  canvas.addEventListener('webglcontextlost',()=>{
   visible=false;deck.classList.remove('rendered');canvas.remove();tools.firstChild.textContent='System view'
  })
  new ResizeObserver(layout).observe(deck)
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)wake()}).observe(deck)
  new MutationObserver(wake).observe(document.body,{subtree:true,attributes:true,attributeFilter:['class','aria-pressed','data-paused','data-alarm']})
  document.addEventListener('visibilitychange',wake)
  motion.addEventListener('change',wake)
  layout()
 }).catch(()=>deck.classList.remove('rendered'))
}
