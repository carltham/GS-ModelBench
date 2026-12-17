# Scoring and metrics

## Scoring per task type

Scoring is the only part that differs between task types. Each task type defines how an answer is
parsed and how each field is scored.

| Task type | Answer | Field scoring |
|---|---|---|
| Classification | One value per field from a fixed list | Exact match. For ordered fields such as difficulty: also within the field's tolerance N, set in the task definition. |
| Extraction | Fields with free values | Exact match, or a match after normalising case, spacing and formatting. |
| Free text | Text | Defined by the study, for example contains required facts, or judged against a reference. |
| Text reading | The text read from an image | Lines that match the reference exactly, character errors per reference character, words not in the reference (misread or invented), and marks for unreadable text. |

The first version needs only **classification**. The others show where the design must leave
room.

## Answer validity

Each call's final answer ends up in exactly one of these states. A step output that follows the
output schema gets a state too.

| State | Meaning |
|---|---|
| `valid` | Parsed and every field holds an allowed value. |
| `bad-format` | The answer could not be parsed. |
| `bad-values` | Parsed, but a field is missing or holds a value that isn't allowed. |
| `error` | No usable answer: timeout or server error, in any step. |

A call that isn't `valid` counts as wrong in every accuracy metric. A setup can't raise its
accuracy by failing to answer.

## Run metrics

Metrics belong to a scoring version (see [domain-model.md](domain-model.md#scoring-version)).
Models are always scored against each case's reference label.

| Metric | Definition |
|---|---|
| Valid answers | Share of calls in state `valid`. |
| Accuracy per field | Share of all calls where the field matches the reference label. |
| Within-N accuracy | For ordered fields: share of calls within the field's tolerance N of the reference label. |
| Consistency | Share of cases where every repeat gave the same valid final answer. |
| Errors | Count of calls in state `error`, kept apart from format failures. |
| Latency | Median and 95th percentile of end-to-end call time, over all calls except the warm-up. |
| Step latency | Median and 95th percentile per member, over the steps it ran. |
| Time to first token | Per member, when the model server reports it. |
| Throughput | Per member: prompt tokens per second and output tokens per second, when the model server reports them. |
| Steps per call | For patterns that can skip steps: the share of calls in which each step ran, for example how often a front model passed a case on to its worker. |
| Memory use | Per member: graphics memory and system memory used, as observed, next to the memory fit estimate. |
| Reloads | Count of members unloaded and reloaded during the run, with their total loading time. Kept apart from latency. |

Every metric is also available per label value, per difficulty, per tag and per labeller.

## Pair metrics

A pair is compared with the baseline runs of its members (see [rules.md](rules.md)).

| Metric | Definition |
|---|---|
| Accuracy gain | Pair accuracy minus the accuracy of each member alone, per field. |
| Latency cost | Pair latency against each member alone. |
| Review effect | For patterns with a scored intermediate answer: the share of cases the later step turned from wrong to right, and from right to wrong. |
| Co-loading cost | Each member's step latency inside the pair against its latency alone in the same placement. Shows whether a pair stays responsive with both models loaded. |

## Uncertainty

- Each accuracy metric shows a 95% range, based on the number of **distinct cases**. With
  near-deterministic settings, repeats of the same case are not independent, so the number of
  calls overstates the sample size.
- When two runs' ranges overlap, the comparison says that the difference may be noise.
- The dataset coverage check uses the same calculation to show, before a run, how precise the
  results can be.

## Agreement ceiling

When cases have labels from several labellers, the system reports how often the labellers agree.
The extra labels are used only for this figure, never for scoring.
Model accuracy is shown next to that figure. A model can't meaningfully beat the labellers'
agreement with each other.
