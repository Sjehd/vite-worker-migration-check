# vite-worker-migration-check

A small, dependency-free CLI for finding explicit legacy `worker.format: 'iife'` settings in Vite configuration files.

Vite's worker output format is moving toward ES modules as the default. Some projects may still intentionally select IIFE output for compatibility reasons. This checker identifies literal IIFE settings so maintainers can review them during a Vite upgrade.

## Install

```sh
npm install --save-dev vite-worker-migration-check
```

## Run

```sh
npx vite-worker-migration-check
```

Pass config paths explicitly:

```sh
npx vite-worker-migration-check vite.config.ts packages/example/vite.config.js
```

Machine-readable output:

```sh
npx vite-worker-migration-check --json
```

The command exits with:
- `0` when no matching settings are found;
- `1` when at least one explicit IIFE setting is found;
- `2` when a supplied file cannot be read or an unexpected error occurs.

## Scope and limitations

This is a conservative static check. It does not execute configuration files, load plugins, resolve imported values, or attempt to understand arbitrary JavaScript/TypeScript expressions. It detects literal `worker: { format: 'iife' }` properties and direct `worker.format = 'iife'` assignments. Computed or dynamically generated configuration requires manual review.

A finding is a review prompt, not an instruction to change the setting. Keep IIFE output if your supported environments or downstream integrations require it.

## Development

Requires Node.js 20 or newer.

```sh
npm test
npm run check
```

## License

MIT.
