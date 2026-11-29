# Engineering guide

This repository is the coordination hub for suzyeaston.ca and its creative software. Read [the architecture decision](docs/architecture/monorepo.md), [project registry](projects.json), and applicable nested instructions before changing code. Follow [CLAUDE.md](CLAUDE.md) for site voice and local visual references.

- Use the project registry to locate the current implementation source. Do not edit both a vendored snapshot and its upstream as independent sources. For an unmigrated application, coordinate the work here and link the implementation PR in its current source repository.
- After a project's documented development cutover, open all new implementation PRs here against main. Prefix titles with [TOAST], [MOSAIC], [GASTOWN], [PLATFORM], or another relevant project name. Keep each PR focused.
- Preserve existing WordPress routes, stored media, local performance presets, public APIs, and explicit production deployment boundaries. Do not rearrange existing runtime paths just for uniformity.
- Never commit credentials, local .env files, personal recordings, customer data, private repository content, third-party model weights, or unlicensed media. Preserve imported licence and attribution files.
- Do not add deployment secrets to PR workflows or run production deployment for unrelated app changes. Review nested workflows before enabling them. Never claim a successful build, audible result, or deployed feature without evidence.
- Use relevant tests, document what actually ran, and distinguish manual/device QA from CI. For audio changes preserve known-good performance setups, record latency and timing checks, and test on actual hardware before declaring performance or release readiness.
- Do not merge, archive, publish or cut over a project solely because an import succeeded.

For the first migration see [TOAST migration](docs/architecture/toast-migration.md).
