# Release policy

GitHub Releases is the primary version-management interface. Git commits remain the source history and DEVELOPMENT_LOG.md is the chronological engineering record. Versioning follows SemVer conventions: 0.x.0 for development features, 0.x.y for fixes; 1.0.0 is reserved for a validated stable release.

For every completed development iteration, update package.json and append a dated DEVELOPMENT_LOG.md entry with the same version. Commit code, tests and notes together. A version-changing push to main triggers the Development release workflow. Changes to the workflow and notes generator also trigger it; manual dispatch from main can retry publication after a failed run. The workflow installs dependencies, runs syntax checks and the Node test suite, then creates a prerelease targeting the tested commit. Existing releases are never replaced. An existing orphan tag requires manual review. Keep Actions enabled and allow the workflow's narrowly scoped contents:write publishing job.

Release notes are derived from matching log sections, not fabricated test results. GitHub provides source archives. VSIX packages, checksums and stable releases require later packaging and host verification. Earlier pre-release commits are preserved in the log; no historical releases are backdated automatically. If a release fails, investigate Actions, fix the issue and increment the patch version if code changes. No stable label while graphical tests remain unverified.

For the initial migration, v0.7.0 is the release candidate. Creation depends on GitHub Actions availability and successful checks; no direct Release API was available through the connected GitHub tools.
