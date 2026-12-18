import * as T from './three.js'
import {RoundedBoxGeometry} from './rounded.js'
const geos=new Map(),materials=new Map()
export function hardware(type,led){
 const root=new T.Group(), parts=new Map(), rotors=[]
 const pyro=(key,make)=>{if(!geos.has(key))geos.set(key,make());return geos.get(key)}
 function alloy(name,color,metalness=.4,roughness=.32){
 if(!materials.has(name))materials.set(name,new T.MeshStandardMaterial({name,color,metalness,roughness}))
 return materials.get(name)
 }
 const porcelain=alloy('Enamel',0xf5f2e9,.19,.28),steel=alloy('Satin',0xabb5b6,.8,.3),chrome=alloy('Chrome',0xdce5e4,.92,.17),dark=alloy('Graphite',0x283338,.42,.4),cut=alloy('Recess',0x091416,.1,.55),green=alloy('Patina',0x00685d,.34,.3),gold=alloy('Brass',0xe6ac59,.7,.31),graph=alloy('Fins',0x556267,.65,.38),aqua=alloy('Jade',0x36bbaa,.22,.19)
 const glow=led||new T.MeshBasicMaterial({name:'LED',color:0x42ffdf})
 const pane=alloy('Quartz',0x74d2c2,.27,.17)
 pane.transparent=true;pane.opacity=.26;pane.depthWrite=false
 function shape(mat,geo,x,y,z,a=1,b=1,c=1,rx=0,ry=0,rz=0){
 const key=mat.uuid+geo.uuid
 if(!parts.has(key))parts.set(key,{mat,geo,poses:[]})
 const q=new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz))
 parts.get(key).poses.push(new T.Matrix4().compose(new T.Vector3(x,y,z),q,new T.Vector3(a,b,c)))
 }
 const box=pyro('box',()=>new T.BoxGeometry()),cyl=pyro('cyl',()=>new T.CylinderGeometry(.5,.5,1,48)),bolt=pyro('hex',()=>new T.CylinderGeometry(.5,.5,1,8))
 function block(m,x,y,z,w,h,d,r=0){
 if(!r)return shape(m,box,x,y,z,w,h,d)
 shape(m,pyro([w,h,d,r].join(),()=>new RoundedBoxGeometry(w,h,d,2,r)),x,y,z)
 }
 function drum(m,y,d,h,x=0,z=0){shape(m,cyl,x,y,z,d,h,d)}
 function screw(x,y,z){shape(chrome,bolt,x,y,z,.052,.022,.052);block(dark,x,y+.012,z,.031,.003,.008)}
 function grate(x,y,z,w,d,n){for(let i=0;i<n;i++)block(cut,x-w/2+i*w/(n-1),y,z,w/n*.54,.007,d)}
 function shoe(w,d){
 for(const a of [-1,1])for(const b of [-1,1])drum(cut,.05,.22,.09,a*(w/2-.18),b*(d/2-.18))
 block(dark,0,.125,0,w-.08,.11,d-.08,.045)
 block(steel,0,.192,0,w,.064,d,.03)
 }
 const pi=Math.PI
 if(type==='tower'){
 shoe(1.62,1.64)
 block(porcelain,0,1.39,0,1.59,2.39,1.64,.085)
 block(steel,0,1.39,.795,1.49,2.27,.081,.04)
 block(cut,0,1.385,.82,1.36,2.17,.085,.037)
 // Field-replaceable sleds with individual latches, perforations and indicators
 for(let i=0;i<6;i++){
 const y=.555+i*.296
 block(dark,0,y,.866,1.29,.268,.093,.024)
 block(graph,-.093,y,.92,.96,.208,.026,.012)
 for(let j=0;j<17;j++)block(cut,-.53+.054*j,y,.937,.03,.155,.014)
 block(steel,-.495,y,.967,.166,.05,.048,.012)
 block(cut,.484,y,.926,.214,.19,.035,.016)
 block(glow,.484,y+.04,.948,.134,.042,.01)
 block(i===4?gold:graph,.48,y-.04,.948,.115,.025,.012)
 }
 block(steel,0,2.305,.88,1.28,.176,.082,.022)
 block(green,-.396,2.31,.926,.414,.097,.015)
 for(let j=0;j<4;j++)block(glow,-.54+j*.08,2.32,.935,.044,.039,.009)
 for(let j=0;j<2;j++)block(cut,.21+j*.146,2.31,.927,.108,.057,.013)
 shape(glow,cyl,.534,2.31,.928,.078,.02,.078,pi/2)
 for(const a of [-1,1]){
 block(dark,a*.79,1.39,0,.047,2.146,1.374,.022)
 block(cut,a*.818,1.39,0,.02,2.008,1.23)
 for(let k=0;k<2;k++){
 let y=.918+k*.944
 let ax=a*.85
 shape(graph,cyl,ax,y,0,.87,.053,.87,0,0,pi/2)
 shape(cut,cyl,a*.88,y,0,.788,.012,.788,0,0,pi/2)
 const rotor=new T.Group();rotor.position.set(a*.902,y,0)
 for(let j=0;j<8;j++){
 const t=pi*j/4
 const blade=new T.Mesh(pyro('blade',()=>new RoundedBoxGeometry(.035,.28,.095,1,.02)),graph)
 blade.rotation.x=t+.42;blade.position.set(0,Math.cos(t)*.226,Math.sin(t)*.226);rotor.add(blade)
 }
 rotors.push(rotor);root.add(rotor)
 shape(steel,cyl,a*.935,y,0,.235,.052,.235,0,0,pi/2)
 shape(green,cyl,a*.964,y,0,.139,.012,.139,0,0,pi/2)
 for(const b of [-1,1])for(const c of [-1,1])shape(chrome,bolt,a*.89,y+b*.4,c*.4,.052,.03,.052,0,0,pi/2)
 }
 for(const b of [-1,1])block(steel,a*.855,1.398,b*.592,.033,1.98,.034)
 block(glow,a*.858,2.408,0,.022,.036,.86)
 }
 block(graph,0,1.367,-.813,1.31,2.08,.043,.02)
 for(let i=0;i<22;i++)block(cut,0,.51+i*.073,-.841,1.17,.042,.015)
 block(dark,0,2.583,-.08,1.21,.026,1.045,.012)
 for(let j=0;j<22;j++)block(graph,-.554+j*.053,2.6,-.08,.024,.011,.969)
 for(const a of [-1,1])for(const b of [-1,1])screw(a*.646,2.589,b*.674)
 block(green,-.344,2.59,.611,.524,.013,.083)
 for(let j=0;j<9;j++)block(dark,.25+j*.034,2.59,.611,.013+(j%3)*.007,.009,.096)
 }else if(type==='gateway'){
 shoe(2.18,1.62)
 block(porcelain,0,.582,0,2.24,.815,1.7,.119)
 block(steel,0,.58,.823,2.09,.625,.117,.054)
 block(dark,0,.58,.88,1.966,.5,.048,.022)
 for(let i=0;i<6;i++){
 const x=-.789+.317*i
 block(steel,x,.592,.917,.278,.276,.048,.019)
 block(cut,x,.595,.941,.222,.182,.022)
 for(let k=0;k<6;k++)block(gold,x-.072+k*.028,.536,.957,.012,.051,.008)
 block(green,x,.737,.957,.125,.043,.007)
 block(glow,x+.073,.737,.957,.06,.029,.008)
 }
 grate(-.19,.993,-.256,1.32,.683,27)
 for(let j=0;j<3;j++)block(green,-.83+j*.125,.993,.51,.069,.009,.22)
 for(let i=0;i<16;i++)for(const a of [-1,1])block(cut,1.12*a,.586,-.584+i*.075,.008,.393,.04)
 for(const a of [-1,1])for(const b of [-1,1])screw(.93*a,.99,b*.66)
 }else if(type==='cache'){
 shoe(1.98,1.81)
 for(let j=0;j<4;j++){
 const y=.35+j*.405
 block(green,0,y,0,1.94,.115,1.77,.053)
 block(aqua,0,y+.06,0,1.95,.033,1.78,.016)
 for(let k=0;k<4;k++){
 block(dark,-.579+k*.386,y+.137,.02,.309,.101,1.042,.026)
 for(let l=0;l<6;l++)block(gold,-.697+k*.386+l*.045,y+.098,.58,.021,.019,.1)
 }
 block(glow,.48,y,.891,.546,.032,.009)
 }
 block(pane,0,1.887,0,1.95,.09,1.78,.044)
 for(const a of [-1,1])for(const b of [-1,1]){
 drum(chrome,1.073,.115,1.78,.837*a,.742*b)
 drum(steel,1.971,.172,.074,.837*a,.742*b);screw(.837*a,2.008,.742*b)
 }
 }else{
 drum(dark,.09,1.92,.16);drum(steel,.22,2.07,.17)
 for(let i=0;i<4;i++){
 const y=.33+i*.485
 drum(chrome,y,2.084,.05);drum(steel,y+.067,2.106,.097);drum(porcelain,y+.14,2.09,.065)
 if(i===3)break
 drum(dark,y+.308,1.781,.302);drum(green,y+.317,1.80,.18)
 drum(glow,y+.348,1.81,.035)
 for(let j=0;j<36;j++){
 const t=2*pi*j/36
 shape(j%3?graph:chrome,box,.925*Math.sin(t),y+.315,.925*Math.cos(t),.034,.286,.049,0,t,0)
 }
 }
 drum(chrome,1.978,1.87,.043);drum(steel,2.015,1.717,.046);drum(dark,2.041,.782,.045)
 drum(chrome,2.072,.657,.045);drum(green,2.095,.446,.02)
 for(let i=0;i<8;i++)screw(.791*Math.cos(pi*i/4),2.041,.791*Math.sin(pi*i/4))
 }
 for(const {mat,geo,poses} of parts.values()){
 const mesh=new T.InstancedMesh(geo,mat,poses.length)
 poses.forEach((p,i)=>mesh.setMatrixAt(i,p))
 mesh.castShadow=mat!==pane;mesh.receiveShadow=true;root.add(mesh)
 }
 root.userData.rotors=rotors
 return root
}
