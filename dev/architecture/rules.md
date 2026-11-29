# Rules

Rules the system enforces so results stay trustworthy and comparable.

## Integrity
1. A stored call is never changed. A run, with its calls, is deleted only when the user
   explicitly confirms. The system never deletes results on its own.
2. Every call keeps the raw answer of every step, so any score can be checked and recomputed
   later.
3. Results are saved call by call, so a crash loses at most the call in progress.
4. Every run records its study version, dataset fingerprint, settings, model setup with every
   member's variant and requested placement, memory fit estimate and machine profile.

## Comparability
5. Changing a case, a label, the instruction or the output schema creates a new dataset or study
   version. Runs on the new version belong to a new campaign. Within a campaign, runs may differ
   only in model setup and run settings, and a comparison always shows which settings differ.
6. Runs from different dataset versions, study versions or machines are shown together only with
   a visible warning that names the difference. A run re-scored against a later dataset version
   shows which cases were excluded.
7. Latency from runs on different machines is never ranked together without that warning.
8. Latency from runs with different placements is never ranked together without a warning that
   names the placements.
9. Latency from setups with a remote member is never ranked together with local-only setups
   without a warning. Remote latency includes the network and the remote server's load.
10. A run with the disturbance flag set, whether by the profiler or by the user, is labelled as
    such wherever its latency appears.
11. Imported and migrated runs show their origin wherever they appear.

## Measurement
12. The warm-up calls are never counted in metrics.
13. Setups in a campaign run one at a time, never in parallel on the same machine. The members of
    a pair are loaded together for the whole run, and nothing else is loaded alongside them.
14. A pair is compared with its members only against baseline runs of each member on the same
    dataset version, with the same run settings and the same placement. Without those baselines,
    no gain or loss is shown.
15. Every member's observed placement is checked against its requested placement at the start
    and during the run. A difference is recorded and sets the disturbance flag.
16. A member that is unloaded and reloaded during a run is recorded, with the loading time, and
    sets the disturbance flag. Loading time is reported apart from answer latency.
17. A setup that fails the memory fit check is not run unless the user overrides it. An
    overridden run is labelled as such.
18. Every call has a time limit, end to end. A call that hits it is recorded as an `error`, not
    dropped.
19. Accuracy is always reported against all calls, not only valid ones.
20. Models are scored only against reference labels. Other labellers' labels are used only to
    measure agreement.

## Reporting
21. A report names its source runs, their scoring versions and the date they ran.
22. Metrics are shown with their uncertainty range. The system doesn't rank results whose
    difference is inside the range without saying so.
23. A conclusion is stored with the campaign it is about, and is dated.
