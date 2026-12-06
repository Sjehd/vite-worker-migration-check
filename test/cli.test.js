import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const cli = resolve("bin/cli.js");
function runCli(files, args = []) {
  const cwd = mkdtempSync(join(tmpdir(), "vite-worker-check-"));
  try {
    for (const [name, content] of Object.entries(files)) {
      const path = join(cwd, name);
      mkdirSync(join(path, ".."), { recursive: true });
      writeFileSync(path, content);
    }
    return spawnSync(process.execPath, [cli, ...args], { cwd, encoding: "utf8" });
  } finally { rmSync(cwd, { recursive: true, force: true }); }
}

test("CLI emits JSON findings and exit code 1", () => {
  const result = runCli({ "vite.config.ts": "export default { worker: { format: 'iife' } }" }, ["--json"]);
  assert.equal(result.status, 1);
  const output = JSON.parse(result.stdout);
  assert.equal(output.scanned, 1);
  assert.equal(output.findings.length, 1);
});

test("CLI exits 0 when no default config exists", () => {
  const result = runCli({});
  assert.equal(result.status, 0);
  assert.match(result.stdout, /No default Vite config files found/);
});

test("CLI exits 2 for a missing explicit config path", () => {
  const result = runCli({}, ["missing.config.ts"]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Could not read or parse/);
});

test("CLI exits 2 for invalid config syntax", () => {
  const result = runCli({ "vite.config.js": "export default { worker: {" });
  assert.equal(result.status, 2);
});


test("CLI parses config without executing its top-level code", () => {
  const source = "throw new Error('config must not execute');\nexport default { worker: { format: 'iife' } }";
  const result = runCli({ "vite.config.js": source });
  assert.equal(result.status, 1);
  assert.match(result.stdout, /explicit-iife-worker-format/);
  assert.doesNotMatch(result.stderr, /config must not execute/);
});


test("CLI reports the implicit Vite default when --include-default is passed", () => {
  const result = runCli({ "vite.config.js": "export default { build: { sourcemap: true } }" }, ["--include-default"]);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /implicit-default-iife-worker-format/);
});


test("CLI prints its package version with --version", () => {
  const result = runCli({}, ["--version"]);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /^\d+\.\d+\.\d+\n$/);
});

test("CLI accepts -v as a version alias", () => {
  const result = runCli({}, ["-v"]);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /^\d+\.\d+\.\d+\n$/);
});
