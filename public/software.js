// Orthographic CPU renderer for the hardware view on browsers without WebGL2.
// Flatten static instance transforms once, then cache a small set of lit views.
import {Matrix4,Vector3} from './three.js'
function flatten(mesh){
 const data=[],instance=new Matrix4(),world=new Matrix4(),p=new Vector3()
 mesh.updateMatrixWorld(true)
 mesh.traverse(obj=>{
  if(!obj.isMesh||obj.material.transparent)return
  const {index,attributes}=obj.geometry
  const count=(index||attributes.position).count
  const rgb=obj.material.color.getHex()
  for(let i=0;i<(obj.count||1);i++){
   if(obj.isInstancedMesh)obj.getMatrixAt(i,instance)
   else instance.identity()
   world.multiplyMatrices(obj.matrixWorld,instance)
   for(let j=0;j<count;j++){
    p.fromBufferAttribute(attributes.position,index?index.getX(j):j).applyMatrix4(world)
    data.push(p.x,p.y,p.z)
    if(j%3===2)data.push(rgb)
   }
  }
 })
 return new Float32Array(data)
}
function raster(data,yaw,pitch,size){
 const tile=document.createElement('canvas')
 tile.width=tile.height=size
 const ctx=tile.getContext('2d'),image=ctx.createImageData(size,size),pixels=image.data
 const depth=new Float32Array(size*size).fill(-Infinity)
 const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch)
 const k=size/4.1,q=new Float64Array(9)
 for(let i=0;i<data.length;i+=10){
  for(let j=0;j<9;j+=3){
   const x=data[i+j],y=data[i+j+1],z=data[i+j+2],rz=z*a-x*b
   q[j]=size/2+k*(x*a+z*b)
   q[j+1]=size/2-k*(y*c-rz*d)
   q[j+2]=k*(rz*c+y*d)
  }
  const ax=q[0],ay=q[1],az=q[2],ux=q[3]-ax,uy=q[4]-ay,uz=q[5]-az,vx=q[6]-ax,vy=q[7]-ay,vz=q[8]-az
  const area=ux*vy-uy*vx
  if(area>=-.001)continue
  const nx=uz*vy-uy*vz,ny=uz*vx-ux*vz,nz=-area
  const light=.52+Math.max(0,(-nx*.42+ny*.74+nz*.52)/Math.sqrt(nx*nx+ny*ny+nz*nz))*.65
  const color=data[i+9],r=(color>>16)*light,g=((color>>8)&255)*light,blue=(color&255)*light+6
  const x0=Math.max(0,Math.ceil(Math.min(ax,q[3],q[6]))),x1=Math.min(size-1,Math.max(ax,q[3],q[6]))
  const y0=Math.max(0,Math.ceil(Math.min(ay,q[4],q[7]))),y1=Math.min(size-1,Math.max(ay,q[4],q[7]))
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const u=((x-ax)*vy-(y-ay)*vx)/area,v=(ux*(y-ay)-uy*(x-ax))/area
   if(u<0||v<0||u+v>1.00001)continue
   const z=az+uz*u+vz*v,j=y*size+x
   if(z<=depth[j])continue
   depth[j]=z
   pixels[4*j]=r;pixels[4*j+1]=g;pixels[4*j+2]=blue;pixels[4*j+3]=255
  }
 }
 ctx.putImageData(image,0,0)
 return tile
}
export function software(canvas,models){
 const ctx=canvas.getContext('2d'),geometry=new Map(),cache=new Map()
 let ratio=1
 for(const m of models){
  if(!geometry.has(m.type))geometry.set(m.type,flatten(m.mesh))
 }
 return {
  setPixelRatio(n){ratio=n},
  setSize(w,h){canvas.width=w*ratio;canvas.height=h*ratio;ctx.setTransform(ratio,0,0,ratio,0,0)},
  render(){
   const height=canvas.height/ratio
   ctx.clearRect(0,0,canvas.width,height)
   for(const {rig,type} of models){
    if(!rig.visible)continue
    const yaw=Math.round(rig.rotation.y*14)/14,pitch=Math.round(rig.rotation.x*10)/10
    const key=[type,yaw,pitch].join('/')
    if(!cache.has(key)){
     if(cache.size>=36)cache.delete(cache.keys().next().value)
     cache.set(key,raster(geometry.get(type),yaw,pitch,288))
    }
    const size=rig.scale.x*4.1
    ctx.drawImage(cache.get(key),rig.position.x-size/2,height-rig.position.y-size/2,size,size)
   }
  }
 }
}
