// Deterministic, one-second fluid model. Capacities are illustrative.
export const nodes={
 edge:['Edge gateway','Admits customer requests and filters unwanted traffic before it consumes API capacity.'],
 api:['Checkout API','Each replica handles 4,000 attempts per second. Retries and unwanted traffic compete for those slots.'],
 cache:['Redis','A cache hit skips the catalog read. Every accepted checkout still needs a small write.'],
 sql:['PostgreSQL','Each miss costs one read unit. Each purchase costs 0.2 write units. More API replicas cannot remove this work.'],
 pay:['Payments','A slow provider ties up checkout slots. A second processor can absorb volume at a premium.'],
 kafka:['Kafka','One event per accepted checkout. The durable outbox holds unpublished events. When full, checkout slows down.'],
 worker:['Fulfillment','Workers process Kafka events. Each worker handles 4,000 events/s and only one worker can own each partition at a time.']
}
export const faults={
 flood:['edge','Bot flood','Unwanted requests compete with shoppers for shared throughput.','shield'],
 invalid:['cache','Cache penetration','Repeated requests for missing catalog items bypass the positive cache. PostgreSQL spends its read budget searching for absent rows.','negative'],
 burst:['api','Flash crowd','Genuine demand doubles. Blocking bots cannot recover legitimate capacity.','scale'],
 zone:['api','Zone outage','One replica disappears, cutting available API capacity.','zone'],
 expiry:['cache','Cache stampede','Many keys expire together. Repeated catalog reads saturate PostgreSQL.','warm'],
 hot:['cache','Hot key','One shard takes nearly all reads. A local copy reduces pressure on that shard.','local'],
 plan:['sql','Query regression','A new scan consumes far more work for every catalog miss.','index'],
 pool:['sql','Connection leak','The application leaves sessions checked out, shrinking the usable pool.','pool'],
 retry:['pay','Retry storm','Slow payment calls trigger repeated attempts, using API slots and provider capacity.','backup'],
 broker:['kafka','Broker outage','A failed broker restricts publishing. Events accumulate in the outbox before checkout starts shedding load.','replica'],
 skew:['kafka','Partition skew','A dominant routing key leaves only one useful partition. Extra consumers sit idle.','balance'],
 poison:['worker','Poison record','A malformed event blocks one consumer. Quarantine it for investigation and replay.','dlq'],
 slow:['worker','Slow consumers','Processing time doubles. Incoming events outrun the consumer group.','workers']
}
export const actions={
 shield:['edge','Filter bot traffic',3,'Remove 98% of synthetic traffic at the edge.'],
 limit:['edge','Strict rate limit',1,'Block synthetic traffic but cap customers at 5,500/s.'],
 scale:['api','Add two replicas',4,'Raise API capacity by 8,000 attempts/s.'],
 zone:['api','Fail over zone',2,'Recover a failed replica in another zone.'],
 backoff:['api','Bound retries',1,'Stop duplicate attempts. Provider capacity may still be insufficient.'],
 negative:['cache','Cache missing items',2,'Keep short-lived negative results. Newly created products may briefly appear unavailable.'],
 warm:['cache','Prewarm keys',2,'Refresh expired entries and stagger future expirations.'],
 local:['cache','Cache hot keys locally',2,'Serve popular reads in process. Copies may be briefly stale.'],
 index:['sql','Restore query plan',2,'Roll back the scan and restore indexed lookups.'],
 pool:['sql','Recycle pool',2,'Reclaim leaked connections.'],
 read:['sql','Add read capacity',5,'Add 5,000 work units/s when connections are available.'],
 backup:['pay','Route to backup',4,'Switch processors and stop the retry loop.'],
 replica:['kafka','Promote broker',3,'Restore publishing throughput from a healthy replica.'],
 balance:['kafka','Rekey stream',3,'Spread hot traffic over four partitions. Per-customer ordering needs review.'],
 split:['kafka','Add partitions',2,'Raise partition count from three to six. A single hot key stays on one partition.'],
 workers:['worker','Double workers',2,'Run four consumers. Useful concurrency is bounded by partitions.'],
 dlq:['worker','Quarantine record',2,'Move the bad event to a dead-letter queue for later replay.'],
 tune:['worker','Batch writes',3,'Raise worker throughput by 75% at the expense of per-event wait time.']
}
export const drills=[
 ...Object.entries(faults).map(([key,[node,title]])=>[title,[key],nodes[node][0]]),
 ['Midnight launch',['burst','expiry'],'Capacity + cache'],
 ['Silent backlog',['broker','slow'],'Streaming + workers'],
 ['Bad deploy',['plan','retry','zone'],'Database + payments + API'],
 ['Black Friday',['burst','flood','skew'],'Edge + capacity + streaming']
]
export const allowance=ids=>6+4*(ids.length-1)+(ids.includes('burst')?2:0)
export function simulate(ids,fixes=[],prev={},base=6000){
 const f=k=>ids.includes(k),a=k=>fixes.includes(k)
 const demand=base*(f('burst')?2:1)
 const bots=f('flood')?18000:0
 const noise=a('limit')?0:a('shield')?bots*.02:bots
 const offered=a('limit')?Math.min(5500,demand):demand
 const edge=Math.floor(offered*Math.min(1,16000/(offered+noise)))
 const apiN=2+2*Number(a('scale'))-Number(f('zone')&&!a('zone'))
 const badPay=f('retry')&&!a('backup')
 const attempts=badPay&&!a('backoff')?2:1
 const apiLoad=(edge*attempts+noise*Math.min(1,16000/(offered+noise)))
 const api=Math.floor(edge*Math.min(1,4000*apiN/apiLoad))
 const cold=f('expiry')&&!a('warm'),hot=f('hot')&&!a('local')
 const invalid=f('invalid')&&!a('negative')
 const hit=cold?10:invalid?16:hot?28:96
 const scan=f('plan')&&!a('index'),leak=f('pool')&&!a('pool')
 const work=20+(100-hit)*(scan?16:1)
 const units=leak?700:3000+5000*Number(a('read'))
 const sql=Math.min(api,Math.floor(units*100/work))
 const pay=Math.min(sql,badPay?Math.floor(3600/attempts):20000)
 const pub=f('broker')&&!a('replica')?2000:18000
 const skew=f('skew')&&!a('balance')
 const parts=skew?1:a('split')?6:a('balance')&&f('skew')?4:3
 const live=Math.max(0,Math.min(parts,a('workers')?4:2)-Number(f('poison')&&!a('dlq')))
 const speed=live*(f('slow')?2000:4000)*(a('tune')?1.75:1)
 const waiting=prev.out||0,queued=prev.lag||0
 const served=Math.min(pay,24000-waiting+pub)
 const published=Math.min(pub,served+waiting)
 const done=Math.min(speed,published+queued)
 const out=waiting+served-published,lag=queued+published-done
 const loss=demand-served,backlog=lag+out
 const rates={edge:[demand,edge],api:[edge,api],cache:[api,api],sql:[api,sql],pay:[sql,pay],kafka:[served,published],worker:[published,done]}
 const status={edge:edge<demand,api:api<edge,cache:cold||hot||invalid,sql:sql<api,pay:pay<sql,kafka:out>0||skew,worker:lag>0}
 const issue=Object.keys(status).find(k=>status[k])||''
 const metrics={
 edge:[bots+' bot req/s',noise+' admitted',edge+' customers/s'],
 api:[apiN+' replicas',Math.round(apiLoad)+' attempts/s',attempts+'× attempts'],
 cache:[hit+'% hits',Math.round(api*(100-hit)/100)+' misses/s',cold?'Keys expired':invalid?'Missing item lookups':hot?'Shard overloaded':'Keys warm'],
 sql:[Math.ceil(api*work/100)+' units/s needed',units+' units/s available',leak?'Pool exhausted':scan?'Sequential scan':'Indexed lookup'],
 pay:[badPay?'Timeouts':'Provider ready',pay+' approved/s',badPay?'3,600 attempts/s':'20,000 attempts/s'],
 kafka:[out+' in outbox',pub+' publish cap/s',parts+' useful partitions'],
 worker:[lag+' pending',live+' active consumers',speed+' events/s capacity']
 }
 const cost=fixes.reduce((n,k)=>n+actions[k][2],0)
 return {demand,served,loss,done,lag,out,backlog,status,issue,rates,metrics,cost,ok:!loss&&!backlog,hit,apiN}
}
