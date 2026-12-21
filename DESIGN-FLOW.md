# Architect | Night shift design flow

[Product requirements](PRD.md) · [Open the experience](https://architect-incident-lab.vercel.app/)

## Direction

Give the learner the controls of a checkout service on a busy night. The opening screen should answer three questions at a glance. What broke? Who is affected? What can I change? Keep the same hardware shapes, units and status vocabulary when the learner moves from the example to a live test.

The source of immersion is continuity. A machine appears where an empty slot stood, its traffic path activates, served demand rises and the hourly credit total changes. A later failure can invalidate the learner’s first theory. Avoid cinematic delays, decorative alerts and rewards for clicking through text.

## Navigation and state

~~~mermaid
flowchart TD
  Home["Checkout under load"] --> Fix["Add instance"]
  Fix --> Undo["Remove instance"]
  Undo --> Home
  Fix --> Balance["Load balancing lab"]
  Home --> Path["Learning path"]
  Path --> Brief["Choose any chapter"]
  Balance --> Design["Design and configure"]
  Brief --> Design
  Home --> Sandbox["Server room"]
  Sandbox --> Mix["Set load and inject incidents"]
  Mix --> Observe["Observe telemetry"]
  Design --> Observe
  Observe --> Recover["Stabilize"]
  Recover --> Review["Review evidence"]
  Review --> Retry["Retry or revise"]
  Retry --> Design
  Review --> Check["Chapter checkpoint"]
  Check -->|Incorrect| Check
  Check -->|Correct| Next["Save credit and continue"]
  Review -->|Sandbox| Mix
~~~

## Screen choreography

| Surface | First read | Interaction and feedback | Exit |
| --- | --- | --- | --- |
| [Home](https://architect-incident-lab.vercel.app/) | Checkout is dropping traffic. The failed request count is coral. | Add EC2. Hardware, path, status, explanation and four counters change together. Remove it to repeat. | Jump to load balancing, start or resume, browse units or enter the room. |
| [Path](https://architect-incident-lab.vercel.app/path.html) | Progress stays beside a vertical sequence of incident stories on desktop. | Number means available, check means passed, gold rail means up next. Unit links jump to a section. | Any chapter opens directly. With 15 complete, review from chapter 01. |
| [Guided room](https://architect-incident-lab.vercel.app/studio.html?chapter=10) | Scenario and pass criteria on the left, system and impact in the middle, inspector on the right. | Select a machine, change settings, run a test. Read the trend and partition detail beneath the system. Pause to reason. | Review, retry, test without guidance or return to path. |
| [Practical test](https://architect-incident-lab.vercel.app/studio.html?chapter=10&mode=test) | Same machine positions and goals. Primer and hint are hidden. | During the test the diagnosis points to telemetry. Resolve the problem before time expires. | Same evidence and checkpoint. Chapter 15 always uses exam mode. |
| [Sandbox](https://architect-incident-lab.vercel.app/studio.html) | Workload replaces the brief. Live simulation starts immediately. | Combine simulated failures. Observe, pause, edit and run a measured 60 seconds. | Return to the running sandbox after review. No chapter credit. |

### A moment worth designing for

At second five in chapter 10, checkout can still serve every request. Let the learner see “1,110 accepted jobs still waiting” beside the unchanged served rate. Their eye should move to jobs in/out and partition lag. Increasing the batch changes the direction of lag. Keep the queue visible until the last job clears. The final report puts the peak next to zero and asks what made the backlog shrink.

## Interaction rules

- **Design.** No countdown during chapter reading. Use dim hardware and a plus label for installable components. Preserve an equivalent text control for every machine.
- **Observe.** Start with five seconds of baseline sampling in chapters. The baseline can already be unhealthy. Keep timers in simulated seconds and position labels outside the animated links.
- **Stabilize.** A change resets the five-sample hold. Loss means failed requests. Exposure means uncovered risk. Draining means work remains. Never use a green API counter as the only success signal.
- **Review.** Freeze the clock. Read cumulative loss first, compare peak with finish, then compare cost. Peak values for different metrics may come from different seconds. An incorrect answer gives an explanation. Escape or leaving before answering earns no credit. A fresh pass reopens the checkpoint.
- **Return.** Completed chapters persist locally when storage is available. Reloading a chapter restarts the exercise. Sandbox saves design and load, excluding transient incidents and event history.

## Visual and sensory system

| Token | Value | Use |
| --- | --- | --- |
| Room | #0B1017 | Continuous background across core routes |
| Surface | #111A25 | Instrument panels and controls |
| Text | #F6F5ED | Plain-language headlines and primary readings |
| Action | #FFDA62 | Main intervention, selected machine and active phase |
| Flow | #7CE3BF | Connected routes and recovery |
| Loss | #FF9786 | Failed demand paired with explicit text |
| Secondary | #AEBBCA | Supporting explanations |

Use bold system sans for the situation, tabular figures for comparison and compact monospace for instrumentation. Keep a restrained isometric grid under the equipment. Lines indicate connectivity. Dash speed does not encode throughput. Pause stops the room's flow animation. Reduced motion keeps links static. Sound starts off. Keep incident text available when muted or speech synthesis is unavailable.

## Narrow layouts and review checklist

At 1050px and below, stack the brief, metrics, floor, inspector and telemetry. Selecting hardware scrolls to settings. A return link leads back to the system. At phone width keep the four headline metrics in one row, let controls wrap, and put progress above chapters. The course never requires drag, hover or audio.

Before sign-off, check the following manually in addition to automated model and DOM tests.

- At 360px check long chapter titles, status labels, the busiest eight-machine diagram, quiz answers and touch reach. At 768px confirm the return link keeps the selected machine visible. At 1440px check reading order and the focal point.
- Use keyboard only to choose a unit, open a lesson, run the test, edit a setting, dismiss a report and retry. Confirm focus remains visible and returns to a useful control.
- Switch tabs mid-test. Confirm the simulation stays paused until resumed. Toggle reduced motion and mute separately.
- Block storage, reload, and verify the learner understands what will be lost. Test timeout, an incorrect answer, an abandoned checkpoint and repeat completion.
- Test the separate 3D lab, builder, drills and replay through Practice floor. Those tools retain their own layouts in this release.
