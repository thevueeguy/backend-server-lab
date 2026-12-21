# Architect · Backend Server Lab

[Product requirements](PRD.md) · [Design flow](DESIGN-FLOW.md)

Build a server room, trigger an incident, then rewind and test a different design against the same requests. Architect is a browser-based system design lab for learning how failures spread across a backend.

[Launch the lab](https://architect-incident-lab.vercel.app/) · [Try a replay](https://architect-incident-lab.vercel.app/replay.html?case=0&at=18&plan=11-warm) · [Read the design](DESIGN.md)

## Learn system design for free

Start the [15-chapter path](https://architect-incident-lab.vercel.app/path.html) or enter the [server room](https://architect-incident-lab.vercel.app/studio.html). No account, credentials or cloud services are required.

1. Study the short brief and select a machine to see its controls. Dimmed equipment can be installed.
2. Run the test. At second five, the chapter activates its workload check and any incident. Change the system while it runs. Hold a healthy design for five seconds within the 60-second window.
3. Explain the result in a checkpoint to save completion in local storage. Test mode hides the hints. The final exam adds a cost constraint.

For a quick demonstration, open [chapter 10](https://architect-incident-lab.vercel.app/studio.html?chapter=10). Start the test and wait for the rollout. Inspect consumer batch size, compare production and processing rates, then restore processing capacity. In the open server room, mix simulated incidents and run a 60-second assessment. The room saves configuration and workload separately from chapter progress. Queues reset between tests.

The nine incident types in this room are local counter changes. Security results measure the presence of selected learning controls. They do not assess the safety of a deployed system.

## Additional practice

Open [Server lab](https://architect-incident-lab.vercel.app/server.html) and choose **Start traffic drill**. Keep 12,400 requests per second online with the fewest servers. The drill resets the free-play cluster. Each server handles 5,000 requests per second in this exercise.

The room editor saves your latest sandbox layout and workload locally. Reloading starts with empty queues. Lessons preserve the sandbox. Use **Rooms → Resume sandbox** to return from a lesson, or **Save room** to keep a named copy.

## Try a cache stampede in 60 seconds

1. Open the [Time machine](https://architect-incident-lab.vercel.app/replay.html) and select **Cache stampede**. At second 18, request `18-0` misses Redis and times out at PostgreSQL.
2. Inspect **Redis**. Many keys expired together at second 15. The resulting burst of SQL work triggered retries that compete with fresh requests.
3. Click **Before incident** to rewind to second 11. Select **Stagger Redis refresh** and click **Fork here**.
4. Scrub to second 18. Switch between **A Original** and **B Alternate** and inspect the same request. Compare the full run below the timeline.

Both simulations receive 312,101 requests over 60 seconds. These are reproducible outputs from the v0.4.0 teaching model.

| Metric | Original | Staggered refresh |
| --- | ---: | ---: |
| Request `18-0` | HTTP 504 in 1,000 ms | HTTP 200 in 14 ms |
| Failed requests | 220,969 | 0 |
| Availability | 29.20% | 100.00% |
| p99 response time | 1,000 ms | 78 ms |
| Provisioned credits per hour | 21 | 22 |

**Next experiment** — In [Hot partition](https://architect-incident-lab.vercel.app/replay.html?case=1&at=26), inspect Kafka. Try splitting the database at second 15, undo it, then rebalance incoming events at the same second. Watch which change affects partition lag.

## Explore the labs

| Lab | What you control | What to watch |
| --- | --- | --- |
| [Server lab](https://architect-incident-lab.vercel.app/server.html) | Add and remove servers in a 3D room. Try three timed missions. | Utilization, latency and budget |
| [Systems lab](https://architect-incident-lab.vercel.app/server.html#systems) | Diagnose 17 incidents or configure a custom scenario. | Downstream pressure, recovery and backlog |
| [Backend lab](https://architect-incident-lab.vercel.app/room.html) | Build a 16-bay room or follow eight guided patterns. | Read/write mix, routing and queue capacity |
| [Time machine](https://architect-incident-lab.vercel.app/replay.html) | Trace packets, fork a run and ask ANVIL to test a fix. | Changes in loss, tail latency, lag and cost |

Choose **Replay room** in the backend lab to simulate your equipment and workload from a fresh start. After a fork, the inspector compares both runs at the same second. Preset links preserve the branch, selected trace, inspector tab and chart metric. Custom room data stays in the browser.

## Run locally

Use Node.js 22+, npm and Python 3. The app uses native JavaScript modules. Serve the files over HTTP so modules and voice clips load correctly.

~~~sh
git clone https://github.com/thevueeguy/backend-server-lab.git
cd backend-server-lab
npm ci
npm start
~~~

Open [localhost on port 8080](http://127.0.0.1:8080/). WebGL enables the orbit camera in Server lab. A fixed view is available without WebGL. Sound is opt-in.

## Test and develop

~~~sh
npm test
~~~

The suite checks mission scoring, scenario recovery, saved rooms, queue conservation, request identity across forks and replay links. A Three.js context warning is expected under jsdom. Check audio and GPU rendering separately in a browser.

If you change the replay model, action costs or scoring weights, regenerate ANVIL's examples and rerun the suite.

~~~sh
npm run train
npm test
~~~

ANVIL uses local nearest-neighbor matching and verifies its shortlist through simulation. No API key or external inference service is required. See [how recommendations work](DESIGN.md#how-anvil-chooses-a-fix).

## Deploy

Serve `public/` at the site root on a static host. For Vercel, import the repository root. [vercel.json](vercel.json) specifies the output directory and skips build and install steps.

All databases, queues, traffic and failures are simulated. Capacities and credits illustrate trade-offs. Do not use the results for production sizing or cloud billing estimates.

## Credits

The 3D scene uses a vendored copy of [Three.js](public/THREE-LICENSE.txt). Voice announcements use prerecorded Kokoro clips. The browser synthesizes the equipment sounds and alarms.
