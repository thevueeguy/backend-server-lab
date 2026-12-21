import {defaults} from './plant.js'
export const groups=['Compute & availability','Data & caching','Event streaming','Security & resilience']
const lesson=(title,part,load,writes,config,faults,story,goal,hint,check,question,answers,correct,why)=>({
 title,part,load,writes,config:{...defaults,...config},faults,story,goal,hint,check,question,answers,correct,why
})
const pool={api:2,lb:1},stream={size:2,kafka:1,worker:1}
export const course=[
 lesson('Inside an EC2 instance','api',1800,10,{},[],
 'A café takes mobile orders. Its single virtual machine is dropping traffic even though the database has room.',
 'Serve 1,800 requests/s on one VM.','Open EC2 and select 2 vCPUs. Each simulated vCPU serves 1,500 requests/s.',c=>c.api===1&&c.size>=2,
 'What did increasing the VM size change?',['Number of machines','Capacity of one machine','Number of SQL shards'],1,'Vertical scaling gives one instance more resources. It still represents one failure point.'),
 lesson('Horizontal scaling','lb',3400,10,{cache:1},[],
 'A publisher needs more read throughput. New APIs remain idle until incoming traffic can reach them.',
 'Use a load balancer and one-vCPU instances. Serve all readers.','Install the balancer and reach three EC2 instances. Redis already protects the primary.',c=>c.lb&&c.api>=3&&c.size===1,
 'Why did adding a second VM alone fail?',['No routing to the second instance','Redis was full','A missing partition'],0,'Without a balancer this lab routes traffic only to the first API.'),
 lesson('Survive an instance loss','lb',1800,20,pool,['down'],
 'One checkout instance goes offline. The balancer still sends some customers to it.',
 'Remove unhealthy targets automatically and leave at least two healthy VMs.','Enable health checks on the balancer and install a third instance.',c=>c.lb&&c.probes&&c.api>=3,
 'What do health checks do here?',['Repair a failed VM','Double CPU capacity','Stop routing to unhealthy targets'],2,'Health checks change routing. Capacity must exist elsewhere for the remaining work.'),
 lesson('Redis and cache-aside','cache',4200,10,{api:3,lb:1},[],
 'Product pages repeatedly read the same catalog. The primary cannot answer every lookup.',
 'Serve all traffic with Redis and one primary, without replicas.','Install Redis. With a warm cache, 85% of reads bypass SQL.',c=>c.cache&&c.shards===1&&!c.replica,
 'Which operation still needs durable storage?',['A cache hit','An order write'],1,'A cache reduces repeated reads. The durable source of truth still receives writes.'),
 lesson('Prevent a cache stampede','cache',4000,10,{api:3,lb:1,cache:1},['cold'],
 'A product drop synchronizes cache expiry. Many popular keys go cold at once.',
 'Keep Redis warm during the incident without adding SQL capacity.','Turn on staggered key expiry in Redis.',c=>c.cache&&c.jitter&&c.shards===1&&!c.replica,
 'Why stagger expiry times?',['Spread refresh work over time','Remove all writes','Increase RAM'],0,'Staggering expiry reduces synchronized misses. The lab approximates this by preserving the warm hit rate.'),
 lesson('Read replicas','replica',3000,15,pool,[],
 'A reporting dashboard competes with order writes. The reports tolerate slightly stale reads.',
 'Offload reads to a replica. Keep one shard and no cache.','Install a read replica to move up to 1,800 reads/s off the primary.',c=>c.replica&&!c.cache&&c.shards===1,
 'Where should a user read an order immediately after creating it?',['Any asynchronous replica','The primary'],1,'A replica can lag. The primary provides a safer read-after-write path.'),
 lesson('Shard a write-heavy service','db',3000,90,{...pool,kafka:1,worker:3},[],
 'A telemetry service writes nearly every request. Replicas cannot absorb the write volume.',
 'Split the primary into at least two data shards.','Select PostgreSQL and change Data shards to 2.',c=>c.shards>=2,
 'What makes a useful shard key?',['Every write targets one shard','It is always the current date','It distributes work evenly'],2,'A balanced key avoids concentrating writes on one overloaded shard.'),
 lesson('Publish orders to Kafka','kafka',1800,80,{size:2},[],
 'Packing orders synchronously limits checkout to 1,200 writes/s. Move fulfillment off the request path.',
 'Install Kafka and a consumer. Drain every queued order.','Add Kafka and at least one consumer. A second worker may drain an existing backlog faster.',c=>c.kafka&&c.worker,
 'What does accepting a queued order guarantee here?',['It entered the queue','It was delivered'],0,'The consumer still needs to complete the work. Track lag alongside throughput.'),
 lesson('Consumer groups and partitions','kafka',3000,80,{...stream,shards:2,worker:3,partitions:1},[],
 'Three consumers are available, but only one is working. Inspect the topic before buying more compute.',
 'Use the three existing consumers and clear the backlog.','Increase the topic to three partitions. Each partition has only one owner in a consumer group.',c=>c.kafka&&c.partitions>=3&&c.worker===3,
 'How many consumers can read one partition concurrently in this group?',['Three','One','As many as needed'],1,'One partition has one active owner per group. Extra consumers wait for assignments.'),
 lesson('Find a stuck queue','worker',1800,70,stream,['batch'],
 'A deployment changes the records processed per poll. The API looks healthy, but shipping falls behind.',
 'Restore a single consumer’s throughput and drain the queue.','Inspect Consumers after the rollout. Raise the batch to 100. At 15 polls/s that gives 1,500 jobs/s.',c=>c.kafka&&c.worker===1&&c.batch===100,
 'When will a backlog shrink?',['When processing equals arrivals','When the API acknowledges jobs','When processing exceeds arrivals'],2,'A steady rate equal to arrivals preserves existing lag. Large batches can also increase processing time.'),
 lesson('Hot keys and partition skew','kafka',3000,80,{...stream,shards:2,worker:3},['skew'],
 'A marketplace routes most events to a single partition. The other workers have spare capacity.',
 'Change the event key distribution while preserving three partitions.','Enable Distribute event keys on Kafka. Watch partition zero drain.',c=>c.kafka&&c.balanced&&c.partitions===3,
 'What must you consider before changing event keys?',['Ordering requirements','The browser theme'],0,'Kafka preserves order inside each partition. Keep related events together when ordering matters.'),
 lesson('Absorb a DDoS surge','edge',1200,15,{},['flood'],
 'Unwanted traffic crowds legitimate customers out of an online store. Protect the upstream boundary.',
 'Filter the surge and keep customer requests flowing.','Install Edge protection and turn on upstream DDoS filtering.',c=>c.edge&&c.shield,
 'Why place mitigation upstream?',['To increase database storage','To absorb volume before it reaches the app'],1,'The lab models ideal filtering. Real services need measured limits, monitoring and false-positive checks.'),
 lesson('Protect the data boundary','api',1200,20,{edge:1},['injection'],
 'Monitoring detects suspicious inputs. The application also needs safe database access even when an edge rule misses a request.',
 'Combine WAF screening and parameterized SQL.','Enable WAF input screening at the edge and Parameterized SQL on EC2.',c=>c.edge&&c.waf&&c.binding,
 'Which control keeps values separate from SQL instructions?',['More replicas','A larger cache','Parameterized queries'],2,'Bound parameters separate data from query structure. Edge rules provide an additional layer.'),
 lesson('Defend sign-in','edge',1000,15,{edge:1},['login'],
 'A wave of automated sign-ins puts accounts at risk. Protect both request capacity and identity.',
 'Enable login rate limits and require multi-factor authentication.','Use the edge for rate limits and EC2 for MFA.',c=>c.edge&&c.limit&&c.mfa,
 'What does MFA add beyond a traffic limit?',['Another proof of identity','More network bandwidth'],0,'Rate limits control volume. MFA reduces dependence on a password alone.'),
 lesson('Launch day · final exam','lb',1500,20,{api:2,lb:1,cache:1},['surge','down','flood','cold'],
 'A ticket sale triples traffic. A VM fails, popular keys expire and a traffic flood begins. You have 22 credits/hour.',
 'Pass the incident with health checks and filtering, zero loss and no more than 22 credits/h.','Try four small instances, health checks, staggered expiry and upstream filtering. Keep one primary.',(c,m,bill)=>c.lb&&c.probes&&c.edge&&c.shield&&bill<=22,
 'What proves the system met the brief?',['A green API alone','Customer success, drained work, defenses and budget together'],1,'A resilient architecture balances availability, completion, protection and cost under the same workload.')
]
export const groupOf=i=>i<3?0:i<7?1:i<11?2:3
export function progress(){
 try{
  const raw=JSON.parse(localStorage.getItem('architect-academy-v1'))
  if(Array.isArray(raw))return new Set(raw.filter(i=>Number.isInteger(i)&&course[i]))
 }catch{}
 return new Set()
}
export function complete(i){
 const done=progress();done.add(i)
 try{localStorage.setItem('architect-academy-v1',JSON.stringify([...done]));return true}catch{return false}
}

// Read before testing, then use the component inspector for controls.
export const primers=[
 'A virtual machine runs an operating system and an application. In this lab one virtual CPU can process 1,500 requests each second. Watch API demand versus capacity as you change the VM size.',
 'Horizontal scaling adds machines. A load balancer routes requests to them. Compare the number installed with the capacity actually available to clients.',
 'A health probe tests whether a target can serve traffic. Removing a failed machine from rotation also reduces total capacity. Leave enough headroom for one failure.',
 'With cache-aside, the app checks Redis first. On a miss it reads SQL and caches the result. Here 85% of warm reads hit Redis. Writes still go to SQL.',
 'TTL means time to live. When many cached values expire together, all their readers ask the database for fresh data. Watch the SQL load as the hit rate changes.',
 'Read replicas copy the primary and answer read queries. Each handles 1,800 reads/s here. A write must still reach the primary and a fresh write may not appear immediately on a replica.',
 'Sharding assigns different records to different databases. Each extra shard adds 2,000 operations/s in this model. Real applications must choose a shard key and handle cross-shard queries.',
 'Kafka stores events in a topic. A producer publishes an event and a downstream consumer processes it later. Here 80% of 1,800 requests create jobs. Compare that with the synchronous limit of 1,200.',
 'A Kafka topic is divided into ordered partitions. This lab uses one consumer group. A partition has one active owner, while one consumer can own several partitions.',
 'Lag is the distance between produced and processed events. Throughput here equals records per batch times 15 polls/s per consumer. Check this setting after the rollout, then watch how quickly lag changes.',
 'The event key decides which partition receives a record. One popular key can overload a single worker. Inspect each partition separately before changing worker count.',
 'Network floods can exhaust capacity before the application can respond. Upstream protection absorbs excess traffic earlier. Compare filtered traffic with remaining threats.',
 'A web application firewall screens incoming requests. Bound parameters keep data separate from SQL instructions inside the application. The lab checks both layers independently of customer throughput.',
 'Rate limits reduce repeated attempts. Multi-factor authentication requires additional proof of identity. The security indicator tracks whether both protections are configured.',
 'Size for peak customer volume after a failure. Keep writes durable and check that defensive controls, latency-sensitive dependencies and operating cost all fit the brief.'
]
