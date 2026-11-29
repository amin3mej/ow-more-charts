# Personal pack

The file on the portal frontend is only used for the Open Wearables user selected by `CHARTS_PERSONAL_USER_ID`. Set `CHARTS_PERSONAL_CONFIG` to an absolute path or place the file at `config/personal.local.json` relative to the frontend working directory. [The public example](../config/personal.example.json) uses generic demo values. Keep actual settings on the local machine or in a private deployment mount.

| Setting | Units and meaning |
| --- | --- |
| `weeklyPlan` | Array of `{date, km}`. Dates are Mondays. Leave the array empty until real weekly plan targets are supplied. |
| `longRunTargets` | Array of `{date, km}` with calendar milestone dates. The chart previews milestones up to 90 days after the selected period as dated points. |
| `weightGoalsKg` | Array of horizontal weight guides in kilograms. |
| `easyHrBpm` | Inclusive lower and upper workout-average HR, in bpm. |
| `maxHrBpm` | A configured max HR in bpm, or null for no acute/chronic computation. |
| `longRunMinKm` | Minimum distance for a workout to count as a long run. |
| `resultDates` | Dates manually tagged as a race or test. The date must have exactly one running workout with distance and reliable start/end timestamps. |
| `targets` | Dated goals `{metric, target, by, direction}`. Supported keys are `weight`, `body_fat_percentage`, `lean_body_mass`, `bmi`, `vo2_max`, `steps`, `resting_hr`, and `weekly_running_km`. Direction is `at-most` or `at-least`. |
| Other guides | `weeklyRampLimit`, `driftLimit`, and `steadyPaceTolerance` are fractions. `restingHrRiseBpm` is bpm. `sleepHours` is a two-value band in hours. `loadBand` is a ratio band. `oxygenDropPoints` is percentage points and `breathingRise` is breaths/min. |

## Running and recovery

| Chart | Formula and coverage |
| --- | --- |
| Weekly running distance vs plan | Sum recorded running, trail running and treadmill distance by local Monday. Cap is prior week × (1 + ramp limit). Ramp is current distance ÷ prior distance − 1. A partial week can flag an already-exceeded cap. Its below-cap ramp stays blank until the week ends. Missing distance or a missing prior week leaves the comparison blank. |
| Long-run distance and cap | Longest qualifying run per date. Cap is the configurable growth multiplier applied to the maximum from the preceding 21 days. A plan milestone is a separate dated marker. |
| Pace in the easy HR band | Uses workout average HR and reported pace, with duration ÷ distance as the fallback. Shows a daily median and trailing 28-day median of qualifying runs. The whole-workout HR filter is a proxy for an easy run. |
| Heart-rate drift on long runs | Time-weighted second-half average HR ÷ first-half average HR − 1. Requires complete, non-overlapping laps with HR and distance, a measurable half split, and speeds within the configured tolerance. A lap spanning the midpoint leaves drift unavailable. Apple SDK lap payloads may lack the required HR field. |
| Resting HR vs baseline | Observed daily HR against the preceding 28 days' mean, with at least seven readings. Flags values reaching the configured rise threshold. |
| SDNN vs baseline | A trailing seven-day mean with at least three readings and a one-population-SD band from the 28 days before that window, with at least seven readings. |
| Weight trend with goals | Last seven recorded daily weights, shown only on observation dates. Missing dates remain blank. Up to one year of preceding observations is requested for the rolling history. The pack also includes body fat and VO₂ max. |
| Acute/chronic training load | 7-day mean daily load ÷ 28-day mean daily load. Session load uses minutes × average HR ÷ configured max HR. Missing duration or HR makes the window unavailable. It is a workload proxy, and the band is a configurable visual guide. |
| Sleep before long runs and races | Main sleep on the run-date wake morning and the preceding wake morning. Uses the dates in the sleep summary and the configured workout time zone. |
| Race and test results | Elapsed time for a manually tagged workout. Half, marathon and 50 km estimates use `T2 = T1 × (D2 / D1)^1.06`. Race identity, course distance and effort must be established outside the API. |
| Overnight oxygen and breathing | Sleep summary nightly SpO₂ and respiratory rate, with flags for configured deviations from the preceding 28-night mean. These describe changes in recorded values. |

The six **On track** cards use the rules above to show green, amber, red, or an insufficient-data state. Pace compares the most recent pair of qualifying rolling medians. The colours describe threshold and trend comparisons.

## Target projections

The projection uses weekly medians and a Theil–Sen median pairwise slope with a median intercept. It fits trailing 4-, 8-, and 12-week windows ending on the last selected date, requiring at least three weekly groups spanning two weeks. The graph prefers the 8-week fit and falls back to 12 or 4. The table always shows all windows and their availability. Needed weekly rate is `(target − latest observed value) ÷ weeks from the selected end date to the deadline`. The due-date range combines the fitted slope interquartile range and scaled median absolute residual. It is a descriptive uncertainty range, not a probability or confidence interval. A sparse, stale, or noisy input limits the projection.

## Optional Hevy data source

Set `CHARTS_HEVY_FILE` on the portal frontend to a privately normalized export. Hevy documents workout export and its own API. The add-on's adapter reads a local JSON snapshot and derives its two charts from dates and weighted working sets. It does not call the Hevy API or infer an undocumented CSV schema. [Hevy workout export](https://help.hevyapp.com/hc/en-us/articles/43708290987415-Exporting-Your-Data-from-Hevy) · [Hevy API](https://help.hevyapp.com/hc/en-us/articles/44834585028375-How-to-Access-and-Use-the-Hevy-API)

```json
[
  { "date": "2026-06-08", "sets": [
    { "lift": "Row", "kg": 35, "reps": 8 }
  ]}
]
```

Use one object per session and include working sets only. Gym consistency counts sessions by Monday-start week. Top-set volume is the maximum `kg × reps` for each lift on a given date. Shoe mileage remains blocked until workouts include a shoe-pair identifier or a separate gear source provides stable workout links.
