# GS-ModelBench — functional architecture

This folder describes **what** GS-ModelBench does: its concepts, components, rules and workflows.
It names no technology, apart from the reference machine below. Languages, frameworks, storage formats and model servers are covered in
[`../planning/`](../planning/).

## Purpose

GS-ModelBench answers one question: **which model, or which pair of models working together,
should I use for this task, on this machine, and where should each model be loaded?**
It runs a set of labelled cases against model setups: single models, and pairs of models that
cooperate on every case. It scores each final answer against the expected label, and measures
speed, throughput and memory use in each placement: graphics card only, processor and system
memory only, or split between the two. It keeps every result so runs can be compared over time,
across settings and across machines.

## Reference machine

Results in this project are measured on this machine unless a run says otherwise. Its main
property: large system memory next to a mid-sized graphics card, so system memory is used as a
second place to load models, not only as overflow.

| Part | Value |
|---|---|
| Machine | Dell Precision Tower 7810 |
| Processor | 1 × Intel Xeon E5-2680 v3, 12 cores, 24 threads |
| System memory | 64 GB installed, 62 GiB usable |
| Graphics card | NVIDIA GeForce RTX 3060, 12 GB, PCIe 3.0 x16 |

The source of these requirements is [`../Changes-To-Evaluation.md`](../Changes-To-Evaluation.md).

## Documents

| Document | Content |
|---|---|
| [domain-model.md](domain-model.md) | The concepts and how they relate: study, dataset, case, model setup, placement, run, call, step, score. |
| [components.md](components.md) | The functional building blocks and what each is responsible for. |
| [workflows.md](workflows.md) | What a user does, step by step: author a study, find which pairs fit, run it, compare results. |
| [scoring-and-metrics.md](scoring-and-metrics.md) | How answers are scored and how metrics are aggregated. |
| [rules.md](rules.md) | Rules that keep results trustworthy and comparable. |

## Principles

1. **Task first.** A study tests one concrete task. General intelligence is out of scope.
2. **Quality and speed together.** Every run reports both, side by side, per setup and per
   member.
3. **Separate skills, separate metrics.** Following the output format, being right, being
   consistent and being fast are reported separately. No single score hides a weakness.
4. **Results are permanent.** Results are never overwritten or changed. A new run adds a new
   record. A run is removed only when the user explicitly confirms its deletion.
5. **Reproducible by construction.** Each run stores everything needed to repeat it: the study
   version, the dataset version, the settings and the machine.
6. **Comparable only when like-for-like.** The system shows when two runs can't be compared
   fairly, for example because the dataset changed.
7. **Generic core, task-specific scoring.** Running, storing and comparing work the same for every
   study. Only the output format and the scoring differ per task type.
8. **A pair must earn its place.** A pair is always shown next to each of its models alone. A
   pair that isn't better than its best member, or that is too slow with both models loaded,
   is visible as such.
9. **Placement is a setting, not an accident.** Where each model is loaded is chosen, recorded
   and checked. A model that spills from the graphics card into system memory is reported, not
   hidden in slower timings.
10. **Same functions, any interface.** Everything the GUI can do, the command line can also do.
11. **A dumb box.** The system does not know whether material is sensitive. It reads what it is
    pointed at, sends to the model servers it is given and stores where it is told. Handling
    sensitive material is the user's responsibility.

## Overview

```mermaid
flowchart LR
  User([User]) --> UI[Interfaces<br/>GUI and command line]
  UI --> Catalogue[Study catalogue]
  UI --> Datasets[Dataset management]
  UI --> Runner[Run orchestration]
  UI --> Compare[Analysis and comparison]
  Runner --> Handlers[Input handlers<br/>text, image, PDF]
  Handlers --> Coop[Cooperation]
  Coop --> Provider[Model provider gateway]
  Provider --> Models[(Model servers<br/>local and remote)]
  Runner --> Scorer[Scoring]
  Runner --> Machine[Machine profiler]
  Runner --> Store[(Result store)]
  Scorer --> Store
  Machine --> Store
  Store --> Compare
  Compare --> Reports[Reports and charts]
  Catalogue --> Runner
  Datasets --> Runner
```
