#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { analyzeSource } from "../src/analyze.js";

const CONFIG_NAMES = ["vite.config.js", "vite.config.mjs", "vite.config.cjs", "vite.config.ts", "vite.config.mts", "vite.config.cts"];

function usage() {
  process.stdout.write("Usage: vite-worker-migration-check [--help] [--version] [--json] [--include-default] [config-file ...]\n" +
    "Parses Vite configs without executing them. --include-default also reports Vite's implicit IIFE default.\n");
}

async function main(args) {
  if (args.includes("--help") || args.includes("-h")) { usage(); return 0; }
  if (args.includes("--version") || args.includes("-v")) {
    const packageJson = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
    process.stdout.write(`${packageJson.version}\n`);
    return 0;
  }
  const json = args.includes("--json");
  const includeDefault = args.includes("--include-default");
  const paths = args.filter((arg) => arg !== "--json" && arg !== "--include-default");
  const files = paths.length ? paths : CONFIG_NAMES;
  const allFindings = [];
  let scanned = 0;
  for (const file of files) {
    try {
      const source = await readFile(resolve(process.cwd(), file), "utf8");
      scanned++;
      allFindings.push(...analyzeSource(source, file, { includeDefault }));
    } catch (error) {
      if (paths.length || error.code !== "ENOENT") {
        process.stderr.write(`Could not read or parse ${file}: ${error.message}\n`);
        return 2;
      }
    }
  }
  if (json) {
    process.stdout.write(JSON.stringify({ scanned, findings: allFindings }, null, 2) + "\n");
  } else if (allFindings.length) {
    for (const finding of allFindings) {
      process.stdout.write(`${finding.file}:${finding.line}: ${finding.severity} ${finding.rule}: ${finding.message}\n`);
    }
    process.stdout.write(`\nFound ${allFindings.length} worker format finding(s) in ${scanned} config file(s).\n`);
  } else if (scanned === 0 && paths.length === 0) {
    process.stdout.write("No default Vite config files found in the current directory.\n");
  } else {
    process.stdout.write(`No worker format findings found in ${scanned} config file(s).\n`);
  }
  return allFindings.some((finding) => finding.severity === "warning") ? 1 : 0;
}

main(process.argv.slice(2)).then((code) => { process.exitCode = code; }).catch((error) => {
  process.stderr.write(`${error.stack || error.message}\n`);
  process.exitCode = 2;
});
