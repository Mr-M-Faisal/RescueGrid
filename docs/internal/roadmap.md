# Twenty-week delivery plan

## Repository review

Use the [verification record](../testing/pre-merge-report.md) to review the new directory structure and [development guide](../development.md) for current commands. The milestones below retain their historical scope.

## Delivery record

The 16 original software milestones are followed by a private deployment rehearsal in Milestone 17. This table links the milestones to repeatable release checks. Phone installation, OS lock behavior and radio recovery require physical devices and remain separate from the browser results.

| Milestones | Delivered capability | Verification |
|---|---|---|
| 1–2 | One PWA, sign-in, reporting, maps and dispatcher queue | Six role routes, guest identity, authorization and simultaneous reservation tests |
| 3–4 | Tracking, hospital handover, vehicle eligibility and local routing | GPS ordering, shift recovery, OSRM, referral holds, receipt and readiness |
| 5–6 | Multiple crews, reversible duplicate links and demand forecasts | Independent casualty missions, 1,000 labelled pairs, temporal isolation and model reproduction |
| 7–8 | Joint dispatch, constrained relocation, analytics and exports | Frozen four-policy study, disruption branches, PDF and Excel content |
| 9–10 | English and Urdu PWA, recovery and repeatable evaluation | RTL layout, cache isolation, offline retry and 320 original policy runs |
| 11–12 | Shared HTTPS, recovery, clarification and service confirmation | Disconnect, reassignment, corrected pin, review-only reports and expired referrals |
| 13–14 | Account lifecycle, organizations and next-call impact | Suspension, hospital boundaries, scoped vehicles, coverage map and stale confirmation |
| 15–16 | Extended evaluation, presentation, fallback and final rehearsal | 500 policy runs, nine-page briefing, delayed reads, two-call replay and marker timing |
| 17 | Backup and recovery, file secrets, containers, domain proxy, TLS and WSS, access controls and release automation | [Private release drill](../deployment/release.md) with six roles, monitoring and rollback |
| 18 | AWS Lightsail configuration, static IP, domain and TLS staging | [AWS guide](../deployment/aws.md). Local verification only. Cloud rollout pending |
| 19 | EC2 remediation, six-role initialization, verified deployment and restore, OIDC, monitoring and reliability | [EC2 runbook](../deployment/ec2.md). AWS rollout requires separate approval |

See [release checks](../testing.md#release-checks) and the [evidence log](project-status.md). The original schedule below records the order of delivery.

## Original schedule

| Weeks | Milestone and exit evidence |
|---|---|
| 1–2 | Freeze scope, roles and research protocol. Review literature and confirm Faisalabad zone boundaries. |
| 3–4 | M01 citizen reports, M02 queue, PWA, sessions, migrations and fleet registration. Guest tracking and map pins delivered in Milestone 2. Fleet registration was delivered later. Physical device validation remains open. |
| 5–6 | M03 manual allocation and simulated shifts delivered. Milestone 3 implemented M04 capacity and referrals plus M05 foreground tracking and handover. Demonstrate full closure across devices at 40%. |
| 7–8 | Milestone 4 delivered local M06 routing, capability checks, decision records and destination ranking. Validate on physical devices. |
| 9–11 | Milestone 5 delivered M09 reversible duplicate review, M10 multi-unit exercises and saved A/B replay. Validate duplicate precision and recall on labelled cases. |
| 12–13 | Milestone 6 delivered M07 isolated histories, per-zone model selection, held-out errors and an interactive demand map. Freeze the forecast inputs for M08. |
| 14–16 | Milestone 7 delivered M08 joint matching, standby optimization and 20 matched A-D runs. Test disruption sensitivity before generalizing. |
| 17–18 | Milestone 8 delivered M11 analytics, historical reports, PDF and Excel exports and disruption comparisons. Milestone 9 adds English and Urdu, RTL, accessible mobile navigation, installation guidance, offline recovery, load and security checks. Physical device validation remains open. |
| 19–20 | Milestone 10 locally reproduces the four conditions, checks the published effects, and supplies an offline comparison, final report and guided demonstration. Physical device testing and audience review remain. |

Prioritize reproducible dispatch experiments over optional media or hosting. Fire, flood and industrial reports are review-only.

## Presentation follow-up

Milestone 16 covers delayed plan recovery, location confirmation, two-call comparison, integrated exercises, reconnect and capacity coordination, browser acceptance and a reproducible presentation package. See the [rehearsal](../demo.md#two-call-rehearsal) and [evidence](project-status.md).

Milestone 15 delivers the matched overlap analysis, geographic demand shift, coverage-aware policy replay, labelled duplicate evaluation, ordered replay checks, decision timing and [offline presentation package](../demo.md#offline-research-briefing). Next validate larger fleets, geographic safeguards and real-device behavior.

Milestone 14 adds next-call road coverage, forecast demand at risk, an interactive ten-zone comparison, a bounded coverage-aware alternative, incident-aware joint matching, stale recommendation checks and timed assignment records. [Rehearse the dispatcher comparison](../demo.md#next-call-coverage-rehearsal).

Milestone 13 adds citizen-only signup, admin staff provisioning, account lifecycle and password changes, hospital and fleet organization boundaries, geographic permissions, searchable administration and system settings. See the [account rehearsal](../demo.md#accounts-and-access-rehearsal).

Milestone 12 covers review-only incident categories, audited location corrections, reporter clarification, hospital and station map layers, service availability, capacity age and dispatcher review of declined or expired referrals. See the [rehearsal](../demo.md#dispatch-and-hospital-rehearsal).

Milestone 11 covers shared HTTPS, reliable guest polling and retry identity, crew refusal and breakdown, dispatcher-controlled reassignment, persistent inbox alerts and linked-case estimates. The acceptance procedure separates automated browser emulation from [physical device checks](../testing.md#physical-device-checklist).
