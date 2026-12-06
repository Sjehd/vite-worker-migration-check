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


test("ignores unrelated nested worker objects outside the exported Vite config", () => {
  const source = `const pluginOptions = { worker: { format: 'iife' } };
export default { worker: { format: 'es' } };`;
  assert.deepEqual(analyzeSource(source), []);
});

test("ignores nested worker-shaped objects inside unrelated Vite config sections", () => {
  const source = `export default { server: { worker: { format: 'iife' } }, worker: { format: 'es' } };`;
  assert.deepEqual(analyzeSource(source), []);
});

test("finds worker format inside defineConfig block callbacks", () => {
  const source = `import { defineConfig } from 'vite';
export default defineConfig(() => {
  const unused = true;
  return { worker: { format: 'iife' } };
});`;
  const findings = analyzeSource(source);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].line, 4);
});

test("finds CommonJS default export config wrapped in defineConfig", () => {
  const source = `const { defineConfig } = require('vite');
module.exports = defineConfig({ worker: { format: 'iife' } });`;
  assert.equal(analyzeSource(source, 'vite.config.cjs').length, 1);
});


test("resolves a top-level config constant exported as default", () => {
  const source = `const config = defineConfig({ worker: { format: 'iife' } });
export default config;`;
  assert.equal(analyzeSource(source).length, 1);
});

test("resolves a plain config constant with TypeScript type annotation", () => {
  const source = `const config: import('vite').UserConfig = { worker: { format: 'iife' } };
export default config;`;
  assert.equal(analyzeSource(source, 'vite.config.ts').length, 1);
});


test("does not mistake nested helper-function returns for the Vite config", () => {
  const source = `import { defineConfig } from 'vite';
export default defineConfig(() => {
  function helper() { return { worker: { format: 'iife' } }; }
  return { worker: { format: 'es' } };
});`;
  assert.deepEqual(analyzeSource(source), []);
});


test("reports Vite's documented implicit IIFE default only when requested", () => {
  const source = `export default {
  build: { sourcemap: true },
};`;
  assert.deepEqual(analyzeSource(source), []);
  const findings = analyzeSource(source, 'vite.config.ts', { includeDefault: true });
  assert.equal(findings.length, 1);
  assert.equal(findings[0].rule, 'implicit-default-iife-worker-format');
  assert.equal(findings[0].severity, 'info');
  assert.equal(findings[0].line, 1);
});

test("does not report implicit default when a worker format is explicitly set to es", () => {
  const source = `export default { worker: { format: 'es' } };`;
  assert.deepEqual(analyzeSource(source, 'vite.config.ts', { includeDefault: true }), []);
});

test("does not infer the default when worker.format is dynamic", () => {
  const source = `export default { worker: { format: process.env.WORKER_FORMAT } };`;
  assert.deepEqual(analyzeSource(source, 'vite.config.ts', { includeDefault: true }), []);
});


test("does not infer the implicit default from a spread-based worker config", () => {
  const source = `const workerOptions = getWorkerOptions();
export default { worker: { ...workerOptions } };`;
  assert.deepEqual(analyzeSource(source, 'vite.config.ts', { includeDefault: true }), []);
});

test("does not report the implicit default when a direct assignment configures worker.format", () => {
  const source = `export default {};
config.worker.format = 'iife';`;
  const findings = analyzeSource(source, 'vite.config.js', { includeDefault: true });
  assert.equal(findings.length, 1);
  assert.equal(findings[0].rule, 'explicit-iife-worker-format');
});


test("ignores worker.format writes on unrelated non-config objects", () => {
  const source = `pluginOptions.worker.format = 'iife';`;
  assert.deepEqual(analyzeSource(source), []);
});

test("detects computed worker property assignment on a named config object", () => {
  const source = `viteConfig['worker'].format = 'iife';`;
  assert.equal(analyzeSource(source).length, 1);
});


test("resolves a named config re-exported as the default export", () => {
  const source = `const config = { worker: { format: 'iife' } };
export { config as default };`;
  assert.equal(analyzeSource(source).length, 1);
});


test("uses the last duplicate worker.format property", () => {
  const source = `export default { worker: { format: 'iife', format: 'es' } };`;
  assert.deepEqual(analyzeSource(source), []);
});

test("does not report an IIFE value that a later worker spread can override", () => {
  const source = `export default { worker: { format: 'iife', ...workerOverrides } };`;
  assert.deepEqual(analyzeSource(source), []);
});

test("reports IIFE when an explicit format follows a worker spread", () => {
  const source = `export default { worker: { ...workerDefaults, format: 'iife' } };`;
  assert.equal(analyzeSource(source).length, 1);
});

test("uses the last duplicate worker object", () => {
  const source = `export default { worker: { format: 'iife' }, worker: { format: 'es' } };`;
  assert.deepEqual(analyzeSource(source), []);
});

test("does not report an IIFE worker object that a later root spread can replace", () => {
  const source = `export default { worker: { format: 'iife' }, ...configOverrides };`;
  assert.deepEqual(analyzeSource(source), []);
});

test("does not infer the implicit default when a root spread may provide worker options", () => {
  const source = `export default { ...configOverrides };`;
  assert.deepEqual(analyzeSource(source, 'vite.config.ts', { includeDefault: true }), []);
});
