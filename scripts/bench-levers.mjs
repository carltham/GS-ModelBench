// Measures latency levers for one Ollama model: context size, output cap, server flags, GPU temperature.
// Re-implements the method in classifier-evaluation/classifier-evaluation-results/optimisation-levers-2026-11-14.md.
//
// Each leg = one server × one num_ctx × one num_predict:
//   1. unload the model (keep_alive: 0), record GPU temperature and SM clock
//   2. one load call, timed as "load ms" and not counted
//   3. --calls timed calls with the same fixed classification prompt
//   4. read VRAM and GPU share from /api/ps, record GPU temperature again
// --rounds repeats the whole matrix, alternating servers (A1 B1 A2 B2 ...), for paired A/B comparisons.
//
// Server flags such as flash attention can't be set per request. Start a second server for the B arm:
//   OLLAMA_HOST=127.0.0.1:11435 OLLAMA_FLASH_ATTENTION=1 OLLAMA_KV_CACHE_TYPE=q8_0 ollama serve
// then pass --hosts http://127.0.0.1:11434,http://127.0.0.1:11435
//
// Usage: node scripts/bench-levers.mjs [--model qwen3.5:4b] [--hosts url,url] [--num-ctx 2048,4096,8192,16384]
//          [--num-predict 60] [--calls 20] [--rounds 1] [--case chat-1] [--cool-to 70] [--dry-run]
// Writes classifier-evaluation/classifier-evaluation-results/levers-<start time>.json. No dependencies.
// Don't run it while an evaluation is running: both share the GPU and distort each other's latency.
import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const study = join(dirname(fileURLToPath(import.meta.url)), "..", "classifier-evaluation");
const argv = process.argv.slice(2);
const flag = (name) => argv.includes(`--${name}`);
const opt = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : fallback;
};
const list = (name, fallback) => opt(name, fallback).split(",").map((v) => v.trim()).filter(Boolean);

const settings = JSON.parse(await readFile(join(study, "classifier-evaluation-settings.json"), "utf8"));
const cases = JSON.parse(await readFile(join(study, "classifier-evaluation-prompts.json"), "utf8"));
const model = opt("model", "qwen3.5:4b");
const hosts = list("hosts", settings.host);
const numCtxs = list("num-ctx", "2048,4096,8192,16384").map(Number);
const numPredicts = list("num-predict", String(settings.generation.numPredict)).map(Number);
const calls = Number(opt("calls", "20"));
const rounds = Number(opt("rounds", "1"));
const coolTo = opt("cool-to", null) === null ? null : Number(opt("cool-to"));
const caseId = opt("case", "chat-1");
const testCase = cases.find((c) => c.id === caseId);
if (!testCase) throw new Error(`unknown case ${caseId}`);

const system = `${settings.systemPrompt} Allowed kinds: ${JSON.stringify(settings.kinds)}. Allowed difficulty levels: ${JSON.stringify(settings.difficultyLevels)}.`;
const percentile = (v, p) => (v.length ? [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * p))] : null);
const round1 = (n) => (n === null ? null : Math.round(n * 10) / 10);

const legs = [];
for (let r = 1; r <= rounds; r += 1)
  for (const numCtx of numCtxs)
    for (const numPredict of numPredicts)
      hosts.forEach((host, h) => legs.push({ leg: `${String.fromCharCode(65 + h)}${r}`, host, numCtx, numPredict }));

if (flag("dry-run")) {
  console.log(`model ${model}, case ${caseId}, ${calls} calls per leg, cool to ${coolTo ?? "off"}`);
  console.table(legs);
  process.exit(0);
}

function gpu() {
  try {
    const [temperatureC, smClockMhz, memoryUsedMiB] = execFileSync(
      "nvidia-smi",
      ["--query-gpu=temperature.gpu,clocks.sm,memory.used", "--format=csv,noheader,nounits"],
      { encoding: "utf8" },
    ).trim().split("\n")[0].split(",").map((v) => Number(v.trim()));
    return { temperatureC, smClockMhz, memoryUsedMiB };
  } catch {
    return null;
  }
}

async function post(host, path, body) {
  const response = await fetch(`${host}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(settings.timeoutMs),
  });
  if (!response.ok) throw new Error(`${path} http ${response.status}`);
  return response.json();
}

async function call(leg) {
  const started = performance.now();
  const body = await post(leg.host, "/api/chat", {
    model, stream: false, think: settings.generation.think, format: settings.generation.format,
    options: { temperature: settings.generation.temperature, num_predict: leg.numPredict, num_ctx: leg.numCtx },
    messages: [{ role: "system", content: system }, { role: "user", content: testCase.prompt }],
  });
  return { ms: performance.now() - started, promptTokens: body.prompt_eval_count ?? null, outputTokens: body.eval_count ?? null };
}

async function placement(host) {
  const response = await fetch(`${host}/api/ps`);
  const loaded = (await response.json()).models?.find((m) => m.name === model || m.model === model);
  return loaded ? { vramBytes: loaded.size_vram, totalBytes: loaded.size, gpuPct: Math.round((100 * loaded.size_vram) / loaded.size) } : null;
}

async function coolDown() {
  if (coolTo === null) return;
  for (let g = gpu(); g && g.temperatureC > coolTo; g = gpu()) {
    console.log(`waiting for GPU to cool: ${g.temperatureC} °C > ${coolTo} °C`);
    await new Promise((resolve) => setTimeout(resolve, 15_000));
  }
}

const started = new Date().toISOString().replace(/[:.]/g, "-");
const file = join(study, "classifier-evaluation-results", `levers-${started}.json`);
await mkdir(dirname(file), { recursive: true });
const results = [];
for (const leg of legs) {
  for (const host of hosts) await post(host, "/api/generate", { model, keep_alive: 0 }).catch(() => {});
  await coolDown();
  const gpuStart = gpu();
  const load = await call(leg);
  const timed = [];
  for (let i = 0; i < calls; i += 1) timed.push(await call(leg));
  const ms = timed.map((t) => t.ms);
  const result = {
    ...leg,
    medianMs: round1(percentile(ms, 0.5)),
    p95Ms: round1(percentile(ms, 0.95)),
    minMs: round1(Math.min(...ms)),
    maxMs: round1(Math.max(...ms)),
    loadMs: round1(load.ms),
    promptTokens: timed[0].promptTokens,
    outputTokens: percentile(timed.map((t) => t.outputTokens ?? 0), 0.5),
    ...(await placement(leg.host)),
    gpuStart,
    gpuEnd: gpu(),
    callsMs: ms.map(round1),
  };
  results.push(result);
  await writeFile(file, JSON.stringify({ started, model, case: caseId, calls, coolTo, hosts, legs: results }, null, 2));
  const { callsMs, gpuStart: _s, gpuEnd: _e, ...summary } = result;
  console.log(JSON.stringify({ ...summary, startC: gpuStart?.temperatureC ?? null, endC: result.gpuEnd?.temperatureC ?? null }));
}
for (const host of hosts) await post(host, "/api/generate", { model, keep_alive: 0 }).catch(() => {});

console.table(results.map(({ leg, host, numCtx, numPredict, medianMs, p95Ms, loadMs, vramBytes, gpuPct, outputTokens }) => ({ leg, host, numCtx, numPredict, medianMs, p95Ms, loadMs, vramBytes, gpuPct, outputTokens })));
console.log(`Results: ${file}`);
