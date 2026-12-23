# RescueGrid demonstration guide

Use fictional details only. Begin by identifying the app as an academic simulation. Never display the credentials file, private tracking links, local sign-in secrets or identifiable records to an audience.

## Two-call rehearsal

1. Open **Simulation lab · Replay and analytics** as dispatcher or administrator. Use rehearsal seed 42 and select **Compare two calls**. Each wait starts when that call arrives.
2. On the reviewed extract, sending D Ground to Canal Road took 440 seconds and left Clock Tower 521 seconds from the next caller. Sending Clock Tower took 687 seconds and left D Ground 87 seconds away. Read the current values if the road extract changes. No mission is created.
3. Select **Play events** or step manually. A witness is linked at 10 seconds. The first crew loses signal at 30 seconds. At 60 seconds its last point is stale. At 90 seconds tracking resumes. The last bed is occupied at 100 seconds. Show the second call and reconfirmation before the referral. Stop at handover.
4. Switch the first crew. Marker positions approximate distance along the local road geometry. The scripted outage is independent of the actual connection. Waits exclude human decision time.
5. Open **Isolate standby placement**. In this separate four-unit example the same joint rule serves Canal Road at minute 15 and Clock Tower at minute 17. Only D moves a unit from West station to University post. The first wait stays at 266 seconds. The second rises from 223 to 332 seconds.
6. If routes are unavailable, use the local briefing. Run `npm.cmd run test:research` before presenting to create `.local/research/briefing.pdf`.

### Live coordination checks

Edit a landmark and verify that the location selector still represents the pin. Review GPS coordinates before confirming. Keep the tab open for retries. Never project private links or actual phone coordinates.

Request confirmation of a stale facility and have staff republish free counts. Request dispatcher contact from an assigned crew and review the inbox. At hospital arrival edit the fictional SIM- reference. Staff must confirm receipt before driver readiness. For matching map pins verify arrival manually.

## Offline research briefing

Run `npm.cmd run research` before presenting. Open `.local/research/defense.html` in Edge, choose Baseline and use Full screen. Navigate with Back and Next or the arrow keys when the condition selector is unfocused. Print all creates a paper or PDF fallback for the selected condition. Keep a copy of the generated HTML offline if the application or routing service is unavailable.

1. **Design, 30 seconds.** Show the four-vehicle bottleneck. Explain why roughly half of calls receive no unit.
2. **Overlap, 30 seconds.** Compare A and B only on calls sharing an arrival minute.
3. **Standby, 30 seconds.** Separate timely coverage across all calls from P90 among those served.
4. **Geography, 45 seconds.** Find Clock Tower. Switch to Shift and compare the local loss with added empty travel on the previous slide. Return to Baseline.
5. **Matching, 30 seconds.** Show the same-road false alarms and explain reversible dispatcher review.
6. **Next call, 30 seconds.** Compare E with B. Explain the 90-second limit and the uncertainty around the small gain.
7. **Second caller, 30 seconds.** Contrast the identical first arrival with the local cost of the move.
8. **Forecast validation, 20 seconds.** Explain the test errors and the fixed validation choice.
9. **Reproduction, 15 seconds.** Show the ordered replay fingerprint. Identify the timing exclusions and finish with the limits of a simulation.

### Six-role rehearsal

| Role | Action | Evidence to show |
|---|---|---|
| System administrator | Prepare fictional staff and organization access | Authorized dashboard and service status |
| Citizen | Submit one fictional collision and follow status | Receipt with private link hidden |
| Dispatcher | Review a second witness, verify casualties, compare and confirm crews | Coverage change and assignment rationale |
| Driver | Accept work, update location and mark arrival | Updated mission and position age |
| Paramedic | Request an appropriate destination and record handover | Referral and patient mission status |
| Hospital administrator | Refresh capacity, respond to referral and confirm receipt | Reservation and release history |

Follow the [architecture and incident lifecycle](architecture/README.md) if asked how authorization and state changes work. Keep the local evidence files private. Demonstrate the live sequence below only with fictional accounts.

## Before the demonstration

1. Run `npm.cmd run evaluate` from the repository root. Open `.local/evaluation/comparison.html` in a browser. It is self-contained and works without network access.
2. For the live exercise, follow the [Windows setup](../README.md) and start the local application if it is stopped. Check readiness, local routing and a saved seed-42 forecast. Reserve separate tabs for each role using the sign-in page. Use only synthetic shifts and capacity in a dedicated demo environment.
3. Confirm the demo driver is free, the hospital can publish a free bed and there are no conflicting open assignments. Do not clear an existing database to prepare the demo.

## Next-call coverage rehearsal

Use two fresh shifts at Clock Tower and D Ground and a fictional Canal Road collision with no special requirements. Train a synthetic forecast first. Verify the report, expand Compare zone impacts and switch the candidate. Select Clock Tower in the zone list and compare the nearest remaining unit and road time. Check whether six-minute coverage changes. A slower backup can still meet the target.

Show both suggestions even when they agree. State the forecast ID, the expected calls losing coverage and the additional travel seconds. Choose an eligible alternative with a reason and inspect Assignment rationale. For the multiple-casualty exercise, analyze coverage again after each assignment. Refresh a driver's position if it goes stale. These observations are local simulation outputs.

## Accounts and access rehearsal

Use the isolated HTTPS test setup or separate browser profiles for each role. Never project the sign-in values. Start with a fictional citizen alias. Sign in, change the test password and re-enter the citizen dashboard with the new password.

1. In a second profile, sign in as administrator. Search Accounts and access for the alias. Suspend it and show that the first profile loses the dashboard. Restore access and demonstrate a fresh login.
2. Provision a hospital colleague under Canal Simulation Hospital. Sign in separately and verify that only this facility's inventory appears. A different dashboard URL must be denied.
3. Create a West fleet organization and register a new unit under it. Try a shift start at Canal Road, then at Clock Tower. Verify a fictional Canal Road incident and inspect the exclusion. Use a citywide crew for that mission.
4. In a disposable exercise only, pause citizen registration, check the refusal and re-enable it. Inspect the admin audit without sharing addresses, session tokens or passwords.

## Dispatch and hospital rehearsal

Use a separate fictional Fire report. Keep its guest tracking link off the presentation screen. Ask for a landmark, reply with D Ground, then apply the correction from the dispatcher tab. Compare the original and corrected locations and close without dispatch. Hide the station and hospital markers to inspect overlapping pins.

For a separate ambulance case at scene, publish a positive bed count but pause emergency beds. Show the exclusion and capacity age on the paramedic dashboard. Reopen beds, request a referral and decline it with a fictional reason. Open the case from Referral review. Mark the entry reviewed and show that the crew must still choose a destination. Resume the normal request and handover.

## Eight-minute walkthrough

| Time | Demonstration | Evidence to point out |
|---|---|---|
| 0–1 min | Open a citizen form. Type a fictional landmark and switch between English and Urdu. | Layout direction changes and the draft remains. |
| 1–2 min | Publish hospital availability, start a simulated driver shift at Clock Tower and submit a road collision at Canal Road. Add a nearby witness pin with the same category and review the match. | A case number appears after confirmation. The dispatcher receives an inbox alert. Distinct origins and destinations allow road estimates. |
| 2–3 min | Verify one casualty, review available units, refresh the driver position if stale and confirm a dispatch. | Road time, eligibility and override rationale are visible. A human confirms assignment. |
| 3–4 min | Acknowledge, depart and arrive as the driver. Request a referral as the paramedic. Accept as the hospital. | A reservation protects the last available bed. |
| 4–5 min | Start transport, arrive at hospital, submit handover, confirm receipt and mark the crew ready. | Follow the timeline to closure and check release. End the demonstration shift. |
| 5–6 min | Open a saved forecast and the coverage study. Show the administrator audit and a filtered snapshot. | Predictions, proposed moves and recorded actions are distinct. |
| 6–7 min | Open the local comparison. Switch between baseline, closure and outage. | Clock Tower loses coverage in the baseline. During closure, more calls are also missed. |
| 7–8 min | Demonstrate the offline fallback in a separate tab after a successful online visit. Restore the connection. | Only a public explanation appears offline. The original page returns after reconnection. |

If a report response is lost, retry in the original form. If routing is unavailable, show the unavailable state and continue with the offline comparison. If a physical device is unavailable, label any browser viewport demonstration as emulation. Sign out of each tab at the end.

## Repeatable evidence

For a recovery rehearsal, start two eligible fictional crews. Have the first decline before acknowledgement or report a breakdown en route. The dispatcher opens the alert, confirms release with a reason and assigns the other crew. Verify that the former driver loses access to the mission and the replacement can acknowledge it. A breakdown also ends the first shift. Leave one assignment unacknowledged for a minute to demonstrate escalation. Dismissing an alert never releases a unit.

The [verification guide](testing/README.md) includes the full browser suite, the Urdu checks and load test. The [final report](research/final-report.md) explains interpretation. Generated data stay in the ignored workspace. Run the evaluation again to replace its five generated files.
