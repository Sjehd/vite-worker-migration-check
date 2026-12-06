# Contributing

Issues and pull requests are welcome. High-signal reports and focused regression tests are more useful than speculative findings.

## Development

- Node.js 20 or newer
- npm (use the committed lockfile)

```sh
npm ci
npm test
npm run check
```

## Before opening a pull request

1. Explain the real-world Vite configuration pattern or migration problem.
2. Add a focused regression test for every behavior change, including a negative test where a false positive is possible.
3. Run `npm test` and `npm run check`.
4. Keep the checker conservative. It must not recommend removing IIFE output without evidence that the project's compatibility requirements allow it.
5. Do not execute or import user configuration files as part of static analysis.

## Reporting issues

Include the Vite and Node.js versions, a minimal sanitized config, the exact command, and the observed output. Remove tokens, secrets, private paths, and customer data.

Please do not submit generated or speculative findings as confirmed bugs.
