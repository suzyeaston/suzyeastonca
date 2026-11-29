# SUZY//TOAST / SUZY//AI migration

Status: history import merged in #838; development cutover to suzyeastonca with legacy #158/#157 ported. Physical audio QA and licence review remain pending. See [local development instructions](../../apps/suzy-ai/LOCAL-DEVELOPMENT.md).

Source: https://github.com/suzyeaston/suzy-ai (public, Apache-2.0). Observed main on 2026-11-29: d6c589e399bac74554415d9da7b8056cbaf03082. This is the verified original import baseline. Latest ported source: bc53ec7fbd7e74c89e1a8d795ad7c43472ba67a2.

## Import boundary

Prefer a non-squashed Git subtree of the entire reviewed source into apps/suzy-ai/, rather than splitting tightly coupled components prematurely. Keep the source layout: apps/macos, apps/toaster-magenta, plugins/suzy-toast, suzy_ai, protocol, config, performance, scripts, tests, docs, pyproject.toml and licence. The current website control surface is distinct from the native instrument. Do not import any separate private repository as part of this work.

## In-flight work

Legacy PR #158 includes #157 and has been ported by exact changed-file snapshots. Drafts #104 and #65 remain deferred; they are substantially behind main. Review their status and decide merge, defer or port before freeze; do not silently close them. A main-only import does not include unmerged branch work or GitHub PR metadata. Check local uncommitted work separately; back up recordings and presets without adding them to Git.

## Sequence

- [ ] Run a read-only local audit of both clones, source main and reachable history; review credentials, LFS, submodules, large binaries, licences, recordings, and source workflow dependencies.
- [ ] Agree on a source freeze SHA; use a fresh clone of the hub, a new branch and a non-squashed subtree import. No force push. Inspect history and diff before publishing the branch; no automatic merge.
- [ ] Keep upstream Apache-2.0 and notices; check pinned JUCE and Magenta distribution rights. Do not bundle proprietary/native model binaries merely because a local installation uses them.
- [ ] Adapt the existing tests.yml, magenta-midi-qa.yml, futureproof-midi-files.yml and suzy-toast-au.yml individually after reviewing triggers, paths, permissions and artifacts. Nested copies are reference only. Use app working directories, path filters, and no production credentials.
- [ ] Run Python tests, native C++ loop-buffer and performance-scene tests, and macOS AU build using existing workflow requirements; verify Swift/local host entry points and MIDI routing.
- [ ] On the actual Mac, verify known-good presets, loop capture/export, timing, audio routing, CPU/memory, and Google MRT2 AU behavior before switching the performance checkout. Preserve a working original checkout.
- [ ] Verify WordPress deploy filters/manifest are unchanged and app-only changes do not upload native code.
- [ ] Merge via a history-preserving merge commit (not squash/rebase) if retaining source ancestry; verify ancestry on main. Update project registry and legacy README links in a separate cutover PR, then direct new work here. The maintainer has explicitly approved development cutover before physical audio QA; do not treat it as release approval. Do not archive original repo until approved.

## Browser roadmap (separate from import)

Proposed /toast/ is not a live route yet. Share versioned control definitions, MIDI mappings, presets and timing semantics where suitable. Native Swift/C++/AU and browser Web Audio engines remain separate implementations. A browser cannot load a macOS Audio Unit directly. Start with local audio, explicit audio start/mic permissions, loop timing and browser playback/export QA. Introduce model inference only after feasibility, consent, licence, and resource review. Add production route and build output to the existing theme manifest deliberately.

## Acceptance

A history-preserving, reviewable import; no regressions to original performance rig or website; passing relevant CI and real-device QA; one documented implementation source after cutover; original repository and old PR links retained.
