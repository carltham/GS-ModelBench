# Domain model

The concepts GS-ModelBench works with and how they relate.

```mermaid
erDiagram
  STUDY ||--|| TASK_DEFINITION : defines
  STUDY ||--o{ DATASET_VERSION : uses
  DATASET_VERSION ||--o{ CASE : contains
  CASE ||--o{ LABEL : "labelled by"
  STUDY ||--o{ CAMPAIGN : "measured in"
  CAMPAIGN ||--o{ RUN : groups
  RUN }o--|| MODEL_SETUP : tests
  MODEL_SETUP ||--|{ MEMBER : "made of"
  MODEL_SETUP }o--o| COOPERATION_PATTERN : follows
  MEMBER }o--|| MODEL : uses
  MEMBER ||--|| PLACEMENT : "requests"
  RUN }o--|| MACHINE_PROFILE : "ran on"
  RUN ||--|| RUN_SETTINGS : uses
  RUN ||--o{ CALL : contains
  CALL }o--|| CASE : answers
  CALL ||--|{ STEP : "made of"
  STEP }o--|| MEMBER : "sent to"
  RUN ||--o{ SCORING_VERSION : "scored by"
  SCORING_VERSION }o--|| DATASET_VERSION : "against labels of"
  SCORING_VERSION ||--o{ SCORE : contains
  CALL ||--o{ SCORE : "scored as"
  SCORING_VERSION ||--|| RUN_METRICS : "summarised as"
```

## Concepts

### Study
A named investigation of one task, for example *"Classify a chat request by kind and difficulty"*.
It holds the task definition, the dataset, default settings and the model setups of interest. A
study has a version. Changing its task definition creates a new version.

### Task definition
What the model is asked to do, and what counts as a valid answer.
- **Instruction:** the fixed instruction given to the model for every case.
- **Output schema:** the fields the answer must contain and the values each may take. For the
  classifier: `kind` (one of six values) and `difficulty` (one of three ordered levels).
- **Tolerance:** for each ordered field, the number of steps N an answer may be off and still
  count as within-N accurate. For the classifier's `difficulty`: N = 1.
- **Task type:** selects the scoring method, for example classification, extraction or free text.
  See [scoring-and-metrics.md](scoring-and-metrics.md).

### Dataset and dataset version
The cases a study runs. A dataset is versioned: any change to a case, its text or its label
creates a new version. Each version has a fingerprint, so a run can prove which cases it used.

### Case
One input with its expected answer.
- **Id:** stable and unique within the dataset.
- **Input:** the text, image or PDF sent to the model setup.
- **Reference label:** the one expected answer that model setups are scored against.
- **Tags:** used to group results, for example `ambiguous`, `real-traffic` or `synthetic`.
- **Source:** written by hand, or imported from real use.

### Label
An answer given by one labeller. A case can have labels from several labellers.
- The **reference label** is the primary labeller's label. When labellers disagree, the user
  either confirms the reference label or tags the case `ambiguous`.
- The other labels are never used to score models. They are used only to measure how often
  labellers agree, which shows how clear the case is and sets the realistic ceiling for model
  accuracy.

### Model
A model, identified by name and exact variant (size, quantisation). The model is recorded as
reported by the server at run time, not just as configured.

### Model setup
What a run tests: the models that answer each case, and how they work together.
- A **single** setup has one member. It is the baseline every pair is compared with.
- A **pair** setup has two members and a cooperation pattern. Both members are loaded at the same
  time for the whole run.

A setup is identified by its members, their roles and placements, and its pattern. Changing any
of these makes a different setup.

### Member
One model inside a setup.
- **Role:** the part it plays in the cooperation pattern, for example `front`, `worker`, `draft`
  or `review`. A single setup's member has the role `solo`.
- **Model** and **placement**.
- **Location:** local, or remote. A remote member runs on another server, outside this machine.
- **Own settings**, when they differ from the run settings, for example a larger output cap for a
  worker.

### Placement
Where a member's model is loaded.
- `graphics`: entirely in graphics card memory.
- `processor`: entirely in system memory, computed on the processor.
- `split`: shared between the two, with the share on the graphics card given as layers or a
  percentage.

The **requested** placement belongs to the member. The **observed** placement is measured by the
machine profiler. They can differ, for example when a model does not fit and spills into system
memory. A remote member has no placement on this machine.

### Cooperation pattern
How the members of a pair produce one final answer for a case. A pattern is a fixed sequence of
steps. Each step names the member that runs it, the instruction it gets, and which earlier outputs
it receives. The last step gives the final answer, which must follow the task's output schema.

Patterns are interchangeable, like task types. Examples of patterns a study may define:

| Pattern | Steps |
|---|---|
| Front and worker | The front model reads the case and decides whether to answer itself or pass it on. The worker answers the cases passed on. |
| Draft and review | One member drafts an answer. The other reviews the draft and gives the final answer. |
| Answer and merge | Both members answer. A merge step, run by one of them, gives the final answer. |

Which pattern GS-ModelBench uses for real work is not decided. The design allows each one to be
measured and compared.

### Run settings
The generation and execution settings for one run: temperature, output cap, context size,
reasoning on or off, structured output on or off, repeats per case, time limit per call, and
whether a warm-up call is made first. Members may override settings that apply to them.

### Machine profile
The hardware and software a run used: processor and thread count, system memory and how much was
free, graphics card and its memory, the model servers and their versions, and the observed
placement and memory use of every loaded model. Taken at the start and the end of a run, with
load samples in between.

It also holds a **disturbance flag**. The profiler sets it automatically when it detects
conditions that distort speed, such as heavy load from other work, a hot graphics card at the
start, a member whose observed placement differs from the requested one, or a member that was
unloaded and reloaded during the run. The user can also set or clear it by hand, with a note.

### Memory fit
An estimate, made before a run, of whether a setup fits the machine: the memory each member needs
at the run's context size, set against free graphics memory and free system memory, for each
member's requested placement. A setup that does not fit is not run unless the user overrides it.
The fit estimate is stored with the run so it can be compared with the memory actually used.

### Campaign
A set of runs meant to be compared, sharing one study version and one dataset version. The model
setups and the run settings may differ between runs in a campaign. Those are what it compares,
for example several pairs, one pair in several placements, or one model at several context
sizes. A campaign that contains pairs also contains a single run of each member, the
**baselines**, so each pair can be compared with its members alone. Runs from different campaigns
are compared only with a warning (see [rules.md](rules.md)).

### Run
One model setup, with one set of settings, over one dataset version, on one machine, at one time.
A run has a status: `planned`, `running`, `paused`, `completed`, `cancelled` or `failed`. A run
that stops early keeps the results it already has.

A run records its **origin**:
- **local:** run on this installation, with who started it
- **imported:** shared from another installation, with the source and the import date
- **migrated:** converted from an older result format, possibly with fields missing

### Call
One case answered once by the setup, for one repeat. It records:
- its steps, in order
- the final answer, parsed, or why parsing failed
- the end-to-end time from sending the case to receiving the final answer
- any error, such as a timeout or a server error

A single setup's call has one step.

### Step
One request to one member within a call. It records:
- the member, the exact text sent and the **raw text received**
- the elapsed time, plus time to first token, prompt and output token counts, and prompt and
  output token rates when the server reports them
- whether the member had to be loaded first, and how long loading took
- whether the step was skipped by the pattern, for example a worker step the front model did not
  need

### Scoring version
One complete scoring of a run's calls against the reference labels of one dataset version. A run
gets its first scoring version when it runs. Re-scoring adds a new one and never replaces an
existing one.
- A run can be re-scored against a later dataset version only for cases whose input text is
  unchanged. Cases whose input changed, or that were removed, are left out of that scoring
  version and listed as excluded.
- The run stays in its original campaign. The campaign shows which scoring version each run is
  displayed with. By default that is the latest scoring version against the campaign's dataset
  version or a later one.

### Score
The result of comparing an answer with the case's reference label, within one scoring version.
Each field is scored separately, so a classification call has a kind score and a difficulty
score. The final answer is always scored. A step whose output follows the task's output schema,
such as a draft, is scored too, so the change between draft and final answer can be measured.

### Run metrics
The aggregated results of one scoring version: format validity, accuracy per field, consistency,
latency, throughput and memory use. They are given overall, per member and per step, and broken
down by tag, label value and difficulty. Each metric comes with an uncertainty range.
