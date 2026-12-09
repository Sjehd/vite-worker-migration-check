# vite-worker-migration-check

[![CI](https://github.com/Sjehd/vite-worker-migration-check/actions/workflows/ci.yml/badge.svg)](https://github.com/Sjehd/vite-worker-migration-check/actions/workflows/ci.yml)

A small CLI that parses Vite JavaScript and TypeScript config files, reports explicit `worker.format: 'iife'` selections, and can optionally flag Vite's implicit default.

It is intended for teams reviewing a move to ES-module workers. It does **not** claim that IIFE output is deprecated or safe to remove: Vite supports both `es` and `iife`, and compatibility depends on the project's supported browsers and deployment environment.

## Project context

This is an independent community utility, not an official Vite project and not endorsed by the Vite team. It was built alongside the upstream discussion about changing Vite's worker output default from IIFE to ES modules: [Vite PR #24331](https://github.com/vitejs/vite/pull/24331). The referenced PR was closed without merge after a maintainer noted that Vite 9 was not ready. This tool remains independent and does not assume that the proposed default change will land.

The parser was also checked against 188 public Vite config files from Vite, Vitest, Vue, and SvelteKit. That one-time compatibility scan produced zero parser errors. It is a syntax-compatibility spot check, not proof of semantic correctness, adoption, or downstream dependence.

## Install

The package is not published to the npm registry yet. Install the tagged GitHub release directly. npm 12 disables Git dependencies by default. In the consuming project, create and commit a `.npmrc` file containing this least-privilege setting ([npm documentation](https://docs.npmjs.com/cli/using-npm/config#allow-git)): 

```ini
allow-git=root
```

Then install the tagged release:

```sh
npm install --save-dev github:Sjehd/vite-worker-migration-check#v0.4.2
```

Then run:

```sh
npx vite-worker-migration-check
```

By default it checks standard Vite config filenames in the current directory. Pass explicit paths for custom names:

```sh
npx vite-worker-migration-check ./config/vite.web.config.ts
npx vite-worker-migration-check --version
npx vite-worker-migration-check --json
npx vite-worker-migration-check --include-default
```

Exit codes: `0` no warning findings (informational findings are allowed); `1` one or more explicit IIFE settings found; `2` a config could not be read or parsed.

`--include-default` also reports an informational finding when a statically recognized config does not set `worker.format`. The current [Vite worker options documentation](https://vite.dev/config/worker-options#worker-format) lists `iife` as the default. This mode is opt-in because not every project uses workers; it does not prove that the application actually creates one.

## GitHub Actions

Use the composite action in a workflow after checking out your repository. Pin the version explicitly:

```yaml
- uses: actions/checkout@v7
- uses: Sjehd/vite-worker-migration-check@v0.4.2
  with:
    version: v0.4.2
    # include-default: true # optional informational check for Vite's implicit IIFE default
    # config: ./config/vite.config.ts # optional custom path
```

The action clones the selected tagged release into a unique runner temporary directory, installs its locked registry dependencies, and scans the checked-out workspace. It does not modify your project's package manifest, lockfile, or npm Git-dependency policy. Set `include-default: true` to report Vite's implicit IIFE default as an informational finding.

## Detection

- `worker: { format: 'iife' }` in object-literal config options
- quoted or computed literal keys such as `'worker'` and `['format']`
- common `defineConfig(...)` calls, arrow/function callbacks, TypeScript `satisfies`, CommonJS exports, and top-level config constants exported by name
- direct assignments such as `config.worker.format = 'iife'`

The checker uses the Babel parser for JavaScript/TypeScript syntax. It never imports, evaluates, or executes the config file. Parse errors are surfaced rather than silently producing incomplete results.

## Scope and limitations

This is a conservative static check, not a complete semantic evaluator for Vite configuration. Object-literal checks are limited to recognizable exported Vite config objects and supported `defineConfig` wrappers; unrelated nested objects are ignored. It follows simple top-level local constants, but does not resolve imported constants, environment-dependent branches, arbitrary computed values, helper-function return values, or plugin-generated config. Direct `worker.format` assignments are reported as explicit writes. Run it against Vite config files only.

A finding is a prompt for human review, not an automatic migration instruction. Check browser support policy and worker runtime requirements before changing the setting.

## Development

```sh
npm ci
npm test
npm run check
```

## License

MIT
