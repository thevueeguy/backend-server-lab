// All values are synthetic teaching parameters. No requests leave the browser.
export const catalog={
 edge:['Edge protection','gateway','The first checkpoint for incoming traffic. Upstream filtering absorbs volume, application rules screen suspicious requests, and identity checks protect logins. Each control has a different job.'],
 lb:['Load balancer','gateway','Routes requests across instances. Health probes remove failed targets. Keep spare capacity because the remaining instances must absorb the failed one’s traffic.'],
 api:['EC2 instances','tower','An EC2 instance is a virtual machine. An image supplies the OS and software. The instance type sets CPU and memory, EBS provides block storage, and security groups filter network traffic. This lab runs your API on each VM.'],
 cache:['Redis','cache','An in-memory key-value store. Cache-aside checks Redis first and fills missing keys from SQL. TTL limits how long a value survives. Stagger expiry to avoid simultaneous misses.'],
 db:['PostgreSQL','db','Durable relational storage. Every write and uncached read needs capacity. Shards split data by key. The model assumes an even split, which costs coordination across shards.'],
 replica:['Read replicas','db','A replica copies the primary and can answer reads. Asynchronous replication means a new write may take time to appear. Route consistency-sensitive reads to the primary.'],
 kafka:['Apache Kafka','db','Brokers store events in topics split into ordered partitions. Producers append events. Consumers track offsets in a group. Here, each accepted write publishes one job. A backlog means acceptance and completion have diverged.'],
 worker:['Consumers','tower','Workers pull events from Kafka. Within one consumer group, one worker owns each partition at a time. More workers help only if there are enough partitions and keys are distributed.']
}
export const incidents={
 surge:['Flash sale','A promotion triples customer traffic.'],
 down:['Instance loss','One instance becomes unhealthy.'],
 cold:['Cache stampede','Popular keys expire together.'],
 slow:['Slow primary','SQL throughput falls to 700 operations/s per shard.'],
 skew:['Hot partition','Most events land on the same partition.'],
 batch:['Batch regression','A rollout resets the consumer batch to 10 records.'],
 flood:['DDoS surge','12,000 unwanted requests/s compete for capacity.'],
 injection:['Suspicious inputs','Untrusted inputs reach the application boundary.'],
 login:['Login abuse','Automated login attempts threaten customer accounts.']
}
export const defaults={api:1,size:1,lb:0,probes:0,cache:0,jitter:0,db:1,shards:1,replica:0,kafka:0,partitions:3,worker:0,batch:100,balanced:0,edge:0,shield:0,waf:0,binding:0,limit:0,mfa:0}
export const settings={
 edge:[['shield','Upstream DDoS filtering'],['waf','WAF input screening'],['limit','Login rate limits']],
 lb:[['probes','Health checks']],
 api:[['size','VM size',[[1,'1 vCPU · 2 GiB'],[2,'2 vCPU · 4 GiB'],[4,'4 vCPU · 8 GiB']]],['binding','Parameterized SQL'],['mfa','Require MFA']],
 cache:[['jitter','Stagger key expiry']],
 db:[['shards','Data shards',[1,2,3,4]]],
 kafka:[['partitions','Topic partitions',[1,2,3,4,6]],['balanced','Distribute event keys']],
 worker:[['batch','Records per batch',[10,25,50,100]]]
}
export const limits={api:6,replica:3,worker:6}
export const blank=()=>({offsets:Array(6).fill(0),commits:Array(6).fill(0)})
export const cost=c=>c.api*c.size*2+c.lb*2+c.cache*2+c.db*c.shards*4+c.replica*3+c.kafka*(2+c.partitions)+c.worker*2+c.edge*2
export function tick(c,load,writes,faults=[],prev=blank()){
 const has=id=>faults.includes(id), demand=has('surge')?load*3:load
 const flood=has('flood')?12000:0, suspicious=has('injection')?600:0, logins=has('login')?2200:0
 const residual=(c.edge&&c.shield?0:flood)+(c.edge&&c.waf?0:suspicious)+(c.edge&&c.limit?0:logins)
 const exposed=Boolean((suspicious&&!(c.edge&&c.waf&&c.binding))||(logins&&!(c.edge&&c.limit&&c.mfa))||(flood&&!(c.edge&&c.shield)))
 const active=c.lb?Math.max(0,c.api-Number(has('down'))):Number(c.api>0&&!has('down'))
 const capacity=1500*c.size*active
 const routed=has('down')&&c.lb&&c.api&&!c.probes?Math.floor(demand*active/c.api):demand
 const admitted=Math.min(routed,Math.max(0,capacity-residual))
 const hit=c.cache&&c.db?(has('cold')&&!c.jitter?0:.85):0
 const sql=c.db*c.shards*(has('slow')?700:2000),read=c.db*c.replica*1800
 const w=writes/100,work=w+(1-w)*(1-hit)
 const storage=sql?Math.floor(Math.min(w?sql/w:Infinity,(sql+read)/work)+1e-7):0
 const synced=!c.kafka&&w?Math.floor(1200/w+1e-7):Infinity
 const pending=prev.offsets.reduce((v,x,i)=>v+x-prev.commits[i],0)
 const room=c.kafka&&w?Math.floor((20000-pending)/w+1e-7):Infinity
 const served=Math.min(admitted,storage,synced,room)
 const incoming=c.kafka?Math.round(served*w):0
 const offsets=[...prev.offsets],commits=[...prev.commits]
 const partitions=c.kafka?c.partitions:0
 const consumers=Math.min(partitions,c.worker)
 const hot=has('skew')&&!c.balanced?Math.floor(incoming*.85):0
 const budget=Array(consumers).fill(c.batch*15)
 for(let p=0;p<partitions;p++){
  offsets[p]+=Math.floor((incoming-hot)/partitions)+Number(p<(incoming-hot)%partitions)+(p?0:hot)
  if(!consumers)continue
  const owner=p%consumers,done=Math.min(offsets[p]-commits[p],budget[owner])
  budget[owner]-=done;commits[p]+=done
 }
 const lag=offsets.reduce((v,x,i)=>v+x-commits[i],0),lost=demand-served
 const reason=!c.api?'Install an EC2 instance to run the API.':!c.db?'Install PostgreSQL for durable storage.':
 exposed?'Security controls are incomplete. Inspect the edge and application.':
 routed<demand?'Requests still reach an unhealthy target.':
 admitted<demand?'Compute saturated. Check routing and available vCPUs.':
 storage<admitted?'SQL is saturated by writes and cache misses.':
 served<admitted&&!c.kafka?'Synchronous fulfillment is capped at 1,200 writes/s.':
 lag>pending?'Events arrive faster than consumers drain them.':
 lag===pending&&lag?'The backlog is stuck. Consumption must exceed arrivals.':
 lag?'Workers are draining the backlog.':lost?'The queue hit its admission limit.':'All requests served. No outstanding jobs.'
 return {demand,served,lost,lag,offsets,commits,incoming,done:pending+incoming-lag,capacity,admitted,active,hit,sql,
 sqlLoad:Math.round(admitted*w+Math.max(0,admitted*(1-w)*(1-hit)-read)),consumers,exposed,filtered:flood+suspicious+logins-residual,residual,
 health:exposed?'Exposed':lost?'Failing':lag?lag<pending?'Draining':'Degraded':'Healthy',ok:!lost&&!lag&&!exposed,reason}
}
