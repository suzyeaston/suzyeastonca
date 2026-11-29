# ADR 001: Canonical creative engineering repository

Status: accepted. 2026-11-29.

## Decision

Use suzyeaston/suzyeastonca as the central project registry, architecture record, roadmap and eventually the canonical implementation repository for suitable public projects. Existing implementation repositories remain authoritative until their individual development cutovers. TOAST/SUZY//AI development has moved here; physical audio QA remains a separate release gate. One repository does not imply one deployment, language or runtime.

## Layout

Keep existing WordPress theme files, lousy-outages/, radio-station/, content/, and their workflows in place. Import self-contained projects beneath apps/ initially; preserve internal layout and licences. Introduce shared packages/ only when actual cross-product contracts justify it. Do not introduce a monorepo build framework prematurely.

## Ownership and changes

projects.json records current source, integration paths, migration status and proposed destination. Central issues may link to implementation PRs in legacy repositories until cutover. After cutover, new implementation PRs target main here; old repository PR history stays available. No ongoing bidirectional source sync. Build outputs and deployed snapshots are derived artifacts, not second editable sources.

## CI and releases

Keep existing WordPress SFTP manifest, plugin ZIP, publishing, and service workflows unchanged in this ADR. New app CI must use scoped paths and explicit working directories; nested .github/workflows are inert until deliberately adapted to root workflows. Use read-only PR permissions and review third-party actions, dependencies and secret references. Use app-scoped release tags; native artifacts and independently hosted services retain separate delivery. Do not make a path-filtered check globally required without a reliable always-running aggregate check.

## Security and licensing

The hub is public. Review source trees AND reachable history before importing, including binary/LFS objects, third-party assets, secret scanning and dependency licences. Never import private material without explicit publication approval. The root MIT licence does not replace imported Apache-2.0 or other licences. Preserve attribution and NOTICE where applicable. Keep live credentials, performance recordings and account data outside Git.

## Cutover gates

1. Inventory source refs and open PRs; agree on a source revision and freeze window.
2. Import into a review branch, retain history where cleared, preserve old repo and test baseline.
3. Adapt relevant CI, verify rollback and confirm public deployment remains unaffected. By explicit maintainer decision, development cutover may precede real-device QA; device QA and licensing remain release gates.
4. Update registry and contribution docs, direct new PRs to the hub, retain old history/links; archive only after owner approval.

## Rollback

Before cutover continue development and releases from the original repo. After cutover revert the relevant PR or release to the previous tested revision; do not force-push or delete legacy repositories. Record any exception to canonical ownership in the registry.

## Alternatives

Submodules keep implementation PRs in separate repos, contrary to the desired workflow. Vendored copies invite drift. A non-squashed subtree import is preferred for reviewed public history; a reviewed snapshot with explicit provenance is an alternative if history cannot safely be republished.
