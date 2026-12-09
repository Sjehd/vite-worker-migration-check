import test from "node:test";
import assert from "node:assert/strict";
import { analyzeSource } from "../src/analyze.js";

test("unrelated plugin config assignments do not suppress the implicit Vite default", () => {
  const source = "const pluginConfig = {};\npluginConfig.worker.format = 'es';\nexport default { build: { sourcemap: true } };";
  const findings = analyzeSource(source, "vite.config.ts", { includeDefault: true });
  assert.equal(findings.length, 1);
  assert.equal(findings[0].rule, "implicit-default-iife-worker-format");
});

test("standalone worker object assignments are not treated as Vite config assignments", () => {
  const source = "const worker = {};\nworker.format = 'iife';\nexport default { build: {} };";
  assert.deepEqual(analyzeSource(source), []);
});

test("conventional Vite config variable assignments are still detected", () => {
  const source = "viteConfig['worker'].format = 'iife';";
  const findings = analyzeSource(source);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].rule, "explicit-iife-worker-format");
});
