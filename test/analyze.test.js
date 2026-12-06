import test from "node:test";
import assert from "node:assert/strict";
import { analyzeSource } from "../src/analyze.js";

test("detects an explicit IIFE format in a plain Vite config", () => {
  const findings = analyzeSource("export default { worker: { format: 'iife' } }", "vite.config.js");
  assert.equal(findings.length, 1);
  assert.equal(findings[0].rule, "explicit-iife-worker-format");
  assert.equal(findings[0].file, "vite.config.js");
  assert.equal(findings[0].line, 1);
});

test("detects defineConfig callbacks and TypeScript satisfies syntax", () => {
  const source = `import { defineConfig } from 'vite'
export default defineConfig(({ mode }) => ({
  worker: { format: 'iife' },
})) satisfies import('vite').UserConfig`;
  const findings = analyzeSource(source, "vite.config.ts");
  assert.equal(findings.length, 1);
  assert.equal(findings[0].line, 3);
});

test("detects quoted property keys and direct assignments", () => {
  const source = `export default { 'worker': { ['format']: 'iife' } };
config.worker.format = 'iife';`;
  assert.equal(analyzeSource(source).length, 2);
});

test("does not report ES module worker output", () => {
  assert.deepEqual(analyzeSource("export default { worker: { format: 'es' } }"), []);
});

test("ignores comments, strings, regular expressions, and template text", () => {
  const source = [
    "// worker: { format: 'iife' }",
    'const note = "worker: { format: \'iife\' }";',
    "const pattern = /[{}]worker\.format\s*=\s*'iife'/;",
    "const template = `worker: { format: 'iife' }`;",
    "/* worker.format = 'iife' */",
    "export default { worker: { format: 'es' } };"
  ].join("\n");
  assert.deepEqual(analyzeSource(source), []);
});

test("does not confuse nested unrelated format properties with worker.format", () => {
  const source = "export default { worker: { plugins: [{ format: 'iife' }], format: 'es' } }";
  assert.deepEqual(analyzeSource(source), []);
});

test("detects only the direct format option in the worker object", () => {
  const source = "export default { worker: { plugins: [{ format: 'iife' }], format: 'iife' } }";
  assert.equal(analyzeSource(source).length, 1);
});

test("handles CommonJS config files", () => {
  assert.equal(analyzeSource("module.exports = { worker: { format: 'iife' } }", "vite.config.cjs").length, 1);
});

test("reports multiple settings in source order", () => {
  const source = ["export default {", "  worker: { format: 'iife' },", "};", "config.worker.format = 'iife';"].join("\n");
  assert.deepEqual(analyzeSource(source).map((item) => item.line), [2, 4]);
});

test("rejects non-string input", () => {
  assert.throws(() => analyzeSource(null), TypeError);
});

test("surfaces syntax errors instead of silently returning incomplete results", () => {
  assert.throws(() => analyzeSource("export default { worker: {"), SyntaxError);
});
