# Personal pack

The file on the portal frontend is only used for the Open Wearables user selected by `CHARTS_PERSONAL_USER_ID`. Set `CHARTS_PERSONAL_CONFIG` to an absolute path or place the file at `config/personal.local.json` relative to the frontend working directory. [The public example](../config/personal.example.json) uses generic demo values. Keep actual settings on the local machine or in a private deployment mount.

| Setting | Units and meaning |
| --- | --- |
| `weeklyPlan` | Array of `{date, km}`. Dates are Mondays. Leave the array empty until real weekly plan targets are supplied. |
| `longRunTargets` | Array of `{date, km}` with calendar milestone dates. The chart previews milestones up to 90 days after the selected period as dated points. |
| `weightGoalsKg` | Weight guides in kilograms, also loaded as at-most targets in Goals. |
| `sleepNeedHours` | Personal average nightly sleep need in hours. Set privately to enable the sleep-debt chart. Defaults to null. |
| `easyHrBpm` | Inclusive lower and upper workout-average HR, in bpm. |
| `maxHrBpm` | A configured max HR in bpm, or null for no acute/chronic computation. |
| `longRunMinKm` | Minimum distance for a workout to count as a long run. |
| `resultDates` | Dates manually tagged as a race or test. The date must have exactly one running workout with distance and reliable start/end timestamps. |
| `targets` | Initial goals `{metric, target, direction, by?}`. `by` is an optional date. Supported keys are `weight`, `body_fat_percentage`, `lean_body_mass`, `bmi`, `vo2_max`, `steps`, `resting_hr`, `weekly_running_km`, and `long_run_km`. Direction is `at-most` or `at-least`. |
| Other guides | `weeklyRampLimit`, `driftLimit`, and `steadyPaceTolerance` are fractions. `restingHrRiseBpm` is bpm. `sleepHours` is a two-value band in hours. `loadBand` is a ratio band. `oxygenDropPoints` is percentage points and `breathingRise` is breaths/min. |

The frontend reads the private config on every page request for the configured user. Update `maxHrBpm` in that file and reload **More Charts** after the result is available. No rebuild or container restart is required. For Docker, mount the containing private directory read-only if edits replace the file with a new inode. A bind mount of the file itself may continue serving the old inode after a rename.

## Running and recovery

| Chart | Formula and coverage |
| --- | --- |
| Weekly running distance vs plan | Sum recorded running, trail running and treadmill distance by local Monday. Cap is prior week × (1 + ramp limit). Ramp is current distance ÷ prior distance − 1. An ongoing week or a week with missing distances only raises a flag if its recorded distance has already exceeded a known cap. A missed or zero-distance prior week, or a prior week with incomplete distances, leaves the cap blank. |
| Long-run distance and cap | Longest qualifying run per date. Cap is the configurable growth multiplier applied to the maximum from the preceding 21 days. Missing distances in that window leave the cap blank. A plan milestone is a separate dated marker. |
| Pace in the easy HR band | Uses workout average HR and reported pace, with duration ÷ distance as the fallback. Shows a daily median and trailing 28-day median of qualifying runs. The whole-workout HR filter is a proxy for an easy run. |
| Heart-rate drift on long runs | Time-weighted second-half average HR ÷ first-half average HR − 1. Requires complete, non-overlapping laps with HR and distance, a measurable half split, and speeds within the configured tolerance. A lap spanning the midpoint leaves drift unavailable. Apple SDK lap payloads may lack the required HR field. |
| Resting HR vs baseline | Observed daily HR against the preceding 28 days' mean, with at least seven readings. Flags values reaching the configured rise threshold. |
| SDNN vs baseline | A trailing seven-day mean with at least three readings and a one-population-SD band from the 28 days before that window, with at least seven readings. |
| Weight trend with goals | Last seven recorded daily weights, shown only on observation dates. Missing dates remain blank. Up to one year of preceding observations is requested for the rolling history. Body fat also uses recorded points without connecting lines. The pack includes VO₂ max. |
| Acute/chronic training load | 7-day mean daily load ÷ 28-day mean daily load. Session load uses minutes × average HR ÷ configured max HR. Missing duration or HR makes the window unavailable. It is a workload proxy, and the band is a configurable visual guide. |
| Sleep before long runs and races | Main sleep on the run-date wake morning and the preceding wake morning. Uses the dates in the sleep summary and the configured workout time zone. |
| Race and test results | Elapsed time for a manually tagged workout. Half, marathon and 50 km estimates use `T2 = T1 × (D2 / D1)^1.06`. Race identity, course distance and effort must be established outside the API. |
| Overnight oxygen and breathing | Sleep summary nightly SpO₂ and respiratory rate, with flags for configured deviations from the preceding 28-night mean. These describe changes in recorded values. |

The six **On track** cards use the rules above to show green, amber, red, or an insufficient-data state. Pace compares the most recent pair of qualifying rolling medians. The colours describe threshold and trend comparisons.

## Target projections

Open **More Charts → Goals**, then **Add goal** or **Edit goal**. The initial list combines `targets` and the at-most weight targets from `weightGoalsKg`. An explicit target takes precedence over a matching weight target so its date is preserved.

UI changes persist in localStorage under `ow-more-charts.goals.v2:<developer>:<user>` on the current portal origin. Existing v0.1 lists are read with configured weight targets added until the first save. A saved v0.2 list overrides the initial list in that browser. Server-side defaults are maintained in the private config. UI saves do not write to the server or travel across devices, profiles, or private-browser sessions.

Choose a trailing 4-, 8-, or 12-week fit ending on the last completed day in the selected range. The fit uses weekly medians and the Theil–Sen median pairwise slope. It needs three weekly groups spanning at least two weeks. The current value can display with fewer readings. Confidence is low if the fit has readings in half or fewer of the selected weeks or the latest reading is at least two weeks old. Otherwise it is moderate. A series without a fit reports insufficient data. These labels describe coverage and recency.

The crossing estimate is the first projected date the fitted trend reaches the target. Optimistic and pessimistic dates come from the interquartile slope range and scaled median absolute residual. The range is descriptive. Dates more than one year out, flat trends, and slopes moving away from the target leave the estimated date unavailable. When a deadline is set, the needed rate is `(target − latest observed value) ÷ weeks to the deadline`. A latest reading that already meets the goal has a needed rate of zero. The deadline comparison uses the estimated crossing date.

## Optional Hevy data source

Hevy API access is off by default. To enable it, set `CHARTS_HEVY_API_ENABLED=true` and put `CHARTS_HEVY_API_KEY` in the frontend server's private environment. The source only runs on views requesting gym charts for `CHARTS_PERSONAL_USER_ID`. It reads paginated `GET /v1/workouts`, converts start dates using `CHARTS_TIME_ZONE`, and retains weighted normal, failure, and drop sets. The key and upstream workout IDs do not reach the browser. See [Hevy API access](https://help.hevyapp.com/hc/en-us/articles/44834585028375-How-to-Access-and-Use-the-Hevy-API) and [Hevy OpenAPI](https://developers.hevy.com/openapi.json).

Set `CHARTS_HEVY_FILE` to a privately normalized JSON export. The file supplies data when the API is disabled or fails. A successful empty API response remains empty. [Hevy workout export](https://help.hevyapp.com/hc/en-us/articles/43708290987415-Exporting-Your-Data-from-Hevy)

```json
[
  { "date": "2026-06-08", "sets": [
    { "lift": "Row", "kg": 35, "reps": 8 }
  ]}
]
```

Use one object per session and include working sets only. Gym consistency counts sessions by Monday-start week. Top-set volume is the maximum `kg × reps` for each lift on a given date. Shoe mileage remains blocked until workouts include a shoe-pair identifier or a separate gear source provides stable workout links.
