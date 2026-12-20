import {parts,max,capacity} from './engine.js'
const preset=(name,load,writes,extra='',fault='none')=>({name,load,writes,fault,slots:('lb api api cache db queue worker worker '+extra).trim().split(' ')})
export const cases=[
 preset('Cache stampede',5200,15,'','cold'),
 preset('Hot partition',5200,67,'shard worker','skew'),
 preset('Flash sale',2800,12,'','flash'),
 preset('Slow primary',4700,29,'','primarySlow')
]
export const actions={
 warm:['Stagger Redis refresh',1,'Refresh four key groups ahead of expiry. Adds background reads.'],
 read:['Add a read replica',3,'Offload up to 1,800 reads/s. Replicas can serve stale data.'],
 cap:['Limit retries',0,'Shed 95% of background retries. This model counts the original timeout as lost.'],
 shard:['Split the database',5,'Add 2,000 SQL operations/s assuming balanced routing.'],
 scale:['Scale API pool',6,'Add two API servers behind a load balancer.'],
 balance:['Rebalance new events',1,'Spread future jobs across partitions. Requires independent event keys.'],
 worker:['Add a consumer',2,'Run one more worker, up to three active partitions.'],
 cache:['Install Redis',2,'Start with a cold cache. Successful fills warm the key set.'],
 db:['Add primary',4,'Provide durable storage for reads and writes.'],
 queue:['Buffer writes',5,'Add Kafka and a worker. Acceptance now precedes fulfillment.'],
 guard:['Filter bot traffic',2,'Reject the modeled bot wave at the edge.']
}
export function counts(c){
 return Object.fromEntries(Object.keys(parts).map(k=>[k,c.slots.filter(x=>x===k).length]))
}
export function choices(c,events){
 const n=counts(c),has=id=>events.some(e=>e.id===id)
 return Object.keys(actions).filter(id=>!has(id)&&({
 warm:n.cache||has('cache'),read:n.replica<max.replica,cap:true,shard:n.shard<max.shard,
 scale:n.api+2<=max.api,balance:c.fault==='skew'&&(n.queue||has('queue')),worker:(n.queue||has('queue'))&&n.worker+Number(has('queue'))<3,
 cache:!n.cache,db:!n.db,queue:!n.queue,guard:c.fault==='bots'&&!n.guard
 })[id])
}
export const cost=c=>Object.entries(counts(c)).reduce((a,[k,n])=>a+n*parts[k][2],0)
export function percentile(hist){
 let remaining=Math.ceil(hist.reduce((a,b)=>a+b,0)*.99)
 return hist.findIndex(x=>(remaining-=x)<=0)
}
// One-second service budgets. Request order, keys and arrival counts do not depend on decisions.
export function run(c,events=[],detail=true){
 const n=counts(c),active=new Set(),frames=[],hist=new Uint32Array(1001)
 let retries=0,lost=0,total=0,price=cost(c),peak=0
 const expiry=Array(24).fill(c.fault==='cold'?15:80),published=[0,0,0],acked=[0,0,0]
 for(let t=0;t<60;t++){
  for(const e of events)if(e.t===t){
   active.add(e.id);price+=actions[e.id][1]
   if(e.id==='cache')expiry.fill(t)
  }
  const on=k=>active.has(k),wave=t>=15&&t<43
  const incoming=c.custom?c.load:Math.round(c.load*(1+.035*Math.sin(t*2.7))*(wave&&c.fault==='flash'?3:1))
  const equipment={...n,api:n.api+2*on('scale'),lb:n.lb||on('scale'),db:n.db||on('db'),
   shard:n.shard+on('shard'),replica:n.replica+on('read'),guard:n.guard||on('guard'),
   queue:!!(n.queue||on('queue')),worker:n.worker+on('worker')+on('queue')}
  const {bots,active:online,storage:db,rep:copies,workers,perWorker}=capacity(equipment,wave?c.fault:'none')
  const api=online*3000,cached=n.cache||on('cache'),queue=equipment.queue
  if(!db)expiry.fill(t)
  let spare=copies,sql=retries,hit=0,miss=0,fail=0,timeouts=0,reject=0,full=0,sync=0
  const times=new Uint32Array(1001),samples=[],fills=new Set()
  if(cached&&on('warm'))for(let k=0;k<24;k++){
   if(k%4===t%4&&expiry[k]<=t+4&&++sql<=db)expiry[k]=t+24
  }
  const ttl=cached?expiry.map(x=>Math.max(0,x-t)):[]
  let lag=published.reduce((s,x,i)=>s+x-acked[i],0)
  for(let i=0;i<incoming;i++){
   const hash=Math.imul(i+1+t*30001,2654435761)>>>0
   const write=hash%100<c.writes,key=(hash>>>9)%24
   const spans=detail&&i%Math.max(1,Math.floor(incoming/18))===0?[]:null
   let ms=3,status=200,partition=-1
   spans?.push(['Edge',3])
   if(i+bots>=api){status=503;reject++}
   else{
    ms+=9;spans?.push(['API',9])
    let found=false
    if(!write&&cached){
     found=hash%1000<850&&ttl[key]>0
     if(found)hit++;else miss++
     ms+=2;spans?.push([found?'Redis hit':'Redis miss',2])
    }
    if(!found){
     if(!write&&spare>0){spare--;ms+=19;spans?.push(['Replica',19])}
     else if(++sql>db){timeouts++;status=504;spans?.push(['SQL timeout',1000-ms]);ms=1000}
     else{
      const wait=20+Math.round(220*(sql/db)**5)
      ms+=wait;spans?.push(['Postgres',wait])
     }
     if(status===200&&cached&&!write)fills.add(key)
    }
    if(write&&status===200){
     if(queue){
      partition=wave&&c.fault==='skew'&&!on('balance')&&hash%10<9?0:(hash>>>10)%3
      if(lag>=20000){status=429;full++}else{published[partition]++;lag++}
      ms+=6;spans?.push([status===429?'Queue full':'Kafka P'+partition,6])
     }else{
      if(++sync>1200){status=429;full++}
      ms+=50;spans?.push(['Fulfillment',50])
     }
    }
   }
   if(status!==200)fail++
   times[ms]++;hist[ms]++
   if(spans)samples.push({id:t+'-'+i,write,key,ms,status,spans})
  }
  // Bounded cache-fill throughput. A miss can only populate a key after SQL succeeds.
  for(const k of [...fills].filter(k=>!ttl[k]).slice(0,3))expiry[k]=t+25

  if(queue&&workers)for(let w=0;w<workers;w++){
   let budget=perWorker
   for(let j=0;j<3;j++){
    const p=(t+j)%3
    if(p%workers!==w)continue
    const done=Math.min(budget,published[p]-acked[p])
    acked[p]+=done;budget-=done;lag-=done
   }
  }
  const lagChange=lag-(frames.at(-1)?.lag||0)
  const state=fail?'Failing':lagChange>0?'Degraded':lag?(lagChange<0?'Draining':'Stalled'):'Healthy'
  peak=Math.max(peak,lag);lost+=fail;total+=incoming
  if(detail)frames.push({t,state,lagChange,incoming,api,db,sql,retries,bots,hit,miss,ttl,lag,queue,workers,perWorker,
    published:[...published],acked:[...acked],samples,p99:percentile(times),fail,timeouts,reject,full,price})
  retries=Math.min(6000,Math.floor(timeouts*(on('cap')?.05:.65)))
 }
 return {frames,lost,total,availability:100*(1-lost/total),peak,price,p99:percentile(hist),lag:published.reduce((s,x,i)=>s+x-acked[i],0)}
}
