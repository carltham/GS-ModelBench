# GUI

`apps/web` is an Angular 22 application: standalone components, signals, zoneless change
detection, Angular Material and ECharts.

## Routes

| Route | Page | Content |
|---|---|---|
| `/` | Home | Studies, running and queued runs, recent campaigns. |
| `/studies/new` | New study | Name, task type, instruction, output fields, tolerance, defaults. |
| `/studies/:study` | Study | Task definition, versions, setups of interest, campaigns. |
| `/studies/:study/patterns` | Patterns | Cooperation patterns: start from a template, edit steps, roles and instructions. |
| `/machine` | Machine | Free graphics and system memory, loaded models, and a memory fit table for chosen models, pairs, placements and context sizes. |
| `/studies/:study/dataset` | Dataset | Case table, editor, import, labels, tags. |
| `/studies/:study/dataset/coverage` | Coverage | Counts per group against targets, expected interval width. |
| `/studies/:study/dataset/disagreements` | Disagreements | Cases where labellers differ: confirm, tag ambiguous or remove. |
| `/studies/:study/campaigns/new` | Plan campaign | Dataset version, setup builder, placements, settings to vary, memory fit, plan preview with baselines, start. |
| `/campaigns/:campaign` | Campaign | Results table, accuracy against latency, breakdowns, conclusion, report. |
| `/runs/:run` | Run | Live progress or results, machine profile, disturbance, scoring versions. |
| `/runs/:run/calls` | Calls | Every call with its steps and raw answers, filterable. Drill-down target. |
| `/compare` | Compare | Selected runs side by side, with comparability warnings. |
| `/settings` | Settings | Providers and their status, data root, thresholds. Read-only in v1. |

## Page details

### Plan campaign
- **Setup builder:** add single models, or a pair by picking a pattern and a model and placement
  for each role. Placement is chosen per member: graphics card, processor, or split with a layer
  slider.
- **Memory fit:** for each planned run, a bar for graphics memory and one for system memory, with
  each member's share and the headroom. Runs that don't fit are red, with an override switch.
- **Plan preview:** runs, with added baselines marked, calls, requests per remote provider and
  estimated duration.

### Campaign
- **Results table:** one row per run, with setup, placements, varied settings, valid answers,
  accuracy per field, within-N, consistency, median and p95 latency, and output tokens per
  second. Baseline rows are marked. Accuracy cells show the interval as a bar.
  Rows whose intervals overlap the best row are marked as not clearly different.
- **Accuracy against latency:** scatter plot, one point per run, with interval whiskers. Clicking
  a point opens the run.
- **Breakdowns:** accuracy per label value, per difficulty and per tag, as grouped bars.
- **Confusion matrix:** heatmap per run and field. Clicking a cell opens the calls behind it.
- **Pairs against members:** for each pair, its accuracy and latency next to each baseline, with
  the gain and whether it is outside the uncertainty range, and the review effect.
- **Placements:** latency and throughput per model and placement, as grouped bars, with measured
  against estimated memory.
- **Co-loading cost:** each member's step latency in the pair against its latency alone.
- **Hardest cases:** cases most runs get wrong, linked to the dataset editor.
- **Warnings:** disturbed runs, imported or migrated runs, runs shown with a later scoring
  version, overridden memory fits, runs with remote members, pairs missing a baseline.

### Run
- While running: progress bar, current case and step, time left, live metrics, pause, resume and
  cancel. A loaded-models panel shows each member's requested and observed placement and its
  memory, from `run.loaded` events, and highlights a mismatch or reload.
- When done: metrics with intervals, per member and per step, machine profile at start and end,
  load samples chart with graphics memory, system memory and swap, memory fit against measured
  use, disturbance flag with the checks that fired and edit, list of scoring versions with a
  selector.

### Compare
- Pick runs from any campaign. Differences from `comparability()` are shown at the top, for
  example a different dataset version or machine.

## Structure

```text
apps/web/src/app/
  core/          api client, event stream service, error handling
  shared/        interval bar, status chip, warning banner, chart wrappers
  features/
    home/
    machine/
    studies/
    patterns/
    dataset/
    campaigns/
    runs/
    compare/
    settings/
  app.routes.ts  lazy-loaded feature routes
```

## State and data

- **API access:** one typed client per resource, built on `HttpClient`, with the Zod schemas
  from `packages/core` to validate responses in development builds.
- **State:** signals in feature-level services. No global store library.
- **Live updates:** one `EventStreamService` wraps `EventSource` on `/api/events` and exposes
  events as signals. Pages that show runs update from these events without reloading.
- **Resync:** on a `resync` event, open pages reload their data.

## Charts

- `ngx-echarts` with ECharts loaded on demand, only on pages with charts.
- Every chart has a table view with the same numbers, for accessibility and copying.
- Chart colours come from the Material theme, in light and dark.

## Accessibility and language

- Material components, keyboard navigation throughout, visible focus, WCAG 2.2 AA contrast.
- English only in v1. Text is written so it can be extracted for translation later.

## Build and serve

- `ng build` writes to `apps/web/dist`. The server serves those files in production.
- `npm run dev` starts the server with file watching and `ng serve` with a proxy to the server.
