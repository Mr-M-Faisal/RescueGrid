# Evaluation protocol

Generate 20 matched runs of 500 fictional incidents each on selected Faisalabad roads. Freeze seeds, fleet, service times, disruptions and software versions. Split training, validation and later held-out periods chronologically. The full study remains planned.

### Milestone 5 comparison

Python samples 0 to 6 minutes between arrivals, ten locations, 1 to 4 casualties and 6 to 20 minutes of service. Seed plus one controls service and category independently of locations and arrival times. Both policies use the same saved calls and OSRM matrix. Each idle unit can cover one casualty. A ranks by approximate straight-line metres and B by outbound road seconds. Unit number breaks ties. Each fleet starts idle at fixed bases and vehicles remain occupied through travel, service and return. Unfilled demand is counted immediately without a waiting queue.

A branch replaces the disruption schedule on the original inputs. It can add 600 outbound seconds to unit 1, remove unit 1 from consideration or block all outbound trips for unit 2. Changes apply only to new departures. A blockage is a simplified access restriction. The graph stays unchanged.

At each playback step, median and p90 use nearest ranks of first arrival seconds for served calls only. Coverage within eight minutes includes all calls in its denominator. Distance sums assigned outbound legs only. The threshold is an illustrative exercise parameter. No live traffic or clinical outcomes enter this comparison.

### Planned study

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
