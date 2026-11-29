# Workflows

The main things a user does, step by step. The **Uses** column names the component from
[components.md](components.md) that carries out each step.

## 1. Create a study

| # | Step | Uses |
|---|---|---|
| 1 | Name the study and describe the task in one sentence. | `Study catalogue` |
| 2 | Choose the task type, for example classification. | `Study catalogue` |
| 3 | Write the instruction the model receives. | `Study catalogue` |
| 4 | Define the output schema: the fields, the allowed values for each, and the tolerance N for ordered fields. | `Study catalogue` |
| 5 | Set the default run settings and the model setups of interest. | `Study catalogue`, `Model provider gateway` |
| 6 | Optionally define cooperation patterns: the steps, which member runs each, and the instruction for each. | `Study catalogue`, `Cooperation` |
| 7 | Set the coverage targets, for example a minimum number of cases per label value. | `Dataset management` |

## 2. Build the dataset

| # | Step | Uses |
|---|---|---|
| 1 | Add cases by hand, or import them, including inputs from records of real use. | `Dataset management` |
| 2 | Label each case. The primary labeller's label becomes the reference label. Optionally a second labeller labels the cases without seeing the first labels. | `Dataset management` |
| 3 | Review the coverage check. Fill gaps until every group meets its target. | `Dataset management` |
| 4 | Review cases where labellers disagree. Confirm or fix the reference label, tag the case as ambiguous, or remove it. | `Dataset management` |
| 5 | Freeze the dataset as a version. | `Dataset management`, `Result store` |

## 3. Plan and start a campaign

| # | Step | Uses |
|---|---|---|
| 1 | Pick a study version and a dataset version. | `Study catalogue`, `Dataset management` |
| 2 | Pick the model setups: single models, pairs with a cooperation pattern, or both. | `Run orchestration`, `Study catalogue`, `Model provider gateway` |
| 3 | Pick a placement for each member, and optionally the settings to vary, for example context sizes or placements. | `Run orchestration` |
| 4 | Review the memory fit of every setup against free graphics and system memory. Drop or change setups that don't fit. | `Run orchestration`, `Machine profiler` |
| 5 | Review the plan: number of runs, including the baseline runs added for pair members, number of calls and estimated duration. | `Run orchestration` |
| 6 | Start the campaign. Runs are queued with status `planned` and run one setup at a time. | `Run orchestration`, `Model provider gateway`, `Machine profiler` |

## 4. Find which pairs fit the machine

| # | Step | Uses |
|---|---|---|
| 1 | List the installed models and their sizes. | `Model provider gateway` |
| 2 | Pick candidate pairs and the placements to try: both on the graphics card, one on the graphics card and one on the processor, or a model split between the two. | `Run orchestration` |
| 3 | See the memory fit for each pair and placement at each context size. | `Run orchestration`, `Machine profiler` |
| 4 | Run a short campaign with the pairs that fit, to measure actual memory use, latency and throughput in each placement. | `Run orchestration`, `Cooperation` |
| 5 | Compare estimated with measured memory use, and placements with each other. | `Analysis and comparison` |

## 5. Watch a run

| # | Step | Uses |
|---|---|---|
| 1 | See live progress: current setup, current case and step, calls done and time left. | `Run orchestration` |
| 2 | See metrics update as calls complete. | `Scoring`, `Result store` |
| 3 | Pause, resume or cancel. Results gathered so far are kept. | `Run orchestration`, `Result store` |
| 4 | See where each member is loaded and how much memory it uses. Get a warning when a placement changes or a member is reloaded. | `Machine profiler` |
| 5 | Set or clear the disturbance flag, with a note, if speed was affected. | `Machine profiler` |

```mermaid
stateDiagram-v2
  [*] --> planned
  planned --> running
  running --> paused
  paused --> running
  running --> completed
  running --> failed
  running --> cancelled
  paused --> cancelled
  failed --> running : resume
  cancelled --> running : resume
  completed --> [*]
```

## 6. Analyse and compare

| # | Step | Uses |
|---|---|---|
| 1 | Open a campaign and see every setup's metrics, with uncertainty ranges. | `Analysis and comparison` |
| 2 | Plot accuracy against latency to see the trade-off. | `Analysis and comparison` |
| 3 | Compare each pair with its members alone: accuracy gain, latency cost and co-loading cost. | `Analysis and comparison` |
| 4 | Compare placements: latency and throughput of the same model on the graphics card, on the processor and split. | `Analysis and comparison` |
| 5 | Break results down per member, step, label value, difficulty and tag. | `Analysis and comparison` |
| 6 | Drill into a weak spot, down to individual calls, steps and raw answers. | `Analysis and comparison`, `Result store` |
| 7 | Compare with runs from other campaigns, settings or machines, with warnings where runs are not like-for-like. | `Analysis and comparison` |

## 7. Correct and re-score

| # | Step | Uses |
|---|---|---|
| 1 | While analysing, find a case whose label is wrong. | `Analysis and comparison` |
| 2 | Correct the reference label. This creates a new dataset version. | `Dataset management` |
| 3 | Re-score existing runs against the new version without calling the models again. Cases whose input changed are excluded. | `Scoring` |
| 4 | The runs stay in their campaigns and are shown with the new scoring version. The old scoring versions stay available. | `Result store`, `Analysis and comparison` |

## 8. Report and share

| # | Step | Uses |
|---|---|---|
| 1 | Generate a report for a campaign or a selection of runs. | `Reporting` |
| 2 | Add a written conclusion. | `Reporting` |
| 3 | Export runs to share with others. Import runs others made on their own machines. | `Result store` |
