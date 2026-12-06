# vite-worker-migration-check

[![CI](https://github.com/Sjehd/vite-worker-migration-check/actions/workflows/ci.yml/badge.svg)](https://github.com/Sjehd/vite-worker-migration-check/actions/workflows/ci.yml)

A small CLI that parses Vite JavaScript and TypeScript config files and reports explicit `worker.format: 'iife'` selections.

It is intended for teams reviewing a move to ES-module workers. It does **not** claim that IIFE output is deprecated or safe to remove: Vite supports both `es` and `iife`, and compatibility depends on the project's supported browsers and deployment environment.

## Install

The package is not published to the npm registry yet. Install the tagged GitHub release directly:

```sh
npm install --save-dev github:Sjehd/vite-worker-migration-check#v0.2.2
```

Then run:

```sh
npx vite-worker-migration-check
```

By default it checks standard Vite config filenames in the current directory. Pass explicit paths for custom names:

```sh
npx vite-worker-migration-check ./config/vite.web.config.ts
npx vite-worker-migration-check --json
```

Exit codes: `0` no explicit IIFE selection found; `1` one or more found; `2` a config could not be read or parsed.

## GitHub Actions

Use the composite action in a workflow after checking out your repository. Pin the version explicitly:

```yaml
- uses: actions/checkout@v4
- uses: Sjehd/vite-worker-migration-check@v0.2.2
  with:
    version: v0.2.2
    # config: ./config/vite.config.ts # optional custom path
```

The action installs the selected tagged release in the runner temporary directory and scans the checked-out workspace. It does not modify your project's package manifest or lockfile.

## Detection

- `worker: { format: 'iife' }` in object-literal config options
- quoted or computed literal keys such as `'worker'` and `['format']`
- direct assignments such as `config.worker.format = 'iife'`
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
