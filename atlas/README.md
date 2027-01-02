# stillpoint: how it works

Mapped at 2027-01-02 from commit 212d31d by Atlas 1.28.0.

## What this is

7 parts, mostly TypeScript (36 files), JavaScript (5), CSS (3), Astro (2), Rust (2), HTML (1) and PowerShell (1). Work enters through 5 doors; CI and Release each reach 3 parts, and CI is followed because a pull request goes through it. It deploys a site to GitHub Pages. People install the stillpoint desktop app.

## What changed since 2027-01-01 (6fbca72)

- CI's push trigger now also names `.nvmrc` and `rust-toolchain.toml`.
- CI now also runs apps/desktop/msix/build-msix.ps1, apps/desktop/src-tauri/build.rs, packages/server/src/__tests__/ and 5 more.
- CI now also builds packages/server/src/.
- And 4 more changes to doors.
- apps/desktop/src-tauri/Cargo.toml is now read by .github/workflows/ci.yml.
- packages/server/tsconfig.json is now read by .github/workflows/ci.yml and .github/workflows/release.yml.
- 8 files added and 22 changed content, across 5 parts.

## What comes in

1. **CI.** On a pull request; on a push to main touching 10 paths; or by hand. Runs apps/desktop/msix/build-msix.ps1, apps/desktop/src-tauri/build.rs, packages/server/src/__tests__/ and 24 more; builds packages/server/src/.
2. **Release.** When a tag matching `v*` is pushed; or by hand. Runs apps/desktop/src-tauri/build.rs, packages/server/src/__tests__/, packages/server/src/engine-manager.test.ts and 23 more; builds packages/server/src/; checks apps/desktop/src-tauri/src/main.rs.
3. **Deploy site to GitHub Pages.** On a pull request touching 2 paths; on a push to main touching 2 paths; or by hand. Runs site/astro.config.mjs and site/src/.
4. **OpenSSF Scorecard.** On a `branch_protection_rule` event; on a schedule (`23 7 * * 1`), Monday at 07:23 UTC; or by hand. Runs no file this map can see.
5. **stillpoint** (the desktop app people install). Runs apps/desktop/src-tauri/src/main.rs.

## What happens through CI

1. The workflow runs apps/desktop/msix/build-msix.ps1 and apps/desktop/src-tauri/build.rs in desktop, 8 files in server, and packages/ui/src/, packages/ui/tests/ and packages/ui/vite.config.ts in ui; it builds packages/server/src/ in server.
2. It writes to apps/desktop/src-tauri/gen/schemas/.
3. It uploads coverage to Codecov.

## Who reads the results

- **apps/desktop/src-tauri/gen/schemas/** has no reader in this repository.

## The other doors

**Release** runs apps/desktop/src-tauri/build.rs, packages/server/src/__tests__/, packages/server/src/engine-manager.test.ts and 23 more, builds packages/server/src/, checks apps/desktop/src-tauri/src/main.rs, writes to apps/desktop/src-tauri/gen/schemas/, and creates a GitHub release.

**Deploy site to GitHub Pages** runs site/astro.config.mjs and site/src/, reaches ui, and deploys the site on a push.

**OpenSSF Scorecard** runs no file this map can see and uploads a SARIF report to code scanning.

**stillpoint** (the desktop app people install) runs apps/desktop/src-tauri/src/main.rs.

## What breaks what

- **ui** is imported by 1 part (the site), and by 1 more only from tests; it sits on the path of 3 doors.
- **server** is called over HTTP by 1 part (ui) and sits on the path of 2 doors.
- **desktop** is imported by no other part and sits on the path of 3 doors.
- **apps/desktop/msix/Assets/** is written by desktop and read by desktop; a hand edit reaches every reader.

## What tends to change together

No two source files changed together often enough to name.

Window: 180 days; a pair counts from 3 shared commits, since 0 source files reach 10 revisions; the floor rises to 10 when 25 do.

## What no test touches

Every code part is imported by at least one test.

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

.github/workflows/ci.yml → packages/server/src/index.ts → packages/server/src/server.ts → packages/server/src/engine-manager.ts → packages/server/src/state.ts

Read those in order to follow one pull request end to end.

## What this map cannot see

- 1 import could not be resolved: `site/rack-focus.mjs` imports `playwright-core`, which is not declared.
- 2 writes and 17 reads go to a path their caller passes, not to this repository.
- ui calls server over HTTP at 14 routes, a link no import shows: the map draws it, and no door's reach follows it.
- Statistics confidence is low: fewer than 25 source files reach 10 revisions in the window.

Regenerate with `npx --yes @dogfood-lab/atlas map`.
