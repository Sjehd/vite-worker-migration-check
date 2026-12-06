# Changelog

## 0.3.0

- Restrict object-literal findings to recognizable exported Vite config objects, reducing false positives from unrelated nested objects.
- Resolve simple top-level config constants exported as default.
- Support `defineConfig` callbacks with block returns while ignoring returns inside nested helper functions.
- Expand regression coverage to 23 tests.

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
