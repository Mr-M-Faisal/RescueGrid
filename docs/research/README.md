# Evaluation protocol

## Milestone 16 model provenance

Run `npm.cmd run forecast:setup` once and `npm.cmd run research:models` from the root. The archiver trains the original seed-42 average and gradient models, checks all 169 hourly rows for ten zones against the frozen fixture and writes only to `.local/models/rg-hourly-v1`. Use the locally generated fitted models only in the trusted research environment. The browser never loads a model binary.

The [versioned manifest](../../services/simulation/fixtures/model-manifest.json) records Python, pinned package versions, time boundaries, validation choices, both test errors and the selected profile digest. The training implementation is versioned in [demand.py](../../services/ai/demand.py). The verifier permits a local Python version difference while requiring equal forecast values and model metadata. The final row is the next-hour estimate. The other 168 form the held-out week. `npm.cmd run research` checks the forecast digest and embeds the manifest in evidence.json while preserving offline operation without Python.

## Two distinct demonstrations

The interactive exercise uses a seeded second call 110–129 seconds after the first and a bed reconfirmation 30–59 seconds later. Both choices reuse the same timings and local roads. It approximates movement by distance along OSRM geometry. Events advance in discrete steps. The first crew loses signal for one simulated minute while the last known position remains on screen. The transfer starts after both reconfirmation and one minute at scene. The second response ends at scene. This script illustrates state changes and does not estimate operational effects.

The separate standby example sends calls to Canal Road and Clock Tower at minutes 15 and 17. Both request one crew for 600 seconds of service. The original four-unit trial function runs with the same fixture for C and D. D makes one 1,772 m relocation and the second wait increases by 109 seconds. The example is deliberately illustrative and excluded from the 500 policy runs.

## Milestone 15 protocol

Run `npm.cmd run research` from the root. The pinned Milestone 10 fixture supplies the fleet, matrix, forecast and 20 seeds (7001–7020). Five conditions × five rules × 20 seeds produce 500 runs of 500 calls. This offline process reads no operational records and issues no dispatch orders.

- **Overlap** includes every call in a minute with at least two calls. A single multi-slot call alone does not qualify. Membership is independent of which vehicles remain busy. Compare B minus A within each seed. A and B use the same arrival order and actual road times for outcomes.
- **Shift** ranks zones each hour by frozen forecast, breaking ties by zone index. Count arrivals in the three highest ranked zones across the run. For every second qualifying arrival map rank 1 to 10, 2 to 9 or 3 to 8 if demand is strictly lower. Preserve service, time and crew requirements. This is a deliberate sensitivity test.
- **E** applies the same coverage comparison function as dispatch. It recomputes after each slot, using available citywide units, the frozen hourly demand, a 90-second maximum detour and a 60-second penalty per expected call at risk. Compare E minus B. Provider restrictions, equipment differences and human overrides are outside this fixture.
- **Intervals** resample the 20 within-seed differences 2,000 times with replacement, taking nearest-rank 2.5% and 97.5% limits. Restart the original generator at 7020 for each contrast and condition in the original metric order. Missing crew slots are counts, empty and relocation distances are km, response times are seconds and rate differences are percentage points. Pool counts for zone rates.
- **Matching** uses 50 isolated pairs per seed. Identity establishes truth before drawing distances, delays and category agreement. The shared-incident, unrelated same-road and remaining unrelated groups have distance bounds of 190, 115 and 450 metres, delays up to 690, 840 and 1,200 seconds, and category match probabilities of 94%, 85% and 40%. Half-metre offsets avoid projection rounding at the boundary. A flag needs matching categories within 150 metres and 600 seconds. The integration test checks the PostGIS view in rolled-back transactions. These are generated labels with artificial prevalence.
- **Timing** starts at fleet availability filtering and stops after the assignment list for each occupied arrival minute, including batches with no idle units. Report pooled P50, P95 and P99 per rule and condition. This excludes standby optimization, route acquisition, API, storage and user interaction.

In `.local/research`, inspect `runs.csv`, `zones.csv`, `intervals.csv`, `labels.csv` and `traces.csv`. Each SHA-256 trace covers ordered call index, minute, zone, slots, assigned unit IDs and absolute arrival seconds, plus the relocation sequence. Empty assignments stay visible. `evidence.json` contains the combined trace hash, input, forecast and label hashes, settings and summaries. Only `timing.csv` and the briefing embedding its timings vary between runs. Preserve the original four-policy exports with `npm.cmd run evaluate`.

## Live dispatch comparison

Milestone 14 adds a dispatcher aid outside the frozen policy evaluation. For each fresh, staffed, idle ambulance, use the local OSRM matrix to measure directed travel times to the ten fictional zone points. Mask destinations outside its provider area. A backup can cover a generic next call even when it lacks equipment required by the current scene. This comparison assumes no simultaneous moves, no traffic and no additional service delay.

For each eligible selection, remove that vehicle. Compare each zone's quickest remaining time with its original time. A newly lost zone met the six-minute target before removal and now exceeds it or has no eligible responder. The twelve-minute warning uses the same crossing rule. Already-uncovered zones remain visible on the map and contribute no new loss.

Expected calls at risk equal the sum of the newly lost zones' final next-hour estimates from the latest saved run. These are synthetic expectations, not observed missed calls. Unavailable or incompatible forecasts leave risk unknown. With no usable road matrix or more than 50 available units, omit the impact calculation and retain individual dispatch. The 50-unit limit is a bound on this query, independent of the earlier location delivery test.

The exercise comparison score is road seconds plus 60 times expected calls at risk. Consider only routed candidates within 90 seconds of the fastest eligible route. Score ties retain the earlier road-time order, then vehicle code. This cap is an illustrative single-dispatch constraint. The joint optimizer keeps its existing multi-call objective and configurable coverage target. Neither rule authorizes dispatch. Calculation times measure wall-clock work on the API server, including routing. Assignment timings include fleet lock waits and revalidation. They exclude browser rendering and the final database commit. The frozen results below do not measure the new interface.

## Matched study

Generate 20 matched runs of 500 fictional incidents each on selected Faisalabad roads. Freeze seeds, fleet, service times, disruptions and software versions. Split training, validation and later held-out periods chronologically. The matched study and initial sensitivity checks are recorded below.

### Milestone 5 comparison

Python samples 0 to 6 minutes between arrivals, ten locations, 1 to 4 casualties and 6 to 20 minutes of service. Seed plus one controls service and category independently of locations and arrival times. Both policies use the same saved calls and OSRM matrix. Each idle unit can cover one casualty. A ranks by approximate straight-line metres and B by outbound road seconds. Unit number breaks ties. Each fleet starts idle at fixed bases and vehicles remain occupied through travel, service and return. Unfilled demand is counted immediately without a waiting queue.

A branch replaces the disruption schedule on the original inputs. It can add 600 outbound seconds to unit 1, remove unit 1 from consideration or block all outbound trips for unit 2. Changes apply only to new departures. A blockage is a simplified access restriction. The graph stays unchanged.

At each playback step, median and p90 use nearest ranks of first arrival seconds for served calls only. Coverage within eight minutes includes all calls in its denominator. Distance sums assigned outbound legs only. The threshold is an illustrative exercise parameter. No live traffic or clinical outcomes enter this comparison.

### Study objectives

Compare A nearest straight-line, B shortest OSRM time, C joint dispatch with a coverage penalty and D the same joint rule with half-hourly relocation. Keep stations fixed for A–C. Choose weekday-hour means or gradient boosting by validation MAE on next-hour zone counts. Test blocked roads and unexpected surges. Optimize forecast coverage subject to minimum zone coverage and move limits, penalize empty distance and keep current sites on infeasibility.

Measure report to first eligible arrival, median and p90 among served calls, unserved share, threshold coverage by zone, empty kilometres, utilization and computation time. Report paired D minus C differences by run with bootstrap 95% intervals. Measure duplicate precision and recall against known links including nearby separate calls. These results cannot establish field performance.

Start the review with Zhou and Matteson (2015), https://arxiv.org/abs/1507.00364 and Becker et al. (2023), https://doi.org/10.1136/bmjopen-2023-073394 (proposal references).

## M07 experimental design

The ten simulation sites define illustrative nearest-site cells on a local projected grid. They have no official administrative meaning. A seed and zone index determine independent fictional hourly counts. Each hour has 16 Bernoulli trials with probabilities varying by zone, peak hour, weekend and the previous count. Zero hours are retained. The generator uses no operational reports. It is independent of the shorter dispatch exercises.

| Period in PKT, end excluded | Purpose | Hours per zone |
|---|---|---|
| 5 January to 2 March 2026 | Fit both candidates | 1,344 |
| 2 to 16 March | Select by zone | 336 |
| 16 to 23 March | Evaluate rolling one-hour predictions | 168 |
| 23 March at midnight | Next unobserved hour | 1 prediction |

The baseline averages eight training counts for each weekday and hour. A separate scikit-learn histogram gradient boosting regressor per zone uses hour, weekday, counts one hour, one day and one week ago, and the mean over the previous six hours. The first week supplies lag history. Training uses 60 iterations, up to ten leaves, learning rate 0.08 and no automatic validation split. Negative predictions are clipped to zero.

Both models stay frozen after training. Each rolling estimate uses only earlier observations, including earlier completed hours during testing. Mean absolute error is the sum of absolute count errors divided by the number of observed targets. Lower validation error wins separately in each zone, with ties going to the average. The held-out week is scored after selection and excludes the final unobserved hour. The dashboard averages the ten equally sized zone errors. Scores use full precision and replay estimates are rounded to four decimals. The replay can reveal later outcomes for analysis. No model receives these outcomes in advance.

A simulated peak describes the generator. Real demand, weather, public events, patient acuity and deployment effectiveness cannot be inferred from these scores.

### Reproduction check with seed 42

The 22 December 2026 local run used Python 3.14.3 and scikit-learn 1.10.0. Validation selected boosting for seven zones and the baseline for three. The 1,680 held-out zone-hours yielded the following errors.

| Rule | Test MAE in calls per zone-hour |
|---|---:|
| Historical weekday-hour mean | 0.8659 |
| Gradient boosting | 0.8558 |
| Per-zone validation selection | 0.8644 |

The selected combination scored slightly worse than boosting alone on this seed. The protocol keeps the validation choices fixed. Choosing again after seeing test performance would invalidate this comparison. One synthetic seed cannot establish a general advantage.

## Milestone 7 matched study

The exercise uses a four-unit fleet, six default posts and ten representative zone points. The first four enabled posts in ID order are the starting stations. Local OSRM provides directed trips between posts and zones, return trips and inter-post movement costs. Express saves inputs, seed list, matrix, per-run summaries and move traces. Reproduce with the same code version and saved inputs. Computation time varies by machine.

### Decisions

- A takes the closest idle unit by straight-line distance. B takes the shortest road time. Each handles calls sequentially in arrival order.
- C batches calls in the same simulated minute. A dynamic program over subsets of idle units maximizes distinct calls served, then filled casualty slots. Among equivalent matches it minimizes total outbound seconds plus 60 seconds per forecast call that loses six-minute coverage. The dispatcher preview applies the same matching logic to up to 12 verified mission slots, with equipment and skill checks. Each assignment requires confirmation.
- D uses C and reviews idle units at time zero and every 30 minutes before processing new arrivals. It uses the latest available hourly forecast for both half-hours. An exact search compares staying with moving to each enabled post. The objective is expected calls covered within six minutes minus 0.08 per empty relocation kilometre. Each zone must have an idle responder within 12 minutes at the proposed positions. Each unit may move at most twice in a run. Infeasible reviews retain positions. Moving vehicles are unavailable until the simulated road time elapses. The minimum describes the proposed placement, not continuous coverage during travel or busy periods.
- For dispatcher planning, the corresponding cap applies per shift. Declined orders do not count. A dispatcher can vary the target from three to twelve minutes and pin a destination or hold a unit. The research study uses a fixed six-minute target.

### Inputs and measurement

Seeds 7001 through 7020 each generate 500 independent-of-training fictional calls. A seeded generator samples 16 opportunities per zone-hour with zone and peak-hour effects. Each call has a random minute, 360 to 1,200 service seconds and a 10% chance of needing a second unit. All policies see the same stream per seed. The M07 seed 42 selected-model series from the start of the held-out week is a common external demand profile. Its lags come from that historical replay. It is not retrained or updated from the new study calls.

Service occupies the unit through return to its assigned station. Missed demand is counted immediately. The table averages per-run nearest-rank arrival percentiles among served calls. Threshold coverage and unserved share use all calls. Zone coverage pools all runs. Empty distance includes returns and standby travel. Mission utilization divides outbound, service and return seconds by four times the interval from time zero through final completion. Compute time measures the policy loop including travel lookups, excluding network and database I/O. D minus C intervals resample paired run differences 2,000 times with replacement and use the 2.5th and 97.5th percentiles.

### Local results on 22 December 2026

| Mean per 500 calls | A | B | C | D | D minus C (95% interval) |
|---|---:|---:|---:|---:|---:|
| Median arrival, seconds | 354.95 | 358.50 | 359.45 | 320.40 | -39.05 (-46.40 to -31.30) |
| 90th percentile, seconds | 611.75 | 619.20 | 595.60 | 597.85 | +2.25 (-18.95 to +23.25) |
| Unserved, % | 49.17 | 49.18 | 48.88 | 48.97 | +0.09 pp (-0.32 to +0.49) |
| Within six minutes, % | 26.12 | 26.27 | 26.12 | 29.70 | +3.58 pp (+2.58 to +4.53) |
| Empty km | 944.61 | 950.43 | 948.59 | 1003.67 | +55.08 (+39.94 to +69.73) |
| Relocation km | 0 | 0 | 0 | 33.58 | +33.58 (+32.02 to +35.28) |
| Mission utilization, % | 76.95 | 76.92 | 77.00 | 76.41 | -0.59 pp (-0.93 to -0.25) |

The p90 interval includes zero. This study provides no clear evidence that repositioning reduced long waits. Overall six-minute coverage improved while Clock Tower fell from 35.85% to 16.94% and University Road rose from 0% to 17.93%. The small synthetic fleet left nearly half the calls unserved. These exercise parameters are unsuitable for operational inference. Milestone 8 adds sensitivity to station closure, a call surge and vehicle loss. Alternate fleet sizes and forecast profiles remain open. The earlier A/B disruption lab is separate.

## Milestone 8 sensitivity and operational measures

### Dashboard definitions

Reports select original cases by initial receipt date using inclusive Pakistan calendar days. A location is grouped with its nearest simulation site. Status means aggregate progress at snapshot time. Additional missions contribute to utilization and referral activity but do not multiply the original case count. Merged witness reports are excluded. The queue counts unverified cases and cases with outstanding verified slots once each.

Response measures seconds from report receipt to the earliest scene event. Dispatch uses the first assignment. Arrival percentiles use nearest ranks among cases with recorded arrivals. Six-minute coverage divides timely arrivals by all selected cases. Cases without arrival timestamps include incomplete historical records and calls still in progress. Only simulated trials classify missed calls as unserved.

Fleet busy time covers assignment through release for missions in the selected cohort. Intervals are clipped to the reporting period and snapshot time. Utilization divides busy time by all shift time in the period. Non-date filters restrict the numerator. Facility counts include every referral attempt for the cohort. Acceptance uses decided attempts, including accepted holds that later expired. Median decision and receipt times use request to decision and handover submission to receipt respectively. Missing denominators and observations remain unavailable.

### Sensitivity protocol

Select a saved study to reuse its road matrix, forecast profile, settings and 20 seeds. The baseline is its saved result. Each disturbance replays the same 500 calls per seed for policies A through D. The surge halves arrival minutes in the first six hours and advances subsequent arrivals three hours to preserve continuity. The closure prevents departures from and new standby moves to the second station for six hours. Returning units wait there until reopening. The outage excludes the first vehicle for six hours. Neither restriction edits the OSRM graph. The forecast receives no warning. Operational date and case filters do not change this experiment.

### Results with the default six sites and seed 42 forecast

Each row compares D with C. Negative arrival differences indicate shorter waits among served calls. Percentage point changes use all calls. Parentheses show paired 95% bootstrap intervals across 20 seeds.

| Scenario | P90 difference in seconds | Six-minute coverage change | Unserved change |
|---|---:|---:|---:|
| Baseline | +2.25 (-18.95 to +23.25) | +3.58 (+2.58 to +4.53) | +0.09 (-0.32 to +0.49) |
| Surge | -13.80 (-37.20 to +10.65) | +3.09 (+1.98 to +4.29) | +0.26 (-0.25 to +0.77) |
| Closure | -22.95 (-48.80 to +5.00) | +3.12 (+2.13 to +4.04) | +0.47 (+0.06 to +0.89) |
| Outage | -54.70 (-78.65 to -31.95) | +4.83 (+3.71 to +5.92) | -0.51 (-0.95 to -0.10) |

The outage is the only scenario whose p90 interval excludes zero. During closure more calls met the six-minute threshold under D, yet the proportion missed also rose. High unmet demand, fixed fleet size, repeated seeds and a single forecast limit interpretation. Intervals are exploratory and unadjusted for multiple comparisons. No result establishes field effectiveness.

### Milestone 10 reproduction

Run `npm.cmd run evaluate` from the repository root. The frozen [fixture](../../services/simulation/fixtures/faisalabad.json) comes from a local default six-site synthetic study with the seed-42 profile. It includes the ordered station names, road cost arrays, 169 rows of forecast weights, rules and 20 seeds. It excludes database identifiers, sessions, operational records and geometry. The road costs come from the project's local OSRM graph using OpenStreetMap data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The replay does not require a routing server or a new training run.

The command writes five generated files to `.local/evaluation`. Each run replaces these outputs. The Markdown and HTML contain the SHA-256 of the compact JSON input. The metrics CSV gives means and paired intervals. The runs CSV preserves one record for each condition, seed and policy. The zones CSV shows the share reached within six minutes, aggregated over all calls in that zone. Wall-clock runtimes are excluded. See the [final report](final-report.md) for findings and limitations.

### Duplicate matching boundary check

Nine labelled pairs, spaced an hour apart in the disposable database, exercise the actual PostGIS candidate view. Five are known links and four are distinct incidents. The view returned three true positives, one false positive, two false negatives and three true negatives. Precision was 3/4 and recall 3/5. One nearby independent incident was flagged. Two linked reports exceeded the distance or time threshold. This deliberately small boundary test cannot estimate population-level accuracy. Dispatcher confirmation remains essential.
