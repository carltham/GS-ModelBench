# Classifier evaluation — 2026-11-16

## Progress

- **num_ctx 4096:** starting `qwen3.5:2b` · 0 of 9 models done

Next at this size: `qwen3.5:4b`, `qwen2.5-coder:3b`, `llama3.2:3b`, `gemma3:4b`, `phi4-mini`, `granite3.3:2b`, `qwen3:4b`, `mistral:7b`.

Context sizes still to run: 2048, 8192, 16384.

## Results at num_ctx 4096

No models finished yet.

## About this run

- **Test set:** 150 hand-labelled cases, 25 per kind: 8 simple, 8 moderate, 7 complex and 2 ambiguous. 3 repeats each, so 450 calls per model.
- **Settings:** temperature 0, output cap 60 tokens, thinking off, JSON output, Ollama at `http://localhost:11434`.
- **Kind range:** the 95% range for kind accuracy, based on 150 distinct cases.
- **Original 24:** kind accuracy on the original 24 cases only. These runs use the 150-case set and are not directly comparable with the earlier 24-case runs; this column is the closest like-for-like figure.
- **Regular / Ambiguous:** kind accuracy on the 138 regular cases and on the 12 cases tagged ambiguous.
- **Source:** `classifications-2026-11-16T11-38-12-288Z.json`
- **Last updated:** 2026-11-16T11:38:29Z
