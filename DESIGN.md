# Architect design

**Design question** — If the same customers arrived at the same times, would a different architecture have prevented the incident?

Architect answers that question by replaying a fixed workload with different interventions. The simulator owns the measurements. The UI displays them, and the mentor uses them to evaluate recommendations.

## Runtime architecture

The deployment serves static files. The browser runs the simulation, renders the room, plays audio and stores local progress. A simulated PostgreSQL query or Kafka write never contacts a live service.

~~~mermaid
flowchart TD
  Room["Room editor"] -->|session storage| Config["Replay configuration"]
  Preset["Preset or shared URL"] --> Config
  Config --> A["Original run"]
  Config --> B["Alternate run"]
  Plan["Timed changes"] --> B
  A --> View["Timeline and trace inspector"]
  B --> View
  View -->|selected counters| Rank["ANVIL ranking"]
  Rank --> Verify["Candidate replays"]
  Verify -->|user applies a fix| Plan
~~~

### Why there are separate models

| Surface | Main modules | Abstraction |
| --- | --- | --- |
| Server lab | [model.js](public/model.js), [missions.js](public/missions.js) | Aggregate utilization and capacity for timed scaling decisions |
| Systems lab | [system.js](public/system.js), [lab.js](public/lab.js) | One-second flows through a checkout pipeline with fault injection |
| Backend lab | [engine.js](public/engine.js), [room.js](public/room.js) | Component counts and one-second capacity estimates for immediate design feedback |
| Time machine | [sim.js](public/sim.js), [replay.js](public/replay.js) | Per-request outcomes, queue state and sampled traces across 60 seconds |

Each surface teaches a different question. For example, a server handles 5,000 requests/s in the scaling exercise and an API handles 3,000 requests/s in the room model. Compare alternatives within one lab. Cross-lab throughput comparisons would mix assumptions.

## Editor and replay consistency

The editor and replay use the same capacity function in `engine.js`. An API needs primary storage even for reads in this model. A room replay holds external demand at the selected rate. The editor previews a fault immediately. Replay injects it at second 15 so users can compare the baseline. Worker slowdown, API failure and bot traffic end at second 43. Cold Redis entries refill as queries succeed. The slow-primary preset has its own fault identifier. A slow worker consumes up to 1,350 jobs/s, and does not reduce SQL capacity.

The editor uses aggregate estimates. Replay tracks individual requests, cache state and partition assignments, so the observed throughput can differ. A rising backlog marks the system degraded even before requests fail. Static and shrinking backlogs are labeled stalled and draining respectively.

## Replay contract

`run(config, events, detail)` returns whole-run metrics and optionally one frame per second. The simulator derives arrivals from the configured rate and simulation time. A deterministic hash of the second and request ordinal determines the operation and key. The sample ID joins these same two coordinates.

- **A** always runs with an empty intervention list.
- **B** replays from zero with a list of changes, each identified by an action ID and a second. A change takes effect before arrivals in that second.
- Forking earlier discards later decisions while retaining actions at or before the cursor. Undo restores the previous list. Each action is available at most once per plan.
- Scrubbing reads an existing frame. Playback speed, tab throttling and GPU frame rate cannot change the simulated workload.

Full recomputation simplifies rollback. The cost grows with total simulated arrivals. Only sampled requests retain span objects. Candidate evaluation disables detailed frames. A longer horizon would benefit from a Web Worker and checkpoints containing cache expiry, retries, queue offsets, active actions and cumulative metrics.

## One second of the simulation

1. Apply interventions and calculate available API, SQL and worker budgets. Synthetic bot traffic can consume API slots.
2. Process requests in deterministic order. A cache hit bypasses SQL. Eligible reads use spare replica capacity before the primary. Writes require the primary.
3. When SQL demand exceeds its budget, record a one-second timeout. Carry 65% of those timeouts into the next SQL budget as background retries, capped at 6,000. Limiting retries lowers the fraction to 5%. The original failed response remains a failure.
4. Successful uncached reads can refill up to three expired keys per second. Staggered refresh checks one of four key groups each second and charges SQL for refresh attempts. The Redis inspector shows lifetimes at request processing time, before end-of-step fills.
5. A successful write enters Kafka if space remains. Without Kafka it uses synchronous fulfillment. A full buffer rejects writes before the end-of-step worker drain.
6. Workers advance assigned partition offsets. Record lag after draining, update the latency histogram and retain the selected traces.

### Kafka invariants

There are three partitions and 20,000 shared waiting slots. Each active worker has a budget of 1,500 jobs/s shared across its assigned partitions. Adding workers beyond the partition count cannot increase concurrency. A hot partition can therefore stay overloaded while other workers are idle.

For each partition, pending work equals published offset minus acknowledged offset. The sum stays between zero and 20,000. Rebalancing affects future events only. It assumes independent event keys, an assumption that would need review for ordered streams.

### Reading the metrics

| Signal | Definition | Interpretation |
| --- | --- | --- |
| Lost | API rejections + SQL timeouts + fulfillment rejections | Counts failed external requests once |
| Availability | Successful responses divided by external arrivals | An accepted order may still await fulfillment |
| p99 | First millisecond bucket covering at least 99% of responses | Includes fast rejections and timeouts, so always check loss too |
| Peak lag | Maximum end-of-step backlog | Can miss a short spike before workers drain |
| Credits/h | Final provisioned rate | Excludes migration and elapsed-time costs |

## How ANVIL chooses a fix

[The training script](scripts/train.mjs) runs synthetic incidents across eight configurations, four workload multipliers and six intervention times. At each point it tries eligible single actions. It retains a labeled example only when the best action improves the score. Version 0.4.0 ships 151 examples in [examples.js](public/examples.js).

[The runtime mentor](public/advice.js) uses 12 features including rejection share, timeout share, cache misses, cold-key fraction, backlog, resource pressure and worker count. The ranking step uses only the selected frame. Seven nearest examples vote with weight `1 / (0.01 + squared distance)`.

The mentor simulates up to three eligible candidates against the configured workload. It recommends the lowest score only if that score improves on the plan being evaluated.

~~~text
score = lost + ending lag + 0.2 × peak lag + 3 × p99_ms + 200 × credits_per_hour
~~~

These weights encode a teaching preference. For example, one additional credit per hour needs a benefit equivalent to more than 200 avoided failures when all other terms are equal. Changing the weights can change the recommendation.

Verification has access to the rest of the synthetic workload. This makes it useful for retrospective analysis. It does not establish forecasting ability or guarantee a globally optimal plan. Explanations combine measured counters with authored descriptions. No language model runs during replay.

## Interaction and accessibility

The original timeline uses coral and the alternate uses mint. Letter labels and numerical outcomes distinguish runs independently of color. Select a moving packet or use the request menu to inspect individual spans. The replay map respects reduced-motion preferences. Sound is optional. [audio.js](public/audio.js) lowers fan and effects levels during announcements.

The editor uses a 4 × 4 isometric floor. Physical positions organize the equipment visually. Counts and component types determine routing. [world.js](public/world.js) and [hardware.js](public/hardware.js) provide the separate WebGL server view.

## State and reproducibility

Saved rooms and learning progress live in browser storage. A room transfer through session storage copies equipment, load, write percentage and fault. It starts with fresh queues. Preset links encode scenario index, cursor second, active timeline, sample index, selected tab, chart metric and timed actions. They omit custom room data and do not pin an engine version. Keep preset order and action IDs stable when updating the model.

[Replay tests](tests/replay.mjs) compare both runs before a fork, match sampled IDs, check span durations, reconcile queue offsets and exercise the UI. [Room tests](tests/room.mjs) cover editing and persistence. The remaining tests cover mission scores and scenario recovery.

## Scope limits

This is a discrete teaching model. Service capacities reset every second. Scaling and repartitioning are immediate. Cache keys, latency curves and retry behavior are simplified. The simulator does not model network jitter, replication consistency, hardware startup time or exactly-once processing. Validate real designs with measured workloads and production-specific constraints.

## Learning platform · v0.5

The homepage and path use academy.js. The new server room and all 15 lessons share studio.js and the same pure one-second model in plant.js. The older 3D scaling lab now lives at server.html. The 16-bay editor, pipeline drills and replay retain their own assumptions.

The lesson catalog in course.js supplies initial equipment, workload, events, design predicates, checkpoint answers and explanations. Guided and test modes use the same grading. Five consecutive healthy observations must satisfy the design predicate. A configuration change resets that streak. A wrong answer leaves the checkpoint open. Progress and the open room have separate browser storage keys.

One virtual CPU serves 1,500 requests/s. An upstream filter and application controls act on synthetic counts only. Customer throughput and required defensive controls are graded separately. The protections are intentionally idealized. No traffic generator or cloud connection is involved.

Kafka lag is the sum of per-partition produced offsets minus committed offsets. Worker budgets are shared across assigned partitions. Backlog carries across configuration changes within a run. A rollout can overwrite the batch setting. Existing queued jobs prevent partition removal. Scaling and recovery are instantaneous except for draining accumulated work. The model omits real broker replication, delivery failures and network latency.

The academy suite exercises the homepage demonstration, all chapters through the DOM, checkpoints, incident injection, queue removal protection, and 800 workload transitions.
