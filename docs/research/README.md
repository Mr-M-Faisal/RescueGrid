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
