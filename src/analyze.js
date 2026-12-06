/**
 * Finds explicit legacy Vite worker format settings without evaluating config code.
 * This intentionally supports only literal object properties and direct assignments.
 */

function tokenize(source) {
  const tokens = [];
  let i = 0;

  while (i < source.length) {
    const ch = source[i];

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (ch === "/" && source[i + 1] === "/") {
      i += 2;
      while (i < source.length && source[i] !== "\n") i++;
      continue;
    }

    if (ch === "/" && source[i + 1] === "*") {
      i += 2;
      while (i < source.length && !(source[i] === "*" && source[i + 1] === "/")) i++;
      i = Math.min(source.length, i + 2);
      continue;
    }

    if (ch === "'" || ch === '"' || ch === "`") {
      const quote = ch;
      const start = i++;
      let value = "";
      let closed = false;
      while (i < source.length) {
        const current = source[i++];
        if (current === "\\") {
          if (i < source.length) value += source[i++];
          continue;
        }
        if (current === quote) {
          closed = true;
          break;
        }
        value += current;
      }
      tokens.push({ type: "string", value: closed ? value : "", start });
      continue;
    }

    if (/[A-Za-z_$]/.test(ch)) {
      const start = i++;
      while (i < source.length && /[A-Za-z0-9_$]/.test(source[i])) i++;
      tokens.push({ type: "identifier", value: source.slice(start, i), start });
      continue;
    }

    tokens.push({ type: "punctuator", value: ch, start: i });
    i++;
  }

  return tokens;
}

function matchingBrace(tokens, openIndex) {
  let depth = 0;
  for (let i = openIndex; i < tokens.length; i++) {
    if (tokens[i].type !== "punctuator") continue;
    if (tokens[i].value === "{") depth++;
    if (tokens[i].value === "}") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function lineAt(source, offset) {
  return source.slice(0, offset).split("\n").length;
}

export function analyzeSource(source, file = "vite.config") {
  if (typeof source !== "string") {
    throw new TypeError("source must be a string");
  }

  const tokens = tokenize(source);
  const findings = [];
  const seen = new Set();

  const addFinding = (token, setting) => {
    if (seen.has(token.start)) return;
    seen.add(token.start);
    findings.push({
      rule: "legacy-worker-format",
      severity: "warning",
      file,
      line: lineAt(source, token.start),
      setting,
      message:
        "Explicit worker.format: 'iife' opts into Vite's legacy IIFE worker output. " +
        "Review whether this compatibility setting is still required; do not remove it blindly."
    });
  };

  for (let i = 0; i < tokens.length; i++) {
    // worker: { format: 'iife' }; inspect only direct properties of this object.
    if (
      tokens[i].type === "identifier" &&
      tokens[i].value === "worker" &&
      tokens[i + 1]?.value === ":" &&
      tokens[i + 2]?.value === "{"
    ) {
      const close = matchingBrace(tokens, i + 2);
      if (close === -1) continue;

      let nestedDepth = 0;
      for (let j = i + 3; j < close - 2; j++) {
        if (tokens[j].type === "punctuator" && tokens[j].value === "{") {
          nestedDepth++;
          continue;
        }
        if (tokens[j].type === "punctuator" && tokens[j].value === "}") {
          nestedDepth--;
          continue;
        }

        if (
          nestedDepth === 0 &&
          tokens[j].type === "identifier" &&
          tokens[j].value === "format" &&
          tokens[j + 1]?.value === ":" &&
          tokens[j + 2]?.type === "string" &&
          tokens[j + 2].value === "iife"
        ) {
          addFinding(tokens[j + 2], "worker.format");
        }
      }
    }

    // worker.format = 'iife'
    if (
      tokens[i].type === "identifier" &&
      tokens[i].value === "worker" &&
      tokens[i + 1]?.value === "." &&
      tokens[i + 2]?.value === "format" &&
      tokens[i + 3]?.value === "=" &&
      tokens[i + 4]?.type === "string" &&
      tokens[i + 4].value === "iife"
    ) {
      addFinding(tokens[i + 4], "worker.format");
    }
  }

  return findings.sort((a, b) => a.line - b.line);
}
