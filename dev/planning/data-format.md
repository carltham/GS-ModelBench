# Data format

All data lives under one data root. The default is `studies/` in the repository (see
[configuration.md](configuration.md)). Every file is UTF-8 and validated against its Zod schema
from `packages/core`, both when read and when written.

Every JSON file has a top-level `"formatVersion"`, and every line in `calls.jsonl` has `"fv"`.
They are left out of the examples below. See [open-source.md](open-source.md#versioning).

## Folder layout

```text
<data root>/
  .lock                                    held by the process that writes
  <study-id>/
    study.json                             study versions and settings
    dataset/
      draft.json                           cases being edited, not yet frozen
      v1.json, v2.json, ...                frozen dataset versions, never changed
    campaigns/
      <campaign-id>/
        campaign.json                      study version, dataset version, conclusion
        report/                            generated Markdown and SVG
        runs/
          <run-id>/
            run.json                       settings, model setup, memory fit, machine profile, status, origin
            calls.jsonl                    one call per line, with its steps, append only
            scores-1.json, scores-2.json   scoring versions, never changed
```

## Ids

| Thing | Format | Example |
|---|---|---|
| Study | lowercase slug, chosen at creation | `classifier-evaluation` |
| Study version | integer from 1 | `3` |
| Dataset version | integer from 1 | `2` |
| Case | slug, unique in the study, never reused | `trans-3` |
| Campaign | `<yyyy-mm-dd>-<slug>` | `2026-11-20-context-sizes` |
| Run, single setup | `<model-slug>-<yyyymmddThhmmssZ>-<4 hex>` | `qwen3.5-4b-20261120T101500Z-a3f9` |
| Run, pair | `<pattern>-<model-slug>+<model-slug>-<yyyymmddThhmmssZ>-<4 hex>`, members in role order | `draft-review-qwen2.5-coder-3b+qwen3-14b-20261201T090000Z-1c07` |
| Cooperation pattern | lowercase slug, unique in the study | `draft-review` |
| Scoring version | integer from 1, per run | `2` |
| Call | sequence number from 1, per run | `57` |

## Files

### `study.json`
```json
{
  "id": "classifier-evaluation",
  "name": "Classify a chat request by kind and difficulty",
  "versions": [
    {
      "version": 1,
      "createdAt": "2026-11-20T09:00:00Z",
      "task": {
        "taskType": "classification",
        "instruction": "Classify the user's request. Reply with JSON only, ...",
        "fields": [
          { "name": "kind", "values": ["chat", "translation", "summarisation", "extraction", "code", "reasoning"], "ordered": false },
          { "name": "difficulty", "values": ["simple", "moderate", "complex"], "ordered": true, "tolerance": 1 }
        ]
      }
    }
  ],
  "defaults": { "settings": { "temperature": 0, "maxOutputTokens": 60, "contextSize": 4096, "reasoning": false, "structuredOutput": true, "repeats": 3, "timeoutMs": 120000, "warmUp": true } },
  "patterns": [
    {
      "id": "draft-review",
      "version": 1,
      "roles": ["draft", "review"],
      "steps": [
        { "id": "draft", "role": "draft", "instruction": "$task", "receives": ["case"], "output": "answer" },
        { "id": "review", "role": "review", "instruction": "Check the draft classification of the request. Reply with the corrected JSON only.", "receives": ["case", "draft"], "output": "answer" }
      ]
    }
  ],
  "setupsOfInterest": [
    { "kind": "single", "pattern": null, "members": [{ "role": "solo", "provider": "local-ollama", "model": "qwen2.5-coder:7b", "placement": { "kind": "graphics" } }] },
    { "kind": "pair", "pattern": { "id": "draft-review", "version": 1 }, "members": [
      { "role": "draft", "provider": "local-ollama", "model": "qwen2.5-coder:3b", "placement": { "kind": "graphics" } },
      { "role": "review", "provider": "local-ollama", "model": "qwen3:14b", "placement": { "kind": "split", "gpuLayers": 24 }, "threads": 12 }
    ] }
  ],
  "coverageTargets": { "perValue": { "kind": 20 }, "perValueAndField": { "kind×difficulty": 6 } }
}
```
Changing `task` adds a study version. Changing a pattern's steps adds a pattern version, and runs
record the pattern version they used. Changing `defaults`, `setupsOfInterest` or
`coverageTargets` adds no version.

### `dataset/v<N>.json`
```json
{
  "version": 2,
  "frozenAt": "2026-11-21T14:00:00Z",
  "studyVersion": 1,
  "fingerprint": "sha256:9c1e...",
  "primaryLabeller": "maintainer",
  "cases": [
    {
      "id": "trans-3",
      "input": "Translate this legal clause into German ...",
      "tags": ["synthetic"],
      "source": "hand",
      "labels": [
        { "labeller": "maintainer", "values": { "kind": "translation", "difficulty": "complex" } },
        { "labeller": "second", "values": { "kind": "translation", "difficulty": "moderate" } }
      ],
      "reference": { "kind": "translation", "difficulty": "complex" }
    }
  ]
}
```
- `reference` is the primary labeller's label, or the label the user confirmed when labellers
  disagreed.
- The fingerprint covers `id`, `input` and `reference` of every case, sorted by `id`, serialised
  as canonical JSON. Tags and extra labels don't change it.

### `campaign.json`
```json
{
  "id": "2026-11-20-context-sizes",
  "studyId": "classifier-evaluation",
  "studyVersion": 1,
  "datasetVersion": 2,
  "createdAt": "2026-11-20T10:00:00Z",
  "description": "Nine models at four context sizes",
  "runIds": ["qwen2.5-coder-3b-20261201T083000Z-77ab", "qwen3-14b-20261201T084500Z-0e2d", "draft-review-qwen2.5-coder-3b+qwen3-14b-20261201T090000Z-1c07"],
  "baselines": {
    "draft-review-qwen2.5-coder-3b+qwen3-14b-20261201T090000Z-1c07": {
      "draft": "qwen2.5-coder-3b-20261201T083000Z-77ab",
      "review": "qwen3-14b-20261201T084500Z-0e2d"
    }
  },
  "conclusion": { "text": "…Markdown…", "writtenAt": "2026-11-21T08:00:00Z" }
}
```

### `run.json`
```json
{
  "id": "draft-review-qwen2.5-coder-3b+qwen3-14b-20261201T090000Z-1c07",
  "campaignId": "2026-12-01-pairs-placement",
  "baselineFor": null,
  "setup": {
    "kind": "pair",
    "pattern": { "id": "draft-review", "version": 1, "steps": [ ] },
    "members": [
      { "role": "draft", "provider": "local-ollama", "remote": false,
        "model": { "name": "qwen2.5-coder:3b", "digest": "sha256:…", "parameters": "3.1B", "quantisation": "Q4_K_M", "layers": 36 },
        "placement": { "kind": "graphics" }, "threads": null, "settings": { } },
      { "role": "review", "provider": "local-ollama", "remote": false,
        "model": { "name": "qwen3:14b", "digest": "sha256:…", "parameters": "14.8B", "quantisation": "Q4_K_M", "layers": 40 },
        "placement": { "kind": "split", "gpuLayers": 24 }, "threads": 12, "settings": { } }
    ]
  },
  "settings": { "temperature": 0, "maxOutputTokens": 60, "contextSize": 4096, "reasoning": false, "structuredOutput": true, "repeats": 3, "timeoutMs": 120000, "warmUp": true },
  "memoryFit": {
    "perMember": [
      { "role": "draft", "gpuBytes": 2600000000, "systemBytes": 0, "source": "estimate" },
      { "role": "review", "gpuBytes": 6900000000, "systemBytes": 3900000000, "source": "estimate" }
    ],
    "freeGpuBytes": 12400000000, "freeSystemBytes": 60100000000, "fits": true, "overridden": false
  },
  "modelServerNotes": "OLLAMA_MAX_LOADED_MODELS=2, OLLAMA_NUM_PARALLEL=1",
  "status": "completed",
  "statusHistory": [{ "status": "running", "at": "2026-11-20T10:15:00Z" }],
  "origin": { "kind": "local", "startedBy": "maintainer" },
  "machine": {
    "start": {
      "host": "precision-7810",
      "processor": { "model": "Intel Xeon E5-2680 v3", "cores": 12, "threads": 24 },
      "memory": { "totalBytes": 67000000000, "availableBytes": 60100000000, "swapUsedBytes": 0 },
      "gpu": { "name": "NVIDIA GeForce RTX 3060", "memoryTotalBytes": 12884901888, "memoryUsedBytes": 9800000000, "pcie": "3.0 x16", "temperatureC": 41 },
      "servers": [{ "provider": "local-ollama", "version": "0.12.0" }],
      "loaded": [
        { "role": "draft", "model": "qwen2.5-coder:3b", "totalBytes": 2550000000, "gpuBytes": 2550000000, "observed": "graphics" },
        { "role": "review", "model": "qwen3:14b", "totalBytes": 10700000000, "gpuBytes": 6800000000, "observed": "split" }
      ]
    },
    "end": { },
    "samples": [ ]
  },
  "disturbance": { "flagged": false, "by": null, "note": null, "checks": [ ] },
  "progress": { "callsDone": 72, "callsTotal": 72 },
  "displayScoringVersion": 1
}
```
- A single setup has one member with role `solo` and `pattern: null`.
- `setup.pattern.steps` is a copy of the pattern's steps, so the run stays readable if the study
  changes later.
- A baseline run has `baselineFor` set to the campaign id that added it. Baselines are ordinary
  single runs and can be compared like any other.
- `end` has the same shape as `start`. `samples` hold processor load, available memory, swap
  used, graphics card use, memory and temperature, and the loaded models, every 60 s.

`run.json` is the only run file that changes after creation. It is rewritten atomically: write
to `run.json.tmp`, then rename.

### `calls.jsonl`
One JSON object per line, in the order the calls were made. Shown here over several lines:
```json
{"seq":1,"caseId":"chat-1","repeat":1,"sentAt":"2026-12-01T09:02:04.120Z",
 "state":"valid","answer":{"kind":"chat","difficulty":"simple"},"totalMs":3410.2,"error":null,
 "loadedCheck":{"ok":true,"changes":[]},
 "steps":[
  {"id":"draft","role":"draft","skipped":false,"messages":[{"role":"system","content":"…"},{"role":"user","content":"Hi! How are you today?"}],
   "raw":"{\"kind\":\"chat\",\"difficulty\":\"moderate\"}","state":"valid","answer":{"kind":"chat","difficulty":"moderate"},
   "totalMs":640.3,"firstTokenMs":512.9,"loadMs":0.4,"promptTokens":112,"promptMs":95.1,"outputTokens":14,"outputMs":118.7,"error":null},
  {"id":"review","role":"review","skipped":false,"messages":[ ],
   "raw":"{\"kind\":\"chat\",\"difficulty\":\"simple\"}","state":"valid","answer":{"kind":"chat","difficulty":"simple"},
   "totalMs":2769.9,"firstTokenMs":2301.4,"loadMs":0.5,"promptTokens":168,"promptMs":1630.0,"outputTokens":14,"outputMs":452.2,"error":null}
 ]}
```
- `totalMs` is end to end, from the first step's request to the final answer.
- `state` and `answer` are the final answer's. Each step has its own `state` for its own output.
- A single setup's call has one step with role `solo`.
- `loadedCheck` records what the check after the call found: a member missing or a placement
  that changed.
Lines are only appended, each followed by `fsync`. On reading, a last line that is cut off by a
crash is ignored and logged.

### `scores-<N>.json`
```json
{
  "version": 2,
  "createdAt": "2026-11-22T09:00:00Z",
  "datasetVersion": 3,
  "excludedCases": [{ "caseId": "sum-2", "reason": "input-changed" }],
  "scores": [{ "seq": 1, "fields": { "kind": { "exact": true }, "difficulty": { "exact": true, "withinTolerance": true } },
               "steps": { "draft": { "kind": { "exact": true }, "difficulty": { "exact": false, "withinTolerance": true } } } }],
  "metrics": { }
}
```

## Locking

- The process that writes takes `<data root>/.lock`, containing its process id and start time.
- The server holds the lock while it runs. The CLI takes it for commands that write, and refuses
  with a clear message if the server holds it. Read-only CLI commands don't need it.
- A lock whose process no longer exists is taken over, with a warning.

## Export and import

- An export is a `.zip` with `run.json`, `calls.jsonl`, all `scores-*.json`, the
  `campaign.json` it belongs to and the dataset version it used. Exporting a pair also exports
  its baseline runs, so the comparison works after import.
- Import creates the study, dataset version and campaign if they don't exist. If a dataset
  version with the same number but a different fingerprint exists, the imported dataset is stored
  as the next free version, and the import says so.
- Imported runs get origin `imported`, with the file name and import date.
