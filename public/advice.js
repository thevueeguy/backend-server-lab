import {actions,choices,run} from './sim.js'
import {examples} from './examples.js'
// Use only counters measured at the cursor. No scenario IDs or future events.
export function features(f){
 const share=n=>n/f.incoming
 return [share(f.reject),share(f.timeouts),share(f.retries),share(f.miss),
  f.ttl.filter(x=>!x).length/24,f.lag/20000,share(f.full),Math.min(2,f.sql/Math.max(1,f.db)),
  Math.min(2,(f.incoming+f.bots)/Math.max(1,f.api)),f.workers/3,Number(f.queue),share(f.bots)]
}
export const loss=r=>r.lost+r.lag+.2*r.peak+3*r.p99+200*r.price
export function rank(c,events,f){
 const x=features(f),votes={}
 const near=examples.map(([v,id])=>[v.reduce((s,n,i)=>s+(n-x[i])**2,0),id]).sort((a,b)=>a[0]-b[0])
 for(const [d,id] of near.slice(0,7))votes[id]=(votes[id]||0)+1/(.01+d)
 return choices(c,events).sort((a,b)=>(votes[b]||0)-(votes[a]||0))
}
export function advise(c,events,current,t){
 const ids=rank(c,events,current.frames[t])
 let best=null
 for(const id of ids.slice(0,3)){
  const r=run(c,[...events,{id,t}],false)
  if(loss(r)<loss(best?.r||current))best={id,r}
 }
 return best
}
