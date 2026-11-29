// Measures how reliably local Ollama models classify a request into kind + difficulty.
// Configure defaults in classifier-evaluation-settings.json. CLI: [--models a,b] [--repeats n] [--host url] [--num-ctx n] [--cool-to °C, default 70]
// Reads classifier-evaluation-prompts.json next to this file; writes ./classifier-evaluation-results/classifications-<start>.json at start and after every case. No dependencies.
import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(process.argv.slice(2).reduce((pairs, arg, i, all) => (arg.startsWith("--") ? [...pairs, [arg.slice(2), all[i + 1]]] : pairs), []));
const config = JSON.parse(await readFile(join(here, "classifier-evaluation-settings.json"), "utf8"));
const models = args.models ? args.models.split(",") : config.models;
const repeats = Number(args.repeats ?? config.repeats);
const host = args.host ?? config.host;
const numCtx = Number(args["num-ctx"] ?? config.generation.numCtx);
const timeoutMs = config.timeoutMs;
const KINDS = config.kinds;
const LEVELS = config.difficultyLevels;
const system = `${config.systemPrompt} Allowed kinds: ${JSON.stringify(KINDS)}. Allowed difficulty levels: ${JSON.stringify(LEVELS)}.`;

async function classify(model, prompt) {
  const started = performance.now();
  try {
    const response = await fetch(`${host}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model, stream: false, think: config.generation.think, format: config.generation.format,
        options: { temperature: config.generation.temperature, num_predict: config.generation.numPredict, num_ctx: numCtx },

        messages: [{ role: "system", content: system }, { role: "user", content: prompt }],
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const ms = performance.now() - started;
    if (!response.ok) return { ms, error: `http ${response.status}` };
    const content = (await response.json()).message?.content ?? "";
    try {
      const parsed = JSON.parse(content);
      const valid = KINDS.includes(parsed.kind) && LEVELS.includes(parsed.difficulty);
      return { ms, valid, kind: parsed.kind, difficulty: parsed.difficulty, error: valid ? undefined : "bad-values" };
    } catch {
      return { ms, valid: false, error: "bad-json" };
    }
  } catch (error) {
    return { ms: performance.now() - started, error: error instanceof Error ? error.message : String(error) };
  }
}

// Unload every model Ollama holds, so the next model gets the whole GPU. Without this, Ollama may
// load the next model next to the previous one, partly or wholly on the CPU, and distort latency.
async function unloadAll() {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const loaded = (await (await fetch(`${host}/api/ps`)).json()).models ?? [];
    if (!loaded.length) return;
    for (const m of loaded) await fetch(`${host}/api/generate`, { method: "POST", body: JSON.stringify({ model: m.name, keep_alive: 0 }) }).catch(() => {});
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  throw new Error("could not unload the models Ollama has loaded");
}

// Wait until the GPU is at or below coolToC before a model starts, so every model starts from the
// same thermal state; a hot GPU throttles and can run about twice as slow. Returns the start temperature,
// or null when nvidia-smi isn't available.
const coolToC = Number(args["cool-to"] ?? config.coolToC ?? 70);
function gpuTemperature() {
  try {
    return Number(execFileSync("nvidia-smi", ["--query-gpu=temperature.gpu", "--format=csv,noheader,nounits"], { encoding: "utf8" }).trim().split("\n")[0]);
  } catch {
    return null;
  }
}
async function coolDown() {
  let t = gpuTemperature();
  if (t === null) return null;
  if (t > coolToC) console.log(JSON.stringify({ coolingFrom: t, to: coolToC }));
  while (t > coolToC) {
    await new Promise((resolve) => setTimeout(resolve, 15_000));
    t = gpuTemperature();
  }
  return t;
}

// Share of the model held in GPU memory, as Ollama reports it after loading.
async function gpuShare(model) {
  const m = ((await (await fetch(`${host}/api/ps`)).json()).models ?? []).find((x) => x.name === model || x.model === model);
  return m?.size ? Math.round((100 * m.size_vram) / m.size) : null;
}

const percentile =(values, p) => values.length ? [...values].sort((a, b) => a - b)[Math.min(values.length - 1, Math.floor(values.length * p))] : null;
const pct = (n, d) => (d ? Math.round((100 * n) / d) : 0);

const cases = JSON.parse(await readFile(join(here, "classifier-evaluation-prompts.json"), "utf8"));
const tested = new Date().toISOString().replace(/[:.]/g, "-");
await mkdir(join(here, "classifier-evaluation-results"), { recursive: true });
const file = join(here, "classifier-evaluation-results", `classifications-${tested}.json`);
const report = [];
// The file exists from the start; `inProgress` shows the model being run and how far it has come.
const save = (inProgress) => writeFile(file, JSON.stringify({ tested, host, repeats, numCtx, models, inProgress, report }, null, 2));
await save(null);
for (const model of models) {
  await unloadAll();
  const gpuStartC = await coolDown();
  await classify(model, "warm-up"); // load the model so latency excludes cold start
  const gpuPct = await gpuShare(model);
  console.log(JSON.stringify({ loaded: model, gpuPct, gpuStartC }));
  const runs = [];
  for (const testCase of cases) {
    const results = [];
    for (let i = 0; i < repeats; i += 1) results.push(await classify(model, testCase.prompt));
    runs.push({ id: testCase.id, expected: testCase, results });
    await save({ model, casesDone: runs.length, casesTotal: cases.length, updated: new Date().toISOString() });
  }
  const all = runs.flatMap((run) => run.results.map((result) => ({ ...result, expected: run.expected })));
  const valid = all.filter((r) => r.valid);
  const consistent = runs.filter((run) => run.results.every((r) => r.valid && r.kind === run.results[0].kind && r.difficulty === run.results[0].difficulty));
  const stats = {
    model, gpuPct, gpuStartC, calls: all.length,
    errors: all.filter((r) => r.error && !["bad-json", "bad-values"].includes(r.error)).length,
    validJsonPct: pct(valid.length, all.length),
    kindAccuracyPct: pct(valid.filter((r) => r.kind === r.expected.kind).length, all.length),
    difficultyExactPct: pct(valid.filter((r) => r.difficulty === r.expected.difficulty).length, all.length),
    difficultyWithinOnePct: pct(valid.filter((r) => Math.abs(LEVELS.indexOf(r.difficulty) - LEVELS.indexOf(r.expected.difficulty)) <= 1).length, all.length),
    consistentPct: pct(consistent.length, runs.length),
    medianMs: Math.round(percentile(all.map((r) => r.ms), 0.5) ?? 0),
    p95Ms: Math.round(percentile(all.map((r) => r.ms), 0.95) ?? 0),
  };
  report.push({ stats, runs });
  // `report` only ever holds finished models, so reports and charts can be rebuilt while the run continues.
  await save(null);
  console.log(JSON.stringify(stats));
}

console.table(report.map((entry) => entry.stats));
console.log(`Report: ${file}`);
