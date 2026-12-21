# Architect | Product requirements

**Release scope** · Night shift · Home, learning path and server room · [Interaction specification](DESIGN-FLOW.md)

## Why someone comes back

A developer can name Kafka, Redis and EC2 in an interview and still freeze when asked why a healthy API has stopped shipping orders. Architect gives them a place to make a diagnosis, change one parameter and defend their decision with measurements. A failed guess costs a minute. A second attempt can test a different explanation.

**Product promise** — Leave each session able to finish this sentence with evidence. “I changed ___ because ___, which moved ___ from ___ to ___ and cost ___.”

## Whose problem comes first?

| Audience | Situation | Successful outcome |
| --- | --- | --- |
| Primary · early-career backend developer | Has followed tutorials but never owned an incident | Finds the first constrained resource and predicts the effect of a change |
| Returning learner | Wants interview practice without hints | Passes a practical test and explains a tradeoff |
| Experienced architect | Wants to challenge an assumption | Reproduces a failure in the sandbox, changes one variable and observes the result |

Keep every chapter open, free and usable without an account. Do not require a cloud bill, credentials, sound, a GPU or a tutorial to reach the first fix. Only the separate 3D experience needs 3D rendering. No real traffic, cloud provisioning, security certification or production sizing advice. A credit is a relative unit in this model.

## The first minute

1. **Notice.** A sale sends 2,400 requests/s to checkout. One VM serves 1,500. A visitor sees 900 failures/s before reading a lesson.
2. **Intervene.** Add a second VM behind the existing balancer. The spare machine comes online in the same diagram. Serving reaches 2,400/s. Spending rises from 10 to 12 credits/h.
3. **Question.** Remove the VM and watch the fault return. Ask what would happen without the balancer. The load-balancing chapter offers a way to test that idea. The demo awards no progress.
4. **Commit.** Choose a guided chapter, test an existing skill or enter the sandbox. A returning learner can resume the first unfinished chapter, including after skipping ahead.

## Release requirements

| ID | Priority | User need and acceptance test |
| --- | --- | --- |
| H1 | P0 | The first action works in place. Reversing it restores demand, losses, cost and topology. Both states use the room's capacity model. |
| P1 | P0 | Navigate all 15 chapters across four units. Show the story before entry, earned checks and the next incomplete chapter. Allow direct links, review and out-of-order completion. |
| R1 | P0 | Read a scenario and pass criteria before the clock runs. Inspect a machine by picture or name. Explain its role, settings and model assumptions. A hint is optional in guided mode. |
| R2 | P0 | Show served and lost requests, lag, spend, risk and the active phase. Distinguish a draining backlog from a stalled backlog. Give defensive failures a visible state even with zero losses. |
| R3 | P0 | Run a 60-second maximum chapter test. At simulated second five introduce any scripted fault. Require five consecutive healthy samples matching the design goal. Changing a control breaks the streak. Pause on tab hide. |
| R4 | P0 | Compare peak and final losses and queue depth, cumulative failed requests and start/end cost. Require the correct causal answer for credit. On timeout offer retry. On exit before answering, leave progress unchanged. |
| S1 | P0 | Sandbox offers workload, write mix, component counts, settings, combined incidents and a random incident. Lock workload during a measured run. Reject queue removal or partition reduction with pending work. |
| S2 | P1 | Preserve sandbox configuration separately from learning progress. If storage fails, keep practice usable and explain the limit. Resetting sandbox requires confirmation. |
| A1 | P1 | Support keyboard controls, visible focus, motion reduction, readable status words and optional sound. Test at 360, 768 and 1440 CSS pixels before visual sign-off. |

## Curriculum as a sequence of decisions

| Chapters | Question | Evidence to inspect |
| --- | --- | --- |
| 01–03 · Compute and availability | Resize a single VM, distribute traffic or reserve capacity for a lost node? | Active instances, served rate, health probes |
| 04–07 · Data and caching | Which reads can bypass the primary? What happens at synchronized expiry? When must writes be split? | Cache hits, SQL work and available capacity |
| 08–11 · Event streaming | Is the constraint worker supply, partitions, batch size or key distribution? | Jobs accepted and completed per second, individual partition lag |
| 12–15 · Security and resilience | Which edge and application controls cover each simulated risk? Can a launch survive multiple failures? | Residual risk, filtered volume, headroom and budget |

### Reference scenario · Orders accepted, shipping stalled

Chapter 10 admits 1,800 requests/s with 70% writes. One consumer receives 1,260 jobs/s. A deployment drops the batch to 10 at 15 polls/s. Only 150 jobs finish each second. Before admission limits apply, the backlog grows by 1,110/s while requests still succeed.

After two degraded ticks the queue holds 2,220 jobs. Restoring 100 records per poll gives capacity of 1,500/s. Spare capacity is 240/s, so clearing that queue takes ten more ticks. An equal arrival and completion rate would preserve the backlog. A late fix can miss the recovery window. The report must preserve evidence of the peak even after the queue clears.

These constants deliberately simplify Kafka. Polling, partition assignment, processing time and storage in a real cluster depend on workload and configuration.

## How to judge the product

**Primary measure** — Share of first-time learners who independently solve a second incident and correctly explain why their intervention worked. Count participants who started the first demo in the denominator. This protects against optimizing for easy clicks.

Run a moderated pilot with ten first-time users. Targets below are hypotheses. The app ships without analytics. Record anonymous counts with consent and do not collect configurations or voice.

| Decision | Initial target | If it fails |
| --- | --- | --- |
| Is the entry point legible? | 8/10 restore checkout within 30 seconds unprompted | Simplify the first action and visual hierarchy |
| Does the model teach a tradeoff? | 7/10 explain why spend rose and when a second VM helps | Rework the recovery explanation |
| Does knowledge transfer? | 5/10 solve and explain a second scenario without hints in ten minutes | Observe the first wrong inference and revise that lesson |
| Can learners recover from failure? | Everyone can exit, retry and locate the next lesson | Treat navigation traps and lost credit as blockers |

## After validation

First test a prediction prompt in chapter 10. Ask which metric will rise before the rollout and compare it with observations. Next, let learners fork the same room run at a chosen second, preserving queued work and fault timing. Finally, generate an interview-ready incident report from the two runs. The separate replay tool already supports fixed scenarios. Arbitrary room forks and export are future work. Defer leaderboards, accounts and AI coaching until transfer improves.
