// One-second capacity model for the room editor. Counts are illustrative.
export const parts={
 api:['API server','tower',3,'Runs the application. Start here with one database. Each online API can handle 3,000 requests/s.','Add a load balancer before scaling out. Keep session state outside individual servers.'],
 db:['PostgreSQL','db',4,'Stores data durably. A single primary can handle 2,000 uncached reads and writes per second combined.','A second data partition needs a sharding strategy. Read replicas cannot replace the primary in this model.'],
 lb:['Load balancer','gateway',2,'Distributes work across healthy APIs. Without it, only the first API receives traffic.','Failover needs spare capacity. The balancer itself is a dependency.'],
 cache:['Redis cache','cache',2,'Use cache-aside for repeated reads. Here 85% of reads hit Redis. Only misses and writes reach SQL.','Stale entries need invalidation. Cold caches can overload the database.'],
 replica:['Read replica','db',3,'Moves up to 1,800 reads/s off the primary. Writes still go to the primary.','Asynchronous replication can return stale results. Use the primary for read-after-write consistency.'],
 shard:['Data shard','db',5,'Partitions data to add 2,000 database operations/s. Use for sustained write pressure.','The model assumes balanced keys. Hot partitions and cross-shard queries complicate scaling.'],
 queue:['Kafka','db',3,'Buffers one fulfillment job per accepted write. Synchronous fulfillment handles 1,200 jobs/s. Kafka gives you 20,000 waiting slots.','Queued is not fulfilled. Add workers to drain the queue. A full queue applies backpressure.'],
 worker:['Worker','tower',2,'Consumes up to 1,500 jobs/s. Kafka allows three workers in parallel here, one per partition.','Extra workers cannot help past the partition limit. Retries need idempotent handlers.'],
 guard:['Rate limiter','gateway',2,'Filters synthetic abusive traffic before it reaches the API. Use during a bot flood.','Real policies can reject legitimate bursts. Monitor false positives and choose fair limits.']
}
export const max={api:5,db:1,lb:1,cache:1,replica:3,shard:3,queue:1,worker:4,guard:1}
export const blueprints=[
 ['Starter API','api db',1500,20,'none'],
 ['Read-heavy store','lb api api cache db',5500,10,'none'],
 ['Event pipeline','lb api api db shard queue worker worker',3600,75,'none'],
 ['Blank room','',1500,20,'none']
]
export const lessons=[
 ['Horizontal scaling','api db',5000,10,'none','Add a load balancer and another API. Then reduce the database load.','A balancer unlocks parallel compute. The next constraint is storage.',m=>m.n.lb&&m.n.api>1],
 ['Cache-aside','api db',2900,10,'none','Serve repeat reads from Redis without adding SQL capacity.','On a miss the application reads SQL and fills Redis. Writes must invalidate stale entries.',m=>m.n.cache&&!m.n.replica&&!m.n.shard],
 ['Read replicas','api db',2800,15,'cold','Move reads off the primary while the cache is cold.','A replica isolates read pressure. Replication delay can make freshly written data temporarily invisible.',m=>m.n.replica&&!m.n.shard],
 ['Sharding','lb api api db queue worker worker worker',3900,92,'none','Spread a write-heavy workload across database partitions.','Choose a key that distributes writes. Replicas and caches alone do not spread writes.',m=>m.n.shard],
 ['Producer & consumer','api db shard',2800,85,'none','Move slow fulfillment off the request path. Buffer writes and add consumers until lag clears.','A queue absorbs bursts. To drain accumulated lag, workers must process faster than new jobs arrive.',m=>m.n.queue&&m.n.worker>=2],
 ['Health checks','api api db',1800,20,'down','API 1 is offline. Route around it without removing it.','A load balancer sends requests to healthy instances. In production, configure probes and timeouts.',m=>m.n.lb&&m.n.api>=2],
 ['Rate limiting','api db',1800,20,'bots','Keep shoppers online during an unwanted traffic surge. Limit traffic at the edge.','Filter before expensive computation. A strict policy can also penalize real users.',m=>m.n.guard],
 ['Backpressure','lb api api db shard queue worker',4000,95,'slow','Slow workers are filling Kafka. Recover enough capacity to drain the queue.','Three partitions limit concurrency. Faster consumers or a different partition strategy are required beyond that limit.',m=>m.n.worker>=3]
]
export function evaluate(room,lag=0){
 const {slots,load,writes,fault}=room
 const n=Object.fromEntries(Object.keys(parts).map(k=>[k,slots.filter(v=>v===k).length]))
 const online=Math.max(0,n.api-(fault==='down'?1:0))
 const active=n.lb?online:+!!(n.api&&fault!=='down')
 const bots=fault==='bots'&&!n.guard?9000:0
 const hit=n.cache&&fault!=='cold'?.85:0
 const w=writes/100,read=(1-w)*(1-hit),rep=n.replica*1800
 const storage=n.db*(1+n.shard)*2000
 const sqlCap=storage?Math.floor(Math.min(w?storage/w:Infinity,(storage+rep)/(w+read))+1e-7):0
 const compute=Math.max(0,active*3000-bots)
 const drain=n.queue?Math.min(3,n.worker)*(fault==='slow'?1350:1500):0
 const jobs=n.queue?20000-lag+drain:1200
 const cap=w?Math.floor(jobs/w+1e-7):Infinity
 const served=Math.min(load,compute,sqlCap,cap)
 const incoming=n.queue?Math.round(served*w):0
 const done=Math.min(lag+incoming,drain),next=lag+incoming-done
 const sql=Math.round(served*w+Math.max(0,served*read-rep))
 const bill=slots.reduce((t,k)=>t+(parts[k]?.[2]||0),0)
 let cause='Healthy',add='',why='All requests are served. Increase traffic or introduce a failure to test the design.'
 function bottleneck(label,key,detail){cause=label;add=key;why=detail}
 if(!n.api)bottleneck('No application','api','Start with an API server to receive client requests.')
 else if(!n.db)bottleneck('No storage','db','Add a primary database. The API needs a durable place for reads and writes.')
 else if(bots&&served<load)bottleneck('Bot flood','guard','Unwanted traffic consumes API slots. Filter it before it reaches the servers.')
 else if(fault==='down'&&!active)bottleneck('API offline',n.api<2?'api':'lb','The first API has failed. Add redundancy and route requests to healthy instances.')
 else if(served<load&&served===compute)bottleneck('API saturated',n.api>1&&!n.lb?'lb':'api',n.api>1&&!n.lb?'Only API 1 receives requests. Distribute them across the pool.':'Each reachable API supports 3,000 requests/s. Scale out and balance traffic.')
 else if(served<load&&served===sqlCap){
 const key=load*w>storage?'shard':!n.cache&&fault!=='cold'?'cache':n.replica<3?'replica':'shard'
 bottleneck('Database saturated',key,key==='shard'?'The primary needs more capacity. Split data across balanced partitions.':key==='cache'?'Repeat reads are competing with writes. Cache common results.':'Route reads to a secondary database to free the primary for writes.')
 }else if(served<load&&!n.queue)bottleneck('Slow fulfillment','queue','Synchronous fulfillment caps writes at 1,200/s. Queue jobs and add workers.')
 else if(n.queue&&(next>0||served<load)){
 if(next<lag&&served===load)bottleneck('Draining','','Workers are catching up. About '+Math.ceil(lag/(lag-next))+' seconds remain at this rate.')
 else if(n.worker>=3)bottleneck('Partition limit','','Three partitions are busy. Reduce writes or demand. A fourth worker would be idle.')
 else bottleneck('Consumer lag','worker','Jobs are arriving at least as fast as they finish. Add a worker to drain Kafka.')
 }
 return {n,served,loss:load-served,active,compute,storage,sql,hit,drain,incoming,done,next,bill,cause,add,why,ok:served===load&&next===0}
}
