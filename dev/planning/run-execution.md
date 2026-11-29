# Run execution

How `packages/runner` plans, executes and scores runs, with `packages/cooperation` for each case.

## Planning

1. Input: study, dataset version, model setups, and settings values to vary. Each setting can
   take several values, for example context sizes `[2048, 4096]`. A member's placement can also
   take several values, for example `graphics`, `processor` and `split:24`.
2. Expand into runs: setups × placements × combinations of varied settings.
3. **Baselines:** for each member of each pair, add a single run of that model with the same
   settings and placement, unless the campaign already has one. Baselines are marked as such in
   the plan.
4. **Memory fit:** compute `memoryFit` for each run against the profiler's free memory now (see
   [Memory fit](#memory-fit)). Runs that don't fit are listed apart. They are dropped from the
   plan unless the user overrides them one by one.
5. Calls per run: cases × repeats. Requests per call: the pattern's steps that can run.
6. Estimated duration per run: the median `totalMs` of the latest completed run with the same
   setup, placements, context size and machine, times the number of calls. Without such a run,
   the sum over steps of each member's median step time from its latest run in the same
   placement. Without any history: 3 s per request. Plus 30 s of loading per member. The estimate
   is shown as an estimate.
7. The plan is shown before anything starts. Nothing is written until it is confirmed.

## Queue

- One queue per server process, in memory, backed by run statuses on disk.
- Runs are executed one at a time, in the order they were queued. Baselines are queued before
  the pairs that use them.
- On start-up, the runner rebuilds the queue from runs with status `planned`. Runs found as
  `running` were interrupted by a crash or shutdown. They are set to `paused` with the note
  `interrupted`, and the user resumes them.

## Executing a run

```mermaid
sequenceDiagram
  participant R as Runner
  participant P as Profiler
  participant C as Cooperation
  participant M as Provider
  participant S as Store
  R->>S: status running
  R->>M: unload all models
  R->>P: free memory, memory fit check
  loop each member
    R->>M: load with placement, warm up
  end
  R->>P: snapshot (start), check placements
  loop repeat 1..repeats, then case 1..cases
    R->>C: run case
    C->>M: chat, one request per step
    M-->>C: raw answers, timings
    C-->>R: steps, final answer
    R->>R: parse and score
    R->>S: append call
    R->>P: check loaded models
    R-->>R: emit progress
  end
  R->>P: snapshot (end), disturbance check
  R->>S: scoring version 1, status completed
  R->>M: unload all members
```

- **Clean start:** before loading, every model on the run's local providers is unloaded, so
  nothing from earlier work shares the memory. Models the user loaded by hand are unloaded too;
  the plan says so.
- **Fit check again:** free memory is read again after the unload. If the run no longer fits and
  was not overridden, it fails before any call.
- **Loading:** members are loaded in order, the member on the graphics card first, so a member on
  the processor can't take graphics memory that the other one needs. Each is warmed up with one
  request using the first case. Warm-ups are not stored as calls and not counted.
- **Placement check at start:** after both members are loaded, `loaded()` must list every local
  member, each with an observed placement that matches the request. If a member is missing, the
  server keeps fewer models loaded than the setup needs: the run fails with a message naming
  `OLLAMA_MAX_LOADED_MODELS` (see [configuration.md](configuration.md#model-server-requirements)).
  A placement mismatch sets the disturbance flag, and the run goes on.
- **Order:** all cases in repeat 1, then all cases in repeat 2, and so on. A run stopped early
  then has every case at least once.
- **Check after each call:** `loaded()` is read after every call. A member that is missing, or
  whose observed placement changed, is recorded on the call and fires the matching disturbance
  check. A step with `loadMs` above the reload threshold is recorded as a reload.
- **Pause and cancel** take effect between calls. The call in progress finishes and is stored.
  Members stay loaded while paused, so resuming doesn't reload them.
- **Resume** after a crash or a server restart reloads every member and repeats the start-up
  checks, then continues from the next call after the last one stored.
- **Load sampling:** every 60 s while the run is active, stored in `run.json`.
- **Unload** every member after each run, so the next run starts with free memory.

## Memory fit

`estimateMemory` in `packages/core` estimates each local member's memory. Settings named here
are in [configuration.md](configuration.md).

| Part | Size |
|---|---|
| Weights | The model file size from `listModels`. |
| Key-value cache | 2 × layers × context size × key/value heads × head size × `memory.kvCacheBytesPerElement`. |
| Compute buffer | `memory.computeBufferMiB` for each member that has layers on the graphics card. |

- **Placement:** `graphics` puts everything on the graphics card. `processor` puts everything in
  system memory. `split` puts the share `gpuLayers / layers` of weights and cache on the
  graphics card, plus the compute buffer, and the rest in system memory.
- **Measured values first:** when the store has a completed run with the same model variant,
  context size and placement on this machine, the `totalBytes` and `gpuBytes` observed in that
  run are used instead of the estimate, with `source: "measured"`.
- **Fits** when the graphics bytes of all members together are at most free graphics memory minus
  `memory.gpuHeadroomMiB`, and the system bytes are at most free system memory minus
  `memory.systemHeadroomGiB`. Free memory is measured after unloading every model.
- **Remote members** count as zero on this machine.
- The fit, its inputs and the result are stored in `run.json`. After the run, analysis shows the
  estimate next to the measured memory.

## Failure

- A call that times out or gets a server error in any step is stored with state `error`, and the
  run goes on.
- After 5 calls in a row with state `error`, the run is set to `failed`. Resuming it retries from
  the first failed call of that streak and replaces nothing. The failed calls stay in the file,
  and new attempts are added with the same `caseId` and `repeat`. Scoring uses the latest attempt.
- If a member's model isn't available on its provider at start, the run fails at once, before
  any call.
- A step that the pattern skips is not an error.

## Scoring

- Each call is parsed and scored as it arrives, so progress shows live metrics. The final answer
  is scored, and so is every step with an `answer` output.
- When the run completes, `scores-1.json` is written against the campaign's dataset version.
- Pair metrics against the baselines are computed when the pair and all its baselines have a
  scoring version against the same dataset version. They are not stored. They are computed when
  shown, so they follow re-scoring.
- **Re-scoring** against dataset version `N`:
  1. `rescoreEligibility(campaignDataset, datasetN)` gives the kept and excluded cases.
     A case is kept if its `id` and `input` are unchanged.
  2. Kept calls are scored against the new reference labels.
  3. A new `scores-<next>.json` is written, and `displayScoringVersion` in `run.json` is set to it.
  4. Re-scoring never calls a model.

## Disturbance detection

The profiler flags a run when any of these hold. Thresholds are configurable:

| Check | When | Default threshold |
|---|---|---|
| Graphics card temperature | Before the warm-up | ≥ 80 °C |
| Graphics card already busy | Before the warm-up | utilisation ≥ 20% |
| Processor load from other work | Any 60 s sample | 1-minute load average ≥ 50% of cores, excluding the model server process |
| Placement differs from request | Start, and after each call | any member whose observed placement kind differs from the requested one |
| Member reloaded | After each call | a member missing from `loaded()`, or a step with `loadMs` ≥ 500 ms |
| System memory low | Any 60 s sample | available memory below `memory.systemHeadroomGiB` |
| Swap in use | Any 60 s sample | swap used grew by ≥ 256 MiB since the start |

The flag records which checks fired and on which calls. The user can clear it or set it by hand,
with a note.

## Events

The runner emits these. The server forwards them as Server-Sent Events.

| Event | Payload |
|---|---|
| `queue.changed` | Run ids in queue order. |
| `run.status` | Run id, new status, note. |
| `run.progress` | Run id, calls done, calls total, estimated time left, live metrics. |
| `run.call` | Run id, sequence number, case id, state, total ms, per step: role, ms, skipped. |
| `run.loaded` | Run id, loaded models with requested and observed placement, graphics and system memory used. |
| `run.disturbance` | Run id, check that fired. |
