# Changelog

## Unreleased

- Validate composite-action version inputs as semantic version tags before cloning, and add a regression smoke test for malformed option-like values.

## Unreleased

- Restrict direct worker-format assignment heuristics to conventional Vite config variable names, preventing unrelated objects from suppressing implicit-default findings or creating false positives.
- Add regression coverage for unrelated plugin configuration and standalone worker objects.

## 0.4.2

- Clarify that npm 12's `allow-git=root` must be saved in the consuming project's `.npmrc` for repeatable `npm ci` installs.
- Align install and GitHub Action examples with v0.4.2.
- Expand reusable action smoke coverage to Ubuntu, Windows, and macOS.
- Honor JavaScript object precedence: last duplicate keys win, and later spreads can override earlier worker settings.
- Support TypeScript `satisfies` and `as const` wrappers on worker options and format literals.
- Document the independent upstream Vite context and the scope of the 188-config compatibility spot check.

## 0.4.1

- Make the composite action clone its pinned release tag and install from its lockfile, avoiding npm 12 Git-dependency policy failures.
- Give every composite-action invocation a unique temporary checkout so multiple uses in one workflow do not collide.
- Upgrade GitHub Actions dependencies to v7 to avoid the deprecated Node 20 action runtime.
- Document the least-privilege `--allow-git=root` option for direct GitHub installs on npm 12.
- Update Babel parser to 7.29.17 while retaining Node 20 compatibility; major Babel 8 updates are intentionally deferred.
- Add `--version`/`-v` and a clear message when no default Vite config file is found.
- Expand CLI regression coverage to 34 tests.

## 0.4.0

- Add opt-in `--include-default` reporting for Vite's documented implicit `worker.format: 'iife'` default.
- Keep implicit-default findings informational so they do not fail CI; explicit IIFE selections remain warnings.
- Avoid inferring the default when worker settings are dynamic, spread-based, or configured by direct assignment.
- Expose the default-aware check through the reusable GitHub Action.
- Reduce false positives by limiting object-literal checks to recognizable exported Vite config objects and supported `defineConfig` wrappers.
- Resolve simple top-level config constants and ignore nested helper-function returns.
- Expand regression coverage to 32 tests and add Node 26 to CI.

## 0.2.2

- Add a reusable composite GitHub Action for CI adoption.
- Add an end-to-end smoke workflow for the action.

## 0.2.1

- Correct installation instructions to use the tagged GitHub release while the npm package remains unpublished.
- Add a changelog, Dependabot configuration, security policy, and CI status badge.

## 0.2.0

- Replace the hand-written tokenizer with the Babel JavaScript/TypeScript parser.
- Add AST-based detection, syntax-error reporting, CLI integration tests, and cross-platform CI.

## 0.1.0

- Initial conservative static checker and CLI.
