# Evaluation protocol

Generate 20 matched runs of 500 fictional incidents each on selected Faisalabad roads. Freeze seeds, fleet, service times, disruptions and software versions. Split training, validation and later held-out periods chronologically. The current Python generator is a deterministic input stub only.

Compare A nearest straight-line, B shortest OSRM time, C joint dispatch with a coverage penalty and D the same joint rule with half-hourly relocation. Keep stations fixed for A–C. Choose weekday-hour means or gradient boosting by validation MAE on next-hour zone counts. Test blocked roads and unexpected surges. Optimize forecast coverage subject to minimum zone coverage and move limits, penalize empty distance and keep current sites on infeasibility.

Measure report to first eligible arrival, median and p90 among served calls, unserved share, threshold coverage by zone, empty kilometres, utilization and computation time. Report paired D minus C differences by run with bootstrap 95% intervals. Measure duplicate precision and recall against known links including nearby separate calls. These results cannot establish field performance.

Start the review with Zhou and Matteson (2015), https://arxiv.org/abs/1507.00364 and Becker et al. (2023), https://doi.org/10.1136/bmjopen-2023-073394 (proposal references).
