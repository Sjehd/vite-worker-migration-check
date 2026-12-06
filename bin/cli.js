#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { analyzeSource } from "../src/analyze.js";

const CONFIG_NAMES = [
  "vite.config.js",
  "vite.config.mjs",
  "vite.config.cjs",
  "vite.config.ts",
  "vite.config.mts",
  "vite.config.cts"
];

function usage() {
  process.stdout.write(
    "Usage: vite-worker-migration-check [--json] [config-file ...]\n" +
    "Checks literal Vite worker.format settings without executing config files.\n"
  );
}

async function main(args) {
  if (args.includes("--help") || args.includes("-h")) {
    usage();
    return 0;
  }

  const json = args.includes("--json");
  const paths = args.filter((arg) => arg !== "--json");
  const files = paths.length ? paths : CONFIG_NAMES;
  const allFindings = [];
  let scanned = 0;

  for (const file of files) {
    try {
      const source = await readFile(resolve(process.cwd(), file), "utf8");
      scanned++;
      allFindings.push(...analyzeSource(source, file));
    } catch (error) {
      if (paths.length || error.code !== "ENOENT") {
        process.stderr.write(`Could not read ${file}: ${error.message}\n`);
        return 2;
      }
    }
  }

  if (json) {
    process.stdout.write(JSON.stringify({ scanned, findings: allFindings }, null, 2) + "\n");
  } else if (allFindings.length) {
    for (const finding of allFindings) {
      process.stdout.write(
        `${finding.file}:${finding.line}: warning ${finding.rule}: ${finding.message}\n`
      );
    }
    process.stdout.write(
      `\nFound ${allFindings.length} legacy worker setting(s) in ${scanned} config file(s).\n`
    );
  } else {
    process.stdout.write(`No explicit legacy worker format settings found in ${scanned} config file(s).\n`);
  }

  return allFindings.length ? 1 : 0;
}

main(process.argv.slice(2))
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error) => {
    process.stderr.write(`${error.stack || error.message}\n`);
    process.exitCode = 2;
  });
