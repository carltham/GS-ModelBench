# Changes to evaluation

Date: 2026-11-29. Status: input for the model evaluation project. Nothing here is implemented in
GS-LLMRouter.

## New hardware

| Part | Detected |
| --- | --- |
| Machine | Dell Precision Tower 7810 |
| CPU | Intel Xeon E5-2680 v3, 24 threads |
| System RAM | 62 GiB usable (64 GB installed) |
| GPU | NVIDIA GeForce RTX 3060, 12 GB VRAM, driver 580.178 |

Ollama models installed at the time of writing: `qwen3:14b`, `qwen3:14b-32k`, `qwen2.5-coder:3b`,
`qwen2.5-coder:7b`, `qwen2.5-coder:14b`.

## Planned direction

- Two LLMs will always cooperate on each request.
- The 64 GB of system RAM will be used in addition to the 12 GB of VRAM.

## Not yet decided

- How the two LLMs cooperate, for example: a local front model plus a remote worker, draft and
  review, both answering and merging, or two local models.
- How system RAM is used, for example: a second model running on CPU and RAM, a larger model split
  between GPU and RAM, or several models kept loaded.

## What the evaluation should measure

- Which model pairs fit together in 12 GB VRAM plus system RAM, and their latency and throughput
  in each placement (GPU only, CPU and RAM only, split).
- The quality of each pair in the chosen cooperation pattern, compared with each model alone.
- Whether a pair stays responsive when both models are loaded at the same time.
