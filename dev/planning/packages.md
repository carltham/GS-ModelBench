# Packages

Each package's responsibility and public interface. Signatures are TypeScript and show the
shape. The final code may add fields, but must not change what these do.

## `packages/core`

Domain schemas and pure functions. No I/O.

**Schemas** (Zod, with inferred types): `Study`, `TaskDefinition`, `OutputField`, `DatasetVersion`,
`Case`, `Label`, `RunSettings`, `ModelSetup`, `Member`, `Placement`, `CooperationPattern`,
`PatternStep`, `MemoryFit`, `MachineProfile`, `LoadedModel`, `Campaign`, `Run`, `RunStatus`,
`RunOrigin`, `Call`, `Step`, `CallState`, `ScoringVersion`, `Score`, `RunMetrics`, `PairMetrics`,
`Interval`.

```ts
type CallState = "valid" | "bad-format" | "bad-values" | "error";
type RunStatus = "planned" | "running" | "paused" | "completed" | "cancelled" | "failed";
type RunOrigin =
  | { kind: "local"; startedBy: string }
  | { kind: "imported"; source: string; importedAt: string }
  | { kind: "migrated"; source: string; missing: string[] };

interface OutputField {
  name: string;               // "kind"
  values: string[];           // allowed values
  ordered: boolean;           // true for "difficulty"
  tolerance?: number;         // N for within-N accuracy, ordered fields only
}

interface TaskDefinition {
  taskType: "classification"; // "extraction" and "free-text" later
  instruction: string;
  fields: OutputField[];
}

type Placement =
  | { kind: "graphics" }                       // every layer on the graphics card
  | { kind: "processor" }                      // no layer on the graphics card
  | { kind: "split"; gpuLayers: number }       // this many layers on the graphics card
  | { kind: "remote" };                        // not on this machine

interface Member {
  role: string;                                // "solo", "front", "worker", "draft", "review", ...
  provider: string;                            // provider id from configuration
  model: string;                               // "qwen2.5-coder:7b"
  placement: Placement | null;                 // requested; null only on migrated runs
  threads?: number;                            // processor threads, for processor and split
  settings?: Partial<RunSettings>;             // overrides for this member
}

interface ModelSetup {
  kind: "single" | "pair";
  pattern: { id: string; version: number } | null; // null for single
  members: Member[];                           // one for single, two for pair
}

interface PatternStep {
  id: string;                                  // "draft"
  role: string;                                // the member that runs it
  instruction: string;                         // "$task" inserts the task instruction
  receives: string[];                          // "case" and ids of earlier steps
  output: "answer" | "answer-or-pass" | "text";
  runIf?: { step: string; passed: boolean };   // run only when that step passed the case on, or not
}

interface CooperationPattern {
  id: string;                                  // "draft-review"
  version: number;
  roles: [string, string];
  steps: PatternStep[];                        // the final answer is the last step that ran with an answer
}

interface MemoryFit {
  perMember: { role: string; gpuBytes: number; systemBytes: number; source: "estimate" | "measured" }[];
  freeGpuBytes: number | null;
  freeSystemBytes: number;
  fits: boolean;
  overridden: boolean;
}
```

- `answer` output follows the task's output schema.
- `answer-or-pass` follows the task's output schema plus a boolean field `pass`. `pass: true` means
  the step hands the case on, and its answer fields are ignored. This is how a front model
  decides to answer itself or to pass the case to its worker.
- `text` is free text, for example review notes. It is not scored.

**Functions**

| Function | Purpose |
|---|---|
| `buildPrompt(task, case)` | The exact system and user messages sent for a case by a single setup. |
| `buildStepPrompt(task, step, case, earlier)` | The messages for one pattern step, with the outputs of the earlier steps it receives. |
| `validatePattern(pattern)` | Checks that steps only receive earlier steps, `runIf` points to an `answer-or-pass` step, and at least one step can give the final answer. |
| `parseAnswer(task, raw, output)` | Raw text → `{ state, answer?, pass?, reason? }`. Accepts JSON wrapped in a Markdown code fence. |
| `scoreCall(task, call, referenceLabel)` | One `Score`: the final answer, and each step with an `answer` output, per field `exact` and, for ordered fields, `withinTolerance`. |
| `computeMetrics(task, calls, scores, cases)` | `RunMetrics`, overall, per member and per step, and per label value, difficulty and tag. Includes throughput, steps per call and reloads. |
| `pairMetrics(pair, baselines)` | `PairMetrics`: accuracy gain, latency cost, review effect and co-loading cost against the members' baseline runs. |
| `estimateMemory(variant, contextSize, placement, memory)` | Graphics and system bytes for one member. See [run-execution.md](run-execution.md#memory-fit). |
| `memoryFit(members, free, memory)` | `MemoryFit` for a whole setup against free graphics and system memory. |
| `wilson(successes, n)` | 95% Wilson score interval. |
| `coverage(dataset, targets)` | Case counts per group, groups below target, expected interval width. |
| `labellerAgreement(dataset)` | Agreement rate between labellers, per field. |
| `fingerprint(dataset)` | SHA-256 of the canonical case list, via Web Crypto. |
| `comparability(runA, runB)` | List of differences that make two runs not like-for-like, including machine, placement and remote members. |
| `rescoreEligibility(oldDataset, newDataset)` | Cases kept and cases excluded when re-scoring. |

**Uncertainty:** an accuracy of `p` over a run is given the Wilson interval with `n` = number of
distinct cases, as [`scoring-and-metrics.md`](../architecture/scoring-and-metrics.md) requires.
Successes are `p × n`, rounded.

## `packages/providers`

The only code that talks to model servers.

```ts
interface ModelProvider {
  readonly id: string;                              // from configuration
  readonly remote: boolean;                         // true: not on this machine
  listModels(): Promise<ModelInfo[]>;               // name, file size
  describeModel(name: string): Promise<ModelVariant>; // digest, parameters, quantisation, context max,
                                                    // layers, attention heads, key/value heads, head size
  load(member: Member, settings: RunSettings): Promise<LoadResult>; // load and warm up, kept loaded
  chat(request: ChatRequest, signal: AbortSignal): Promise<ChatResult>; // request carries the member
  unload(model: string): Promise<void>;
  loaded(): Promise<LoadedModel[]>;                 // every model the server holds now
  version(): Promise<string | null>;
}

interface LoadedModel {
  model: string;
  totalBytes: number;
  gpuBytes: number;                                 // observed placement follows from these two
  contextSize: number | null;
  expiresAt: string | null;
}

interface ChatResult {
  raw: string;
  totalMs: number;
  firstTokenMs: number | null;
  loadMs: number | null;                            // time the server spent loading the model first
  promptTokens: number | null;
  promptMs: number | null;
  outputTokens: number | null;
  outputMs: number | null;
  error?: { kind: "timeout" | "http" | "network"; message: string };
}
```

- **Ollama adapter:** `/api/tags`, `/api/show`, `/api/chat` with `stream: true` (to measure time
  to first token), `/api/ps`, `/api/version`.
  - Placement is the `num_gpu` option: `999` for `graphics`, `0` for `processor`, `gpuLayers` for
    `split`. Threads are `num_thread`.
  - Every request for a member sends the same options as its `load`, so the server never reloads
    the model because the options changed.
  - `load` and every `chat` during a run send `keep_alive: -1`. `unload` sends `keep_alive: 0`.
  - `loadMs`, `promptMs` and `outputMs` come from `load_duration`, `prompt_eval_duration` and
    `eval_duration` in the last streamed chunk.
  - `loaded()` reads `/api/ps`: `size` is `totalBytes`, `size_vram` is `gpuBytes`.
  - `describeModel` reads layers and head sizes from `model_info` in `/api/show`.
- **OpenAI-compatible adapter:** `/v1/models` and `/v1/chat/completions` with streaming and
  `response_format: { type: "json_object" }`. Serves local servers (llama.cpp server, vLLM, LM
  Studio) and remote services, such as Abacus RouteLLM, as `remote` providers. `load` only warms
  up. `loaded()` returns `[]`. `version` returns `null`. Layer and memory fields are `null`, so a
  local member on it can only use `source: "measured"` fits.
- Timing is measured in the adapter with `performance.now()`, from sending the request to the
  last streamed chunk.
- `chat` never throws for timeouts or server errors. They come back in `error`.

## `packages/profiler`

```ts
interface Profiler {
  snapshot(providers: ModelProvider[]): Promise<MachineSnapshot>; // hardware, free memory, loaded models
  free(): Promise<{ gpuBytes: number | null; systemBytes: number }>;
  sampleLoad(providers: ModelProvider[]): Promise<LoadSample>;
    // processor load, system memory and swap used, graphics card use, memory and temperature,
    // loaded models
  detectDisturbance(samples: LoadSample[], start: MachineSnapshot, members: Member[]): Disturbance[];
}
```

- Processor and operating system: Node.js `os`. Physical cores from `/proc/cpuinfo` (distinct
  `physical id` and `core id` pairs) on Linux, `null` elsewhere.
- System memory and swap: `/proc/meminfo` (`MemTotal`, `MemAvailable`, `SwapTotal`, `SwapFree`) on
  Linux. Elsewhere `os.totalmem()` and `os.freemem()`, with swap `null`.
- Graphics card: `nvidia-smi --query-gpu=name,memory.total,memory.used,utilization.gpu,temperature.gpu,pcie.link.gen.current,pcie.link.width.current --format=csv,noheader,nounits`.
  If it is missing or fails, graphics card fields are `null`.
- Loaded models and their observed placement: `provider.loaded()` for each local provider.
- Observed placement: `gpuBytes = 0` is `processor`, `gpuBytes = totalBytes` is `graphics`,
  anything between is `split`. It matches the request when the kind is the same.
- Disturbance checks and thresholds are in [run-execution.md](run-execution.md#disturbance-detection)
  and [configuration.md](configuration.md).

## `packages/cooperation`

Runs one case through a model setup.

```ts
interface Cooperation {
  runCase(
    setup: ModelSetup,
    pattern: CooperationPattern | null,
    task: TaskDefinition,
    item: Case,
    providers: Map<string, ModelProvider>,
    signal: AbortSignal,
  ): Promise<{ steps: Step[]; final: ParsedAnswer; totalMs: number }>;
}
```

- A single setup runs as one step with `buildPrompt`.
- A pair runs its pattern's steps in order. A step whose `runIf` doesn't hold is recorded with
  `skipped: true` and no request.
- An `error` in any step ends the call with state `error`. Later steps are recorded as skipped.
- The call time limit covers the whole call. Each step gets what is left of it.
- Patterns are data in `study.json`. A new pattern needs no code. A new step `output` kind needs
  code in `packages/core`.
- Templates for the three patterns in
  [`domain-model.md`](../architecture/domain-model.md#cooperation-pattern) ship with the package,
  so a study can start from them.

## `packages/store`

```ts
interface ResultStore {
  listStudies(): Promise<StudySummary[]>;
  getStudy(id: string): Promise<Study>;
  saveStudy(study: Study): Promise<Study>;                 // new study version if the task changed
  listDatasetVersions(studyId: string): Promise<DatasetVersionSummary[]>;
  getDataset(studyId: string, version: number): Promise<DatasetVersion>;
  getDraft(studyId: string): Promise<DatasetDraft>;
  saveDraft(studyId: string, draft: DatasetDraft): Promise<void>;
  freezeDraft(studyId: string): Promise<DatasetVersion>;
  createCampaign(c: NewCampaign): Promise<Campaign>;
  getCampaign(id: CampaignRef): Promise<Campaign>;
  createRun(r: NewRun): Promise<Run>;
  updateRun(r: Run): Promise<void>;
  appendCall(run: RunRef, call: Call): Promise<void>;
  readCalls(run: RunRef): AsyncIterable<Call>;
  saveScoringVersion(run: RunRef, s: ScoringVersion): Promise<void>;
  deleteRun(run: RunRef, confirmation: string): Promise<void>; // confirmation must equal the run id
  exportRun(run: RunRef): Promise<Buffer>;                   // a .zip file
  importRun(archive: Buffer): Promise<Run>;                  // origin becomes "imported"
}
```

- `FileStore` is the only implementation. The format is in [data-format.md](data-format.md).
- `migrateLegacy(path)` converts the original `classifications-*.json` files. See
  [roadmap.md](roadmap.md#migration).

## `packages/runner`

```ts
interface Runner {
  fit(setups: ModelSetup[], settings: RunSettings): Promise<MemoryFit[]>; // no model is loaded
  plan(request: CampaignRequest): Promise<CampaignPlan>;   // runs, baselines, fits, calls, duration
  enqueue(plan: CampaignPlan): Promise<Campaign>;
  pause(run: RunRef): void;
  resume(run: RunRef): void;
  cancel(run: RunRef): void;
  rescore(run: RunRef, datasetVersion: number): Promise<ScoringVersion>;
  readonly events: EventEmitter<RunnerEvents>;              // see run-execution.md
}
```

Details in [run-execution.md](run-execution.md).

## `packages/report`

| Function | Output |
|---|---|
| `campaignReport(campaign, runs)` | Markdown: settings, metrics table with intervals, breakdowns, chart links, conclusion. |
| `charts(campaign, runs)` | SVG files: metrics per setup, accuracy against latency, confusion matrices, each pair against its members, latency and throughput per placement, co-loading cost. |

Reports are written to `campaigns/<campaign>/report/`. Each report names its source runs, their
scoring versions and the run dates.

## `packages/testing`

- `startStubProvider(script)`: an HTTP server that speaks the Ollama API and the OpenAI-compatible
  API. It answers from a script of answers and delays, so tests are deterministic. It keeps a
  list of loaded models with sizes and `num_gpu`, reports them on `/api/ps`, and can be scripted
  to evict a model or spill it to the processor, to test placement and reload detection.
- Fixture `/proc/meminfo`, `/proc/cpuinfo` and `nvidia-smi` outputs for the profiler.
- Fixture studies, datasets and runs.
