# RescueGrid | Final engineering and evaluation report

**Academic simulation in Faisalabad, Pakistan · 22 December 2026**

## Decision

Keep standby relocation under dispatcher review. In the baseline replay, adding standby reviews to joint dispatch raised the share of calls reached within six minutes from **26.12% to 29.70%**. The gain came with 55.08 additional empty kilometres per 500 calls on average. Clock Tower lost 18.91 percentage points of timely coverage. A dispatcher should inspect the zone breakdown and the number of unserved calls before approving a move.

## System delivered

One installable web application serves citizens, dispatchers, drivers, paramedics, hospital administrators and system administrators. A guest can submit a fictional report and track its limited public status through a private link. The dispatcher verifies the report, reviews possible duplicates, confirms the number of casualties and assigns eligible units. Each casualty can have a separate mission. Drivers acknowledge assignments, publish positions and confirm arrival. Paramedics and hospitals negotiate capacity before handover. A release or a documented no-transport decision closes the mission.

Express authorizes each request against the server session. PostgreSQL and PostGIS store incident relationships, location data, capacity reservations and timestamped events. Redis holds expiring sessions. Socket notifications trigger authorized reads after commits. Local OSRM supplies road costs. A Python worker compares forecasting models against fictional histories. A separate JavaScript simulation compares policies without creating missions or issuing orders.

## Research question and design

Would reviewing standby positions every 30 simulated minutes improve response compared with joint dispatch alone? We held the starting fleet, simulated call stream, sites, road costs and demand profile constant across policies within each condition.

| Policy | Selection rule |
|---|---|
| A | Nearest unit by straight-line distance |
| B | Lowest outbound road time |
| C | Joint matching of simultaneous requests including a coverage penalty |
| D | C with scheduled relocation reviews, a 12-minute minimum coverage rule and at most two moves per unit |

Seeds 7001–7020 generate 500 calls each across ten zones. Four units begin at West, Central, South and East stations. University and Market are additional standby sites. The 10,000 calls are reused across policies and disturbances. The experiment comprises 320 policy runs. It does not contain 160,000 independent calls.

The surge concentrates the first six hours of demand into three hours. The closure restricts access to the second station. The outage removes the first unit. Both restrictions last six simulated hours. A fixed seed-42 demand series is shared by the policies. Its history predates this comparison and does not adapt to the simulated disturbances.

## Results

The table reports D minus C, with paired 95% bootstrap intervals from 2,000 resamples of the 20 seed pairs. Positive coverage changes are desirable. Negative unserved and arrival-time changes are desirable. Units for both rates are percentage points.

| Condition | Six-minute coverage | Unserved calls | 90th percentile arrival, seconds |
|---|---:|---:|---:|
| Baseline | +3.58 (2.58 to 4.53) | +0.09 (−0.32 to 0.49) | +2.25 (−18.95 to 23.25) |
| Surge | +3.09 (1.98 to 4.29) | +0.26 (−0.25 to 0.77) | −13.80 (−37.20 to 10.65) |
| Closure | +3.12 (2.13 to 4.04) | +0.47 (0.06 to 0.89) | −22.95 (−48.80 to 5.00) |
| Outage | +4.83 (3.71 to 5.92) | −0.51 (−0.95 to −0.10) | −54.70 (−78.65 to −31.95) |

Arrival times are mean per-run percentiles among calls that received a unit. Coverage and unserved rates use all calls. Failed service therefore remains visible when arrival times improve. During closure, D reached more calls quickly and missed more calls altogether. The outage was the only condition where the interval for the 90th percentile excluded zero.

### Where coverage changed

Under baseline demand, six zones improved and four lost coverage. University Road gained 17.93 points, D Ground gained 16.85 and Sector 2 gained 15.98. Clock Tower fell from 35.85% to 16.94%, Sector 3 lost 10.74 points and Canal Road lost 7.77. The standby feasibility rule applies at review time. Busy units and subsequent calls can still create gaps.

### Supporting evidence

- The earlier held-out forecast comparison recorded mean absolute errors of 0.8659 for weekday-hour means, 0.8558 for gradient boosting and 0.8644 for the per-zone validation choice. The policy replay uses the saved profile. It does not retrain the models.
- Nine labelled duplicate pairs produced three true positives, one false positive and two false negatives. Precision was 75% and recall 60%. These boundary examples support human review and reversible merges.
- The local 50-vehicle test delivered 9,000 samples without request errors. The 95th percentile was 971 ms and the maximum was 2,512 ms from request initiation to a matching dispatcher read. This excludes screen rendering and radio networks.
- Production-build Edge checks covered the six-role English workflow, multi-crew response, guest retry and tracking, capacity, referral, handover, reports and exports. Separate Urdu checks covered navigation, layout, draft retention and reconnection. The public fallback stored no records.

## Reproduction and limitations

Run `npm.cmd run evaluate` at the repository root. Open `.local/evaluation/comparison.html` and inspect the companion CSV files and Markdown summary. The [protocol](README.md) explains forecasting, road inputs and assumptions. The [demo](../demo.md) connects those results to the six dashboards.

The local fixture contains only synthetic station names, model output, road costs, seeds and policy settings. Replaying it fixes the road matrix and forecast. A new road extract, changed sites or retraining can change results. The intervals are exploratory with no multiple-comparison adjustment. Around half of calls in this deliberately constrained fleet were unserved. The findings do not establish clinical benefit, real travel times or suitability for operational use. Next test additional fleet sizes, alternative demand profiles and zone-level safeguards. Validate installation and recovery on physical devices before making device claims.
