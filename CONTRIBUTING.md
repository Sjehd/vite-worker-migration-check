# Contributing

Issues and pull requests are welcome.

Before opening a pull request:

1. Explain the real-world Vite configuration pattern or migration problem.
2. Add a focused regression test for every behavior change.
3. Run `npm test` and `npm run check`.
4. Keep the checker conservative. It must not recommend removing IIFE output without evidence that the project's compatibility requirements allow it.

Please do not submit generated or speculative findings as confirmed bugs.
