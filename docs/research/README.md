# Evaluation protocol

Generate 20 matched runs of 500 fictional incidents each on selected Faisalabad roads. Freeze seeds, fleet, service times, disruptions and software versions. Split training, validation and later held-out periods chronologically. The full study remains planned.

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

The p90 interval includes zero. This study provides no clear evidence that repositioning reduced long waits. Overall six-minute coverage improved while Clock Tower fell from 35.85% to 16.94% and University Road rose from 0% to 17.93%. The small synthetic fleet left nearly half the calls unserved. These exercise parameters are unsuitable for operational inference. A-D sensitivity to closures, unexpected surges, a different fleet size or a different forecast remains to be evaluated. The earlier A/B disruption lab is separate.
