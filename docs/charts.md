# Chart catalog

All endpoints below are GETs under `/api/v1/users/{user_id}`. The [reviewed main OpenAPI schema](https://github.com/the-momentum/open-wearables/blob/bef97d6125d78e78be4b0858d4b3ddad1f296487/docs/openapi.json) documents the shared fields. The native overlay targets [0.11.0 OpenAPI](https://github.com/the-momentum/open-wearables/blob/183e8cc4/docs/openapi.json). [Provider coverage](https://openwearables.io/docs/providers/coverage) varies by device, integration and sync history.

| Dataset | Endpoint and selection |
| --- | --- |
| Activity | `/summaries/activity`. Uses Open Wearables' activity summary and source priorities. |
| Recovery | `/summaries/recovery`. Uses the server's daily recovery summary. |
| Sleep | `/summaries/sleep`. Uses the selected source and its reported wake date. |
| Workouts | `/events/workouts?include=zones&include=segments`. The 0.11.0 adapter deduplicates repeat IDs and exact same-type time intervals. Similar workouts with mismatched times may still overlap. |
| Body | `/timeseries?resolution=1day&filter_by_priority=true` with repeated `types` parameters for weight, body fat, height, BMI, lean body mass, VO₂ max, SDNN and respiratory rate. Uses the API's daily buckets and priority. |

| Chart | Data and formula | Limits |
| --- | --- | --- |
| Daily steps | Activity `steps` and observed-day means over trailing 7 and 30 calendar days, including the plotted date. | Missing days are excluded from each denominator. A moving average can appear on a day without a count. |
| Active minutes | Activity `active_minutes`. | Uses Open Wearables' provider and fallback semantics. |
| Active energy | Activity `active_calories_kcal`. | Active energy in kcal. A provider can omit it. |
| Resting heart rate | Recovery `resting_heart_rate_bpm`. | Daily summary in bpm. |
| Heart rate variability | Recovery `avg_hrv_rmssd_ms`. Band is mean ± one population standard deviation over the preceding 28 days, with the lower bound clipped at zero. | Requires 7 observed prior days. SDNN remains separate. The band is descriptive. Comparison overlays prior readings and shows the selected period's band. |
| Sleep duration | Sleep `duration_minutes` ÷ 60. | Main sleep hours, excluding naps. |
| Sleep stages | Sleep `stages` light, deep, REM and awake minutes, shown as separate series. | An omitted stage is blank. Partial stacks reflect partial reporting. |
| Bedtime and wake time | Sleep `start_time` and `end_time` in the recorded offset, falling back to the configured zone. Hours before 18:00 plot on the following side of midnight. | Uses the summary's representative session times. A recorded session offset also applies across that session's DST boundary. |
| Sleep efficiency | Sleep `efficiency_percent`. | Displays the source summary's efficiency in percent. |
| Sleep and wake-day HRV | Joins sleep `duration_minutes` ÷ 60 to recovery `avg_hrv_rmssd_ms` by exact reported date. | Upstream wake dates are local while recovery dates come from UTC daily aggregates. Boundary and travel days can mismatch. Points show association. |
| Weekly workout time | Workout `duration_seconds` ÷ 60, summed by local Monday-start week. | Only sessions starting in the range contribute. Edge weeks can be partial. |
| Weekly workout distance | Workout `distance_meters` ÷ 1,000, summed by local Monday-start week. | Combines all workout kinds. Unreported distance stays missing and edge weeks can be partial. |
| Workout heart rate zones | Workout `hr_zones.zones[].seconds` ÷ 60 by zone number and session. | Supported providers only. Different providers may define the same numbered zone differently. |
| Body weight | Daily `weight` bucket in kg. | Uses the upstream bucket value and calendar date. Days without readings stay blank. |
| Body fat | Daily `body_fat_percentage` bucket in percent. | Scale or provider must report it. |
| Lean body mass | Daily `lean_body_mass` bucket in kg. | Displays a recorded lean-mass measurement when available. Does not estimate lean mass from weight and body fat. |
| Height | Daily `height` bucket in cm. | A single reading remains visible on a long range. |
| Body mass index | Daily `body_mass_index` bucket in kg/m². | Requires a recorded BMI value. The app performs no BMI calculation. |
| VO₂ max | Daily `vo2_max` bucket in mL/kg/min. | Shows the estimate from the connected source where available. |
| Heart rate variability (SDNN) | Daily `heart_rate_variability_sdnn` bucket in ms. | SDNN and RMSSD have separate charts. |
| Respiratory rate | Daily `respiratory_rate` bucket in breaths/min. | Uses the daily time-series measure. Sleeping respiratory rate uses the sleep summary. |
| Blood oxygen | Recovery `avg_spo2_percent`. | Uses the upstream daily summary. |
| Sleeping respiratory rate | Sleep `avg_respiratory_rate` in breaths/min. | Reflects sleep-summary coverage. |
| Steps by weekday | Mean activity `steps` across observed Mondays, Tuesdays, and so on. | Weekday follows the upstream daily label. No readings leaves a blank weekday. |
| Mean daily steps by month | Calendar mean with observed day count and MoM change versus the prior comparable period. A partial final month uses the same cutoff in its prior month. | Uses calendar month start even when the selected interval begins mid-month. Missing days are skipped. Measured zero is counted. A missing or zero prior mean leaves MoM blank. |
| Step goal streak | Running count of consecutive observed days with at least 8,000 steps. | Starts at the selected or previous period boundary. A missing day is drawn blank and breaks the count. |
| Data coverage calendar | Five presence flags for activity, sleep, recovery, workouts and body per date, summed for cell color. CSV includes all flags. | Coverage pertains to this dashboard's fields. Zero means no matching records in the loaded categories. A failed dataset is flagged on the card. |

Date controls are inclusive. The comparison range is the same number of days immediately before the selected range. Daily charts align by elapsed day, week and month charts align by bucket order, weekdays align by weekday, and workout zones, workout types, coverage and gym sets show separate panels. CSV always includes original labels for both periods. Day boundaries for daily summaries remain the upstream labels. Workout dates use the configured IANA zone, accounting for DST. Body time series use the bucket's recorded offset or timestamp date so a positive offset does not shift the reading to the previous UTC day. A true zero stays zero and missing values stay blank.

The Body tiles use the latest recorded weight, height, body fat and BMI **within the selected range**. Vital cards summarize the latest, minimum and maximum daily values and the count of recorded days in that same range. The Apple Health SDK maps these composition metrics, lean body mass, VO₂ max, SDNN and respiratory rate to the corresponding Open Wearables series. Presence depends on what was recorded, shared, and synced. [Pinned Apple SDK metric mapping](https://github.com/the-momentum/open-wearables/blob/bef97d6125d78e78be4b0858d4b3ddad1f296487/backend/app/constants/series_types/sdk/metric_types.py)

## Coaching and additional charts

The personal pack includes the training and recovery charts documented in [Personal pack](personal-pack.md#running-and-recovery), as well as [gym consistency and top-set volume](personal-pack.md#optional-hevy-data-source).

| Chart | Formula | Limits |
| --- | --- | --- |
| Bedtime variability | Circular standard deviation over the trailing seven local bedtimes. | Requires three recorded bedtimes and handles wrap around midnight. |
| Weekly active minutes | Sum of recorded active minutes per Monday-start week. | Edge weeks cover the selected days only. |
| Weekly zone 2 | Sum of each provider's zone 2 seconds, converted to minutes. | Zone thresholds can vary by provider and device. |
| Weekly workouts by type | Counts recorded sessions by the normalized API type. | Source overlap can affect counts. |
| Overnight SpO₂ and respiratory rate | Daily sleep-summary values against their preceding 28-night baselines. | Deviation flags require the relevant sleep data, at least seven baseline nights, and the configured threshold. |

## Blocked or deferred

| Idea | Required data or definition |
| --- | --- |
| Workout zones from a source without zone summaries | Timestamped workout heart-rate samples and explicit zone thresholds. This release displays reported zones. |
| Comparable cross-provider load | A common training-load definition with consistent input coverage. The pack ships a duration × relative HR proxy. |
| Pace or distance personal bests for standard distances | Reliable distance and elapsed-time splits or workout streams. A mixed-workout weekly distance total cannot establish a standard-distance record. |
| Meal and cycle charts | `/events/meals` and `/events/menstrual-cycles` exist upstream. This release does not request these data domains. |
| Personal scores | A documented score endpoint or optional adapter. This release has no score dependency. |
