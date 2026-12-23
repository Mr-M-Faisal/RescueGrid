# RescueGrid | Final engineering and evaluation report

**Academic simulation in Faisalabad, Pakistan · 23 December 2026**

## Decision

Keep standby relocation under dispatcher review. In the baseline replay, adding standby reviews to joint dispatch raised the share of calls reached within six minutes from **26.12% to 29.70%**. The gain came with 55.08 additional empty kilometres per 500 calls on average. Clock Tower lost 18.91 percentage points of timely coverage. A dispatcher should inspect the zone breakdown and the number of unserved calls before approving a move.

## Answers to the four research questions

1. **Does road time help overlapping calls?** Among 2,237 baseline calls sharing a minute, B reached 15.10% within six minutes versus 16.60% for A, averaging seed rates. B minus A was −1.50 points (95% interval −2.76 to −0.34). Served-call P90 changed by +8.30 seconds (−25.30 to +40.25) and unserved by +0.99 points (−0.42 to +2.45). A faster individual trip can leave different crews available for the next assignment.
2. **Does forecast repositioning shorten long waits?** Baseline D minus C was +2.25 seconds for served-call P90 (−18.95 to +23.25). The evidence supports higher six-minute coverage. It leaves the direction of the P90 effect uncertain.
3. **Who loses when demand shifts?** Moving 2,972 of 10,000 arrivals away from predicted hotspots reduced the observed D minus C gain to +2.50 points (+1.39 to +3.64). Empty travel rose 56.94 km per run and unserved calls rose 0.11 points (−0.27 to +0.50). P90 changed by −5.10 seconds (−28.00 to +16.30). Clock Tower lost 16.42 points, Sector 3 lost 12.12, Canal Road lost 12.00 and Sector 1 lost 3.48. These are pooled zone differences within Shift.
4. **Can duplicate flags be trusted?** Of 500 true pairs the detector flagged 311 and missed 189. It also flagged 159 of 500 unrelated pairs, including 141 of 260 same-road examples. Precision was 66.17%, recall 62.20% and F1 0.641. The nine boundary examples below serve a separate regression purpose. The larger study supports retaining human review. Real prevalence would affect precision.

### Coverage-aware dispatch and replay

The extended experiment adds E, the Milestone 14 coverage-aware recommendation, to the four policies below. Baseline E reached 26.60% within six minutes versus 26.27% for B. The difference of +0.33 points (−0.25 to +0.90) is inconclusive. Served-call P90 changed by +1.25 seconds (−2.75 to +5.20). Use E as an option for review. The original table below keeps its four conditions for reproducibility.

The [extended protocol](README.md#milestone-15-protocol) specifies the paired analysis, generated labels, timing boundaries and ordered fingerprints. Run `npm.cmd run research` for the complete offline tables and briefing.

## System delivered

One installable web application serves citizens, dispatchers, drivers, paramedics, hospital administrators and system administrators. A guest can submit a fictional report and track its limited public status through a private link. The dispatcher verifies the report, reviews possible duplicates, confirms the number of casualties and assigns eligible units. Each casualty can have a separate mission. Drivers acknowledge assignments, publish positions and confirm arrival. Paramedics and hospitals negotiate capacity before handover. A release or a documented no-transport decision closes the mission.

Express authorizes each request against the server session. PostgreSQL and PostGIS store incident relationships, location data, capacity reservations and timestamped events. Redis holds expiring sessions. Socket notifications trigger authorized reads after commits. Local OSRM supplies road costs. A Python worker compares forecasting models against fictional histories. A separate JavaScript simulation compares policies without creating missions or issuing orders.

## Research context and contribution

[Zhou and Matteson](https://arxiv.org/abs/1507.00364) modeled spatial variation in hourly Toronto demand using weighted historical calls. RescueGrid estimates counts in ten fictional zones. It compares weekday-hour averages with boosted trees and carries the chosen forecast into dispatch simulations. The datasets, scales and accuracy measures differ, so the reported errors cannot rank these approaches against one another.

The [scoping review of dynamic ambulance relocation](https://pubmed.ncbi.nlm.nih.gov/38101827/) examined 21 papers and identified limited evidence on patient outcomes and downstream effects of moves. RescueGrid makes one downstream trade-off inspectable by comparing fixed and relocated crews against identical arrivals, then shifting the demand geography. Its contribution is a reproducible local teaching experiment. Clinical effects remain unknown.

### What the second caller experiences

In a separate controlled example, a 1.772 km move from West station to University post leaves the Canal Road response unchanged at 266 seconds. At Clock Tower two minutes later the simulated response increases from 223 to 332 seconds. This example isolates placement under a common dispatch rule. The live lab also offers a distinct two-crew dispatch comparison. Neither example enters the aggregate estimates.

On average D recorded 33.58 km of relocation per baseline run. The 55.08 km difference in total empty travel includes returns. Under Shift the corresponding values were 33.48 and 56.94 km. Report both measures when discussing costs.

### Reproduction evidence

The [model manifest](../../services/simulation/fixtures/model-manifest.json) records the seed, time boundaries, per-zone choices, held-out errors and package versions. All 1,690 frozen forecast values were reproduced locally. See the [training and exercise protocol](README.md#milestone-16-model-provenance), [architecture and incident states](../architecture/README.md) and [test evidence](../testing/README.md). The earlier request-to-read load run used Windows 10 build 19045, Node 24.21, an i7-6600U and about 8 GiB of RAM. The Milestone 16 test measured from API receipt to a positioned map marker in headless Edge over loopback HTTPS. On Windows 10 build 19045, Node 24.21.0, Core i7-6600U and 8 GiB RAM, all 9,000 positions were observed over 15 minutes. P95 was 731 ms and the maximum was 2,008 ms. The two-second percentile criterion passed. The two tests have different start and end points. Their times cannot be interpreted as a speedup. A physical phone and Wi-Fi link remain unmeasured.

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
