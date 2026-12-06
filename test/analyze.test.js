import test from "node:test";
import assert from "node:assert/strict";
import { analyzeSource } from "../src/analyze.js";

test("detects an explicit IIFE format in a worker object", () => {
  const findings = analyzeSource(
    "export default { worker: { format: 'iife' } }",
    "vite.config.js"
  );
  assert.equal(findings.length, 1);
  assert.equal(findings[0].rule, "legacy-worker-format");
  assert.equal(findings[0].file, "vite.config.js");
  assert.equal(findings[0].line, 1);
});

test("detects direct worker.format assignment", () => {
  const findings = analyzeSource("config.worker.format = \"iife\";");
  assert.equal(findings.length, 1);
  assert.equal(findings[0].setting, "worker.format");
});

test("does not report the modern ES format", () => {
  assert.deepEqual(analyzeSource("export default { worker: { format: 'es' } }"), []);
});

test("ignores comments and string contents", () => {
  const source = [
    "// worker: { format: 'iife' }",
    "const note = \"worker: { format: 'iife' }\";",
    "/* worker.format = 'iife' */",
    "export default { worker: { format: 'es' } };"
  ].join("\n");
  assert.deepEqual(analyzeSource(source), []);
});

test("ignores nested unrelated format properties inside worker options", () => {
  const source = "export default { worker: { plugins: [{ format: 'iife' }], format: 'es' } }";
  assert.deepEqual(analyzeSource(source), []);
});

test("handles braces inside string literals", () => {
  const source = "export default { worker: { note: '}', format: 'iife' } }";
  const findings = analyzeSource(source);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].setting, "worker.format");
});

test("reports multiple literal worker settings once each", () => {
  const source = [
    "export default {",
    "  worker: { format: 'iife' },",
    "};",
    "config.worker.format = 'iife';"
  ].join("\n");
  const findings = analyzeSource(source);
  assert.equal(findings.length, 2);
  assert.deepEqual(findings.map((item) => item.line), [2, 4]);
});

test("rejects non-string input", () => {
  assert.throws(() => analyzeSource(null), TypeError);
});
