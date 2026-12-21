import assert from 'node:assert/strict'
import {hardware} from '../public/hardware.js'
import {software} from '../public/software.js'
import {Group} from '../public/three.js'
const frames=[]
global.document={createElement:()=>({getContext:()=>({
 createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
 putImageData:image=>frames.push(image.data)
})})}
const canvas={getContext:()=>({setTransform(){},clearRect(){},drawImage(){}})}
const models=['tower','gateway','db','cache'].map(type=>{
 const rig=new Group(),mesh=hardware(type)
 mesh.position.y=-1
 rig.add(mesh)
 return {rig,mesh,type}
})
const renderer=software(canvas,models)
renderer.setSize(600,400)
for(const m of models)m.rig.rotation.set(.5,-.5,0)
renderer.render()
assert.equal(frames.length,4)
for(const pixels of frames)assert(pixels.filter((v,i)=>i%4===3&&v).length>9000)
renderer.render()
assert.equal(frames.length,4)
models[0].rig.rotation.y=.1
renderer.render()
assert.equal(frames.length,5)
assert.notDeepEqual(frames[0],frames[4])
console.log('Hardware rasterization, reuse and rotation passed')
