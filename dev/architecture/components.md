# Functional components

Each component has one responsibility. Components talk to each other only through the concepts in
[domain-model.md](domain-model.md).

## 1. Study catalogue
Keeps the list of studies and their versions.
- Create, version, duplicate and archive studies.
- Hold the task definition, default settings, cooperation patterns and model setups of interest.
- Show each study's state: number of cases, campaigns, last run and best result so far.

## 2. Dataset management
Owns cases and labels.
- Add, edit, import and export cases. Each change creates a new dataset version.
- Import cases from records of real use, such as exported chat logs. Imported inputs arrive
  unlabelled and are tagged `real-traffic`.
- Support several labellers per case, and report how often they agree. Keep one reference label
  per case. When labellers disagree, ask the user to confirm the reference label or tag the case
  `ambiguous`.
- **Coverage check.** Count cases per label value, per difficulty and per tag. Warn when a group
  is below the study's minimum, for example fewer than 20 cases per kind. Show the expected
  uncertainty range for the current dataset size.
- Flag duplicate or near-duplicate inputs.
- Tag cases, including deliberately ambiguous ones that are scored as their own group.

## 3. Model provider gateway
The only component that talks to model servers, local or remote.
- List the models available on a server, with their exact variants and sizes.
- Load a model with a requested placement: graphics card only, processor and system memory only,
  or split.
- Keep several models loaded at the same time, and report the observed placement and memory use
  of each.
- Send a request with given settings and return the raw answer, timings, token counts and token
  rates.
- Warm up and unload models.
- Handle time limits and server errors the same way for every server.
- Support several kinds of model server, local and remote, through one interface. Adding a new
  kind requires no change elsewhere.

## 4. Machine profiler
Records what the run actually ran on.
- Take a machine profile at the start and the end of each run, and load samples in between:
  processor load, system memory used, graphics card use, memory and temperature.
- Report free graphics memory and free system memory, for the memory fit check.
- Record the observed placement of every loaded model, and detect when it changes or when a model
  is unloaded and reloaded.
- Set the disturbance flag automatically when it detects conditions that distort speed: heavy
  load from other work, a hot graphics card at the start, an observed placement that differs from
  the requested one, or a reload during the run.
- Let the user set or clear the disturbance flag by hand, with a note.

## 5. Cooperation
Turns one case into one final answer for a model setup.
- Run the steps of the setup's cooperation pattern, in order, each on its member.
- Pass each step the outputs of earlier steps that the pattern names.
- Record every step, including steps the pattern skips.
- Treat a single setup as a pattern with one step, so every run goes through the same path.
- Support several patterns. Adding a new pattern requires no change elsewhere.

## 6. Run orchestration
Plans and executes runs.
- **Plan:** expand a request ("these setups × these placements × these settings × this dataset")
  into runs. Add a baseline run for each pair member that does not have one yet. Before
  starting, show how many calls that is and estimate how long it will take.
- **Fit check:** before a run starts, check each setup's memory fit. Refuse a setup that does not
  fit, unless the user overrides it, and record the estimate with the run.
- **Execute:** for each run, load every member with its requested placement, warm each one up,
  then send each case the configured number of times through the input handlers and
  Cooperation. Store every call as soon as it completes. Unload all members when the run ends.
- **Control:** pause, resume, cancel and retry failed calls. A cancelled or crashed run can be
  resumed from where it stopped.
- **Progress:** report live progress with calls done, calls remaining, running metrics and
  estimated time left.
- **Order:** run setups one at a time, so no two setups compete for the same hardware. The
  members of one pair are loaded together, because that is what is being measured.
- **Queue:** accept new run requests while one is running, and run them in order.

## 7. Scoring
Turns raw answers into scores.
- Parse each final answer against the output schema, and each step output that follows it.
- Score each field with the method set by the task type.
- Re-score stored raw answers later, for example after a label is corrected, without calling
  the models again. A re-score is stored as a new scoring version. Cases whose input changed are
  excluded (see [domain-model.md](domain-model.md#scoring-version)).

## 8. Result store
Permanent record of everything.
- Store studies, dataset versions, campaigns, runs, calls, steps, scoring versions, scores,
  metrics, memory fit estimates and machine profiles.
- Never change a stored call. Corrections are new scoring versions.
- Delete a run only after the user explicitly confirms.
- Import and export runs, so people can share results from their own machines. Record each run's
  origin: local, imported or migrated.
- Keep results readable and complete without the application.

## 9. Analysis and comparison
Turns stored results into answers.
- Compare runs side by side: setups within a campaign, or one setup across settings, placements
  or machines.
- Show accuracy against latency, so the trade-off is visible at a glance.
- **Pair against members:** show each pair's accuracy and latency next to its members' baselines,
  with the gain or loss and whether it is outside the uncertainty range.
- **Placement:** show one model's latency and throughput in each placement it was run in.
- **Responsiveness:** show each member's step latency inside a pair next to its latency alone, so
  the cost of keeping both models loaded is visible. Show reloads.
- **Memory fit:** show which setups fit the machine in each placement, with estimated against
  measured memory use.
- Break results down per member, per step, per label value, per difficulty, per tag and per case.
- Show a confusion matrix: expected label against given label.
- **Drill down** from any number to the calls and steps behind it, including the raw answers.
- Find the cases most setups get wrong, which may point to bad labels or unclear cases.
- Show when a difference between two runs is within the uncertainty range.
- Warn when runs being compared are not like-for-like (see [rules.md](rules.md)).

## 10. Reporting
Produces documents to keep and share.
- Generate summary reports and charts for a campaign or a selection of runs.
- Each report names its source runs and is dated by when they ran.
- Allow a written conclusion to be stored with a campaign.

## 11. Interfaces
Two ways in, with the same capabilities.
- **GUI:** browse studies, edit datasets, plan and watch runs, and explore and compare results.
- **Command line:** the same functions, for scripts and automated use.

## 12. Text handler
Prepares text input.
- Pass a text to the model setup as it is.

## 13. Image handler
Prepares image input.
- Pass an image to the model setup, one image per page.

## 14. PDF handler
Turns a PDF into input for the other handlers.
- Pass each page that has a text layer to the Text handler.
- Turn each page without a text layer into an image and pass it to the Image handler.

Handlers are chained: the output of one is the input of the next. Adding a handler for a new kind
of input requires no change elsewhere.
