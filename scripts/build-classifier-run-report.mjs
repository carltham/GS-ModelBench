// Builds classifications-<date>.md run reports for classifier runs on the full prompt set.
// Usage: node scripts/build-classifier-run-report.mjs [--watch] [classifier-evaluation folder]
// --watch rebuilds the reports every time a results file changes, until stopped with Ctrl+C.
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const watch = args.includes("--watch");
const root = args.find((a) => !a.startsWith("--")) ?? join(dirname(fileURLToPath(import.meta.url)), "..", "classifier-evaluation");
const resultsDir = join(root, "classifier-evaluation-results");
const settings = JSON.parse(readFileSync(join(root, "classifier-evaluation-settings.json"), "utf8"));
const cases = JSON.parse(readFileSync(join(root, "classifier-evaluation-prompts.json"), "utf8"));
const LEVELS = settings.difficultyLevels;
const ORIGINAL_IDS = new Set(cases.slice(0, 24).map((c) => c.id));
const CASE_COUNT = cases.length;

const pct = (n, d) => (d ? Math.round((100 * n) / d) : 0);
const fmtMs = (ms) => Math.round(ms).toLocaleString("en-US");
function wilson(p, n) {
  if (!n) return [0, 0];
  const z = 1.96, ph = p / 100;
  const centre = (ph + (z * z) / (2 * n)) / (1 + (z * z) / n);
  const half = (z * Math.sqrt((ph * (1 - ph)) / n + (z * z) / (4 * n * n))) / (1 + (z * z) / n);
  return [Math.round(100 * Math.max(0, centre - half)), Math.round(100 * Math.min(1, centre + half))];
}
const percentile = (v, p) => (v.length ? [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * p))] : 0);

function analyse(entry) {
  const calls = entry.runs.flatMap((run) => run.results.map((r) => ({ ...r, exp: run.expected })));
  const subset = (pred) => {
    const c = calls.filter(pred);
    return { n: c.length, kind: pct(c.filter((r) => r.valid && r.kind === r.exp.kind).length, c.length) };
  };
  return {
    perKind: Object.fromEntries(settings.kinds.map((k) => [k, subset((r) => r.exp.kind === k)])),
    perDifficulty: Object.fromEntries(LEVELS.map((l) => [l, subset((r) => r.exp.difficulty === l && !r.exp.tags?.includes("ambiguous"))])),
    ambiguous: subset((r) => r.exp.tags?.includes("ambiguous")),
    regular: subset((r) => !r.exp.tags?.includes("ambiguous")),
    original: subset((r) => ORIGINAL_IDS.has(r.exp.id)),
    caseKindOk: Object.fromEntries(entry.runs.map((run) => [run.id, run.results.filter((r) => r.valid && r.kind === run.expected.kind).length / run.results.length])),
    caseGiven: Object.fromEntries(entry.runs.map((run) => [run.id, run.results.map((r) => (r.valid ? r.kind : r.error ?? "invalid"))])),
  };
}

function build() {
  const files = readdirSync(resultsDir).filter((f) => /^classifications-.*\.json$/.test(f)).sort();
  const byDate = new Map();
  for (const file of files) {
    const data = JSON.parse(readFileSync(join(resultsDir, file), "utf8"));
    // Skip runs on another prompt set; keep files whose first model is still running.
    if (data.report.some((e) => e.runs.length !== CASE_COUNT) || (!data.report.length && !data.models)) continue;
    const date = data.tested.slice(0, 10);
    if (!byDate.has(date)) byDate.set(date, []);
    byDate.get(date).push({ file, data });
  }

  const table = (head, rows, align) => [
    `| ${head.join(" | ")} |`,
    `|${align.map((a) => (a === "r" ? "---:" : "---")).join("|")}|`,
    ...rows.map((r) => `| ${r.join(" | ")} |`),
  ];
  const code = (m) => `\`${m}\``;

  for (const [date, runs] of byDate) {
    runs.sort((a, b) => a.data.tested.localeCompare(b.data.tested));
    const md = [`# Classifier evaluation — ${date}`, ""];

    // Progress: one short line per context size, then what is still to run.
    md.push("## Progress", "");
    const queued = [];
    runs.forEach(({ data }, i) => {
      const models = data.models ?? settings.models;
      const done = data.report.map((e) => e.stats.model);
      const pending = models.filter((m) => !done.includes(m));
      const latest = i === runs.length - 1;
      const p = data.inProgress;
      let state;
      if (!pending.length) state = "complete";
      else if (!latest) state = "stopped early";
      else state = p?.model === pending[0] ? `${code(pending[0])}, case ${p.casesDone}/${p.casesTotal}` : `starting ${code(pending[0])}`;
      md.push(`- **num_ctx ${data.numCtx}:** ${state} · ${done.length} of ${models.length} models done`);
      if (latest && pending.length > 1) queued.push(...pending.slice(1));
    });
    const started = new Set(runs.map((r) => r.data.numCtx));
    const ctxLeft = [4096, 2048, 8192, 16384].filter((c) => !started.has(c));
    md.push("");
    if (queued.length) md.push(`Next at this size: ${queued.map(code).join(", ")}.`, "");
    if (ctxLeft.length) md.push(`Context sizes still to run: ${ctxLeft.join(", ")}.`, "");

    for (const { data } of runs) {
      const entries = data.report.map((e) => ({ e, a: analyse(e) }));
      md.push(`## Results at num_ctx ${data.numCtx}`, "");
      if (!entries.length) {
        md.push("No models finished yet.", "");
        continue;
      }
      const sorted = [...entries].sort((x, y) => y.e.stats.kindAccuracyPct - x.e.stats.kindAccuracyPct);

      md.push(...table(
        ["Model", "Kind (95% range)", "Valid JSON", "Diff exact", "Consistent", "Median ms", "P95 ms"],
        sorted.map(({ e: { stats: s } }) => {
          const [lo, hi] = wilson(s.kindAccuracyPct, CASE_COUNT);
          return [code(s.model), `${s.kindAccuracyPct}% (${lo}–${hi})`, `${s.validJsonPct}%`, `${s.difficultyExactPct}%`, `${s.consistentPct}%`, fmtMs(s.medianMs), fmtMs(s.p95Ms)];
        }),
        ["l", "r", "r", "r", "r", "r", "r"],
      ), "");

      md.push("### Details", "");
      md.push(...table(
        ["Model", "Diff ±1", "Errors", "Original 24", "Regular", "Ambiguous"],
        sorted.map(({ e: { stats: s }, a }) => [code(s.model), `${s.difficultyWithinOnePct}%`, String(s.errors), `${a.original.kind}%`, `${a.regular.kind}%`, `${a.ambiguous.kind}%`]),
        ["l", "r", "r", "r", "r", "r"],
      ), "");

      md.push("### Kind accuracy per kind", "");
      md.push(...table(["Model", ...settings.kinds], sorted.map(({ e, a }) => [code(e.stats.model), ...settings.kinds.map((k) => `${a.perKind[k].kind}%`)]), ["l", ...settings.kinds.map(() => "r")]), "");

      md.push("### Kind accuracy per difficulty", "", "Ambiguous cases are left out here.", "");
      md.push(...table(["Model", ...LEVELS], sorted.map(({ e, a }) => [code(e.stats.model), ...LEVELS.map((l) => `${a.perDifficulty[l].kind}%`)]), ["l", ...LEVELS.map(() => "r")]), "");

      const hardest = cases
        .map((c) => ({ c, ok: entries.reduce((sum, { a }) => sum + (a.caseKindOk[c.id] ?? 0), 0) / entries.length, given: entries.flatMap(({ a }) => a.caseGiven[c.id] ?? []) }))
        .sort((x, y) => x.ok - y.ok)
        .slice(0, 10);
      md.push("### Hardest cases", "", `Kind accuracy averaged over the ${entries.length} finished model${entries.length === 1 ? "" : "s"}.`, "");
      md.push(...table(
        ["Case", "Expected", "Most common answer", "Kind accuracy"],
        hardest.map(({ c, ok, given }) => {
          const counts = {};
          for (const g of given) counts[g] = (counts[g] ?? 0) + 1;
          const top = Object.entries(counts).sort((x, y) => y[1] - x[1])[0]?.[0] ?? "—";
          return [`${code(c.id)}${c.tags?.includes("ambiguous") ? " (ambiguous)" : ""}`, c.kind, top, `${Math.round(100 * ok)}%`];
        }),
        ["l", "l", "l", "r"],
      ), "");
    }

    const first = runs[0].data;
    md.push(
      "## About this run",
      "",
      `- **Test set:** ${CASE_COUNT} hand-labelled cases, 25 per kind: 8 simple, 8 moderate, 7 complex and 2 ambiguous. ${first.repeats} repeats each, so ${CASE_COUNT * first.repeats} calls per model.`,
      `- **Settings:** temperature ${settings.generation.temperature}, output cap ${settings.generation.numPredict} tokens, thinking off, JSON output, Ollama at \`${first.host}\`.`,
      "- **Kind range:** the 95% range for kind accuracy, based on 150 distinct cases.",
      "- **Original 24:** kind accuracy on the original 24 cases only. These runs use the 150-case set and are not directly comparable with the earlier 24-case runs; this column is the closest like-for-like figure.",
      "- **Regular / Ambiguous:** kind accuracy on the 138 regular cases and on the 12 cases tagged ambiguous.",
      ...runs.map(({ file }) => `- **Source:** \`${file}\``),
      `- **Last updated:** ${new Date().toISOString().replace(/\.\d+Z$/, "Z")}`,
      "",
    );
    writeFileSync(join(resultsDir, `classifications-${date}.md`), md.join("\n"));
    console.log(`wrote classifications-${date}.md (${runs.map((r) => `${r.data.numCtx}:${r.data.report.length}`).join(", ")})`);
  }
}

const newestMtime = () =>
  Math.max(0, ...readdirSync(resultsDir).filter((f) => /^classifications-.*\.json$/.test(f)).map((f) => statSync(join(resultsDir, f)).mtimeMs));

build();
if (watch) {
  let last = newestMtime();
  console.log("watching for new results, Ctrl+C to stop");
  setInterval(() => {
    const now = newestMtime();
    if (now !== last) {
      last = now;
      build();
    }
  }, 30_000);
}
