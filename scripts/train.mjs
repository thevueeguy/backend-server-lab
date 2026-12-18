import {writeFileSync} from 'node:fs'
import {cases,run,choices} from '../public/sim.js'
import {features,loss} from '../public/advice.js'
const rows=[]
for(const base of [...cases,...['bots','down','none'].map(fault=>({...cases[0],fault})),{...cases[1],slots:['api','db','queue']}])
for(const scale of [.62,.91,1.08,1.32])for(const t of [13,15,17,24,39,47]){
 const c={...base,load:Math.round(scale*base.load)},ref=run(c)
 const options=choices(c,[]).map(id=>[id,loss(run(c,[{id,t}],false))]).sort((a,b)=>a[1]-b[1])
 if(options[0][1]<loss(ref))rows.push([features(ref.frames[t]).map(x=>+x.toFixed(4)),options[0][0]])
}
writeFileSync(new URL('../public/examples.js',import.meta.url),'export const examples='+JSON.stringify(rows)+'\n')
console.log(rows.length,'training examples')
