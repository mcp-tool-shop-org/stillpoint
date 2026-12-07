# Contributing to Stillpoint

Thank you for your interest in contributing to Stillpoint!

## Prerequisites

- **Node.js 20+** (CI runs Node 22)
- **npm** (uses the committed `package-lock.json` via `npm ci`)
- **Rust / Cargo** (only if modifying the Tauri desktop shell under `apps/desktop/src-tauri`)

## Local Development

```bash
npm ci
npm run verify
```

`npm run verify` runs the test suite (including property-based fuzz tests) and builds `@stillpoint/ui`.

Additional checks run in CI:

```bash
npx tsc --noEmit --project packages/ui/tsconfig.json
npm audit --audit-level=high
npx --yes @dogfood-lab/atlas@1.28.0 check
```

If you add, rename, or remove files across packages, refresh the repository map under `atlas/` so `atlas check` passes.

For documentation site changes under `site/`:

```bash
cd site
npm ci
npm run build
```

## Pull Request Guidelines

1. Branch from `main` and keep changes focused on a single concern.
2. Add or update unit and property-based tests for any behavior or validation change.
3. Ensure `npm run verify`, `tsc --noEmit`, `npm audit --audit-level=high`, and `atlas check` pass before opening a pull request.
4. Update `CHANGELOG.md` when making user-visible changes.

## Reporting Bugs & Feature Requests

Open a GitHub issue with clear reproduction steps, expected vs. actual behavior, and your Node.js / OS version.

## Security Vulnerabilities

Please **do not** report security vulnerabilities through public GitHub issues. Follow the disclosure process in [SECURITY.md](SECURITY.md).

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).
