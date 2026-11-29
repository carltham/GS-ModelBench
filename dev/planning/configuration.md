# Configuration

Settings are read from `modelbench.config.json` in the working directory. Environment variables
override the file. Command line options override both.

## File

```json
{
  "dataRoot": "studies",
  "server": { "host": "127.0.0.1", "port": 4300 },
  "providers": [
    { "id": "local-ollama", "type": "ollama", "url": "http://localhost:11434" },
    { "id": "abacus-routellm", "type": "openai-compatible", "url": "https://routellm.abacus.ai/v1", "apiKeyEnv": "ABACUSAI_GS_EBS_BRAIN_KEY", "remote": true }
  ],
  "runner": {
    "maxConsecutiveErrors": 5,
    "loadSampleIntervalS": 60,
    "defaultCallEstimateMs": 3000,
    "defaultThreads": null
  },
  "memory": {
    "gpuHeadroomMiB": 512,
    "systemHeadroomGiB": 4,
    "computeBufferMiB": 512,
    "kvCacheBytesPerElement": 2
  },
  "disturbance": {
    "gpuTemperatureC": 80,
    "gpuBusyPct": 20,
    "cpuLoadPctOfCores": 50,
    "reloadMs": 500,
    "swapGrowthMiB": 256
  },
  "user": "maintainer"
}
```

- If the file is missing, these defaults apply, without the `abacus-routellm` provider.
- `user` is recorded as `startedBy` on local runs and as the labeller name when labelling. The
  default is the operating system user name.
- Provider `type` is `ollama` or `openai-compatible`. An `openai-compatible` provider can have
  `apiKeyEnv`, the name of an environment variable holding its key. Keys are never written to
  the config file or to results.
- `remote: true` marks a provider outside this machine. Its members have placement `remote`, count
  as zero in the memory fit, and their latency carries the remote warning. Calls to a remote
  provider can cost money. The plan shows how many requests go to each remote provider.
- `runner.defaultThreads` is the processor thread count for members on the processor or split,
  when the member sets none. `null` leaves it to the model server. On the reference machine, 12,
  one per physical core, is the value to compare against the server's default.
- `memory.kvCacheBytesPerElement` must match the model server's cache type: `2` for `f16`, `1` for
  `q8_0`, `0.5` for `q4_0`.

## Model server requirements

Pairs need an Ollama server that keeps both models loaded, set in the server's own environment:

| Variable | Value | Why |
|---|---|---|
| `OLLAMA_MAX_LOADED_MODELS` | `2` or more | Both members stay loaded. A run checks this at start and fails with this variable named if a member is missing. |
| `OLLAMA_NUM_PARALLEL` | `1` | Each extra parallel slot adds a full key-value cache, which the memory fit doesn't count. |
| `OLLAMA_FLASH_ATTENTION` and `OLLAMA_KV_CACHE_TYPE` | optional | A smaller cache type fits larger pairs. Set `memory.kvCacheBytesPerElement` to match. |

The runner can't read the server's environment. A run records the values the user states in
`modelServerNotes` in the plan, so the conditions stay visible in results.

## Environment variables

| Variable | Overrides |
|---|---|
| `MODELBENCH_DATA_ROOT` | `dataRoot` |
| `MODELBENCH_HOST` | `server.host` |
| `MODELBENCH_PORT` | `server.port` |
| `MODELBENCH_OLLAMA_URL` | `url` of the first `ollama` provider |
| `MODELBENCH_THREADS` | `runner.defaultThreads` |
| `MODELBENCH_USER` | `user` |
