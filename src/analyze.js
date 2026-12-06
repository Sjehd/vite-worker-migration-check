import { parse } from "@babel/parser";

const PARSER_PLUGINS = ["typescript", "jsx", "decorators-legacy", "importAttributes"];

function propertyName(node) {
  if (!node) return undefined;
  if (!node.computed && node.type === "Identifier") return node.name;
  if (node.type === "StringLiteral" || node.type === "NumericLiteral") return String(node.value);
  if (node.type === "TemplateLiteral" && node.expressions.length === 0) {
    return node.quasis[0]?.value.cooked;
  }
  return undefined;
}

function stringValue(node) {
  if (node?.type === "StringLiteral") return node.value;
  if (node?.type === "TemplateLiteral" && node.expressions.length === 0) {
    return node.quasis[0]?.value.cooked;
  }
  return undefined;
}

function isWorkerFormatAssignment(node) {
  if (node.type !== "AssignmentExpression" || propertyName(node.left?.property) !== "format") {
    return false;
  }
  const object = node.left.object;
  if (object?.type === "Identifier" && object.name === "worker") return true;
  return object?.type === "MemberExpression" && propertyName(object.property) === "worker";
}

function walk(node, visit) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) walk(item, visit);
    return;
  }
  if (typeof node.type === "string") visit(node);
  for (const [key, value] of Object.entries(node)) {
    if (key === "loc" || key === "start" || key === "end" || key === "extra" || key === "comments" || key === "tokens") continue;
    if (value && typeof value === "object") walk(value, visit);
  }
}

export function analyzeSource(source, file = "vite.config") {
  if (typeof source !== "string") throw new TypeError("source must be a string");

  const ast = parse(source, {
    sourceType: "unambiguous",
    sourceFilename: file,
    plugins: PARSER_PLUGINS,
    allowReturnOutsideFunction: true
  });
  const findings = [];
  const seen = new Set();

  const addFinding = (node, setting) => {
    const offset = node.start;
    if (seen.has(offset)) return;
    seen.add(offset);
    findings.push({
      rule: "explicit-iife-worker-format",
      severity: "warning",
      file,
      line: node.loc.start.line,
      setting,
      message: "This explicitly pins worker output to IIFE. Review this pin during an ES-module worker migration; do not remove it without compatibility testing."
    });
  };

  walk(ast, (node) => {
    if (node.type === "ObjectProperty" && propertyName(node.key) === "worker" && node.value?.type === "ObjectExpression") {
      for (const option of node.value.properties) {
        if (option.type === "ObjectProperty" && propertyName(option.key) === "format" && stringValue(option.value) === "iife") {
          addFinding(option.value, "worker.format");
        }
      }
    }
    if (isWorkerFormatAssignment(node) && stringValue(node.right) === "iife") {
      addFinding(node.right, "worker.format");
    }
  });

  return findings.sort((a, b) => a.line - b.line || a.setting.localeCompare(b.setting));
}
