# stillpoint: how it works

Mapped at 2026-12-29 from commit 04ec36d by Atlas 1.28.0.

## What this is

7 parts, mostly TypeScript (30 files), JavaScript (4), CSS (3), Astro (2), Rust (2), HTML (1) and PowerShell (1). Work enters through 5 doors; the busiest is Release, which reaches 3 parts. It deploys a site to GitHub Pages. People install the stillpoint desktop app.

## What changed since 2026-12-29 (aa1fc5b)

- Release (.github/workflows/release.yml) is a new door. It starts when a tag matching `v*` is pushed; or by hand. It runs apps/desktop/src-tauri/build.rs, packages/server/src/__tests__/domain-fuzz.test.ts, packages/server/src/__tests__/soundscape-engine.test.ts and 4 more. It checks apps/desktop/src-tauri/src/main.rs.
- CHANGELOG.md is now also read by .github/workflows/release.yml.
- apps/desktop/package.json is now also read by .github/workflows/release.yml.
- apps/desktop/src-tauri/tauri.conf.json is now read by .github/workflows/release.yml.
- And 3 more new writers and readers of places.
- 1 file added, across 1 part.

## What comes in

1. **Release.** When a tag matching `v*` is pushed; or by hand. Runs packages/server/src/__tests__/domain-fuzz.test.ts, packages/server/src/__tests__/soundscape-engine.test.ts, packages/server/src/routes/api.test.ts and 14 more; checks apps/desktop/src-tauri/src/main.rs.
2. **CI.** On a pull request; on a push to main touching 8 paths; or by hand. Runs packages/server/src/__tests__/domain-fuzz.test.ts, packages/server/src/__tests__/soundscape-engine.test.ts, packages/server/src/routes/api.test.ts and 13 more.
3. **Deploy site to GitHub Pages.** On a pull request touching 2 paths; on a push to main touching 2 paths; or by hand. Runs site/astro.config.mjs and site/src/.
4. **OpenSSF Scorecard.** On a `branch_protection_rule` event; on a schedule (`23 7 * * 1`), Monday at 07:23 UTC; or by hand. Runs no file this map can see.
5. **stillpoint** (the desktop app people install). Runs apps/desktop/src-tauri/src/main.rs.

## What happens through Release

1. The workflow runs apps/desktop/src-tauri/build.rs in desktop, 4 files in server, and packages/ui/src/ and packages/ui/vite.config.ts in ui; it checks apps/desktop/src-tauri/src/main.rs in desktop.
2. It writes to apps/desktop/src-tauri/gen/schemas/.
3. It creates a GitHub release.

## Who reads the results

- **apps/desktop/src-tauri/gen/schemas/** has no reader in this repository.

## The other doors

**CI** runs packages/server/src/__tests__/domain-fuzz.test.ts, packages/server/src/__tests__/soundscape-engine.test.ts, packages/server/src/routes/api.test.ts and 13 more, and uploads coverage to Codecov.

**Deploy site to GitHub Pages** runs site/astro.config.mjs and site/src/, reaches ui, and deploys the site on a push.

**OpenSSF Scorecard** runs no file this map can see and uploads a SARIF report to code scanning.

**stillpoint** (the desktop app people install) runs apps/desktop/src-tauri/src/main.rs.

## What breaks what

- **ui** is imported by 1 part (the site), and by 1 more only from tests; it sits on the path of 3 doors.
- **server** is called over HTTP by 1 part (ui) and sits on the path of 2 doors.
- **desktop** is imported by no other part and sits on the path of 2 doors.
- **apps/desktop/msix/Assets/** is written by desktop and read by desktop; a hand edit reaches every reader.

## What tends to change together

No two source files changed together often enough to name.

Window: 180 days; a pair counts from 3 shared commits, since the window holds fewer than 30 qualifying commits.

## What no test touches

Every code part is imported by at least one test.

4 test files run in no workflow: packages/server/src/engine-manager.test.ts, packages/server/src/presets.test.ts, packages/server/src/state.test.ts and 1 more.

## Written but never read

- **apps/desktop/src-tauri/gen/schemas/** is written by apps/desktop/src-tauri/build.rs (a build script) and read by nothing else in this repository.

## Helpers that look duplicated

No two parts export a helper that looks alike.

## Generated, never hand-edited

- **apps/desktop/msix/Assets/** is written by apps/desktop/msix/gen-assets.mjs.
- **apps/desktop/src-tauri/gen/schemas/** is written by apps/desktop/src-tauri/build.rs (a build script).
- **apps/desktop/src-tauri/icons/** is written by apps/desktop/src-tauri/gen-icons.mjs.

## Hand-authored

People write .github/, the repository root and site/. Nothing in this repository writes to them. The data in .claude/ is written by no code this map names.

## Where to start

.github/workflows/ci.yml → packages/server/src/preset-store.ts → packages/server/src/state.ts

Read those in order to follow one pull request end to end.

## What this map cannot see

- 2 writes and 15 reads go to a path their caller passes, not to this repository.
- 4 test files under `packages/server/src/` are not run by Release and CI on Linux, where the shell expands `**` as one directory level.
- ui calls server over HTTP at 14 routes, a link no import shows: the map draws it, and no door's reach follows it.
- Statistics confidence is low: fewer than 30 qualifying commits in the window, and fewer than 25 source files reach 10 revisions.

Regenerate with `npx --yes @dogfood-lab/atlas map`.
