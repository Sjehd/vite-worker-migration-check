import { parse } from "@babel/parser";

const PARSER_PLUGINS = ["typescript", "jsx", "decorators-legacy", "importAttributes"];
const CONFIG_WRAPPERS = new Set(["defineConfig"]);

function propertyName(node) {
  if (!node) return undefined;
  if (!node.computed && node.type === "Identifier") return node.name;
  if (node.type === "StringLiteral" || node.type === "NumericLiteral") return String(node.value);
  if (node.type === "TemplateLiteral" && node.expressions.length === 0) return node.quasis[0]?.value.cooked;
  return undefined;
}

function stringValue(node) {
  if (node?.type === "StringLiteral") return node.value;
  if (node?.type === "TemplateLiteral" && node.expressions.length === 0) return node.quasis[0]?.value.cooked;
  return undefined;
}

function unwrap(node) {
  let current = node;
  while (current && ["TSAsExpression", "TSSatisfiesExpression", "TSTypeAssertion", "TSNonNullExpression", "ParenthesizedExpression", "AwaitExpression"].includes(current.type)) {
    current = current.expression;
  }
  return current;
}

function walk(node, visit) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) walk(item, visit);
    return;
  }
  if (typeof node.type === "string") visit(node);
  for (const [key, value] of Object.entries(node)) {
    if (["loc", "start", "end", "extra", "comments", "tokens"].includes(key)) continue;
    if (value && typeof value === "object") walk(value, visit);
  }
}

function isDefineConfigCall(node) {
  const callee = node?.callee;
  return callee?.type === "Identifier" && CONFIG_WRAPPERS.has(callee.name)
    || callee?.type === "MemberExpression" && CONFIG_WRAPPERS.has(propertyName(callee.property));
}

function collectReturnedConfigExpressions(block, output, declarations, resolving) {
  const visitStatements = (node, isRoot = false) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const item of node) visitStatements(item);
      return;
    }
    if (!isRoot && ["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"].includes(node.type)) return;
    if (node.type === "ReturnStatement" && node.argument) {
      collectConfigObjects(node.argument, output, declarations, resolving);
      return;
    }
    for (const [key, value] of Object.entries(node)) {
      if (["loc", "start", "end", "extra", "comments", "tokens"].includes(key)) continue;
      if (value && typeof value === "object") visitStatements(value);
    }
  };
  visitStatements(block, true);
}

function collectConfigObjects(expression, output, declarations = new Map(), resolving = new Set()) {
  const node = unwrap(expression);
  if (!node) return;
  if (node.type === "Identifier" && declarations.has(node.name) && !resolving.has(node.name)) {
    resolving.add(node.name);
    collectConfigObjects(declarations.get(node.name), output, declarations, resolving);
    resolving.delete(node.name);
    return;
  }
  if (node.type === "ObjectExpression") {
    output.push(node);
    return;
  }
  if (node.type === "CallExpression" && isDefineConfigCall(node)) {
    for (const argument of node.arguments) collectConfigObjects(argument, output, declarations, resolving);
    return;
  }
  if (node.type === "ArrowFunctionExpression" || node.type === "FunctionExpression") {
    if (node.body.type !== "BlockStatement") {
      collectConfigObjects(node.body, output, declarations, resolving);
    } else {
      collectReturnedConfigExpressions(node.body, output, declarations, resolving);
    }
    return;
  }
  if (node.type === "ConditionalExpression") {
    collectConfigObjects(node.consequent, output, declarations, resolving);
    collectConfigObjects(node.alternate, output, declarations, resolving);
    return;
  }
  if (node.type === "LogicalExpression") {
    collectConfigObjects(node.left, output, declarations, resolving);
    collectConfigObjects(node.right, output, declarations, resolving);
    return;
  }
  if (node.type === "SequenceExpression" && node.expressions.length) {
    collectConfigObjects(node.expressions.at(-1), output, declarations, resolving);
  }
}

function isWorkerFormatAssignment(node) {
  if (node.type !== "AssignmentExpression" || propertyName(node.left?.property) !== "format") return false;
  const object = node.left.object;
  if (object?.type === "Identifier" && object.name === "worker") return true;
  if (object?.type !== "MemberExpression" || propertyName(object.property) !== "worker") return false;
  let root = object.object;
  while (root?.type === "MemberExpression") root = root.object;
  return root?.type === "Identifier" && /config/i.test(root.name);
}

function getConfigExpressions(ast) {
  const expressions = [];
  const declarations = new Map();
  for (const statement of ast.program.body) {
    if (statement.type === "VariableDeclaration") {
      for (const declaration of statement.declarations) {
        if (declaration.id.type === "Identifier" && declaration.init) declarations.set(declaration.id.name, declaration.init);
      }
    }
  }
  for (const statement of ast.program.body) {
    if (statement.type === "ExportDefaultDeclaration") {
      expressions.push(statement.declaration);
      continue;
    }
    if (statement.type === "ExportNamedDeclaration") {
      for (const specifier of statement.specifiers) {
        if (specifier.type === "ExportSpecifier" && propertyName(specifier.exported) === "default") expressions.push(specifier.local);
      }
      continue;
    }
    if (statement.type !== "ExpressionStatement" || statement.expression.type !== "AssignmentExpression") continue;
    const assignment = statement.expression;
    const left = assignment.left;
    const isModuleExports = left?.type === "MemberExpression"
      && left.object?.type === "Identifier" && left.object.name === "module"
      && propertyName(left.property) === "exports";
    const isExportsDefault = left?.type === "MemberExpression"
      && left.object?.type === "Identifier" && left.object.name === "exports"
      && propertyName(left.property) === "default";
    if (isModuleExports || isExportsDefault) expressions.push(assignment.right);
  }
  return { expressions, declarations };
}

export function analyzeSource(source, file = "vite.config", options = {}) {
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
    if (seen.has(node.start)) return;
    seen.add(node.start);
    findings.push({
      rule: "explicit-iife-worker-format",
      severity: "warning",
      file,
      line: node.loc.start.line,
      setting,
      message: "This explicitly pins worker output to IIFE. Review this pin during an ES-module worker migration; do not remove it without compatibility testing."
    });
  };

  const addImplicitDefaultFinding = (anchor) => {
    const offset = anchor.start;
    if (seen.has(offset)) return;
    seen.add(offset);
    findings.push({
      rule: "implicit-default-iife-worker-format",
      severity: "info",
      file,
      line: anchor.loc.start.line,
      setting: "worker.format (Vite default)",
      message: "No static worker.format is configured. Vite currently documents iife as the default; if this project uses workers, review whether es is appropriate for its browser and runtime support."
    });
  };
  const configObjects = [];
  const { expressions, declarations } = getConfigExpressions(ast);
  for (const expression of expressions) collectConfigObjects(expression, configObjects, declarations);
  let hasDirectFormatAssignment = false;
  walk(ast, (node) => {
    if (isWorkerFormatAssignment(node)) hasDirectFormatAssignment = true;
  });
  for (const config of configObjects) {
    const workerEntries = config.properties
      .map((option, index) => ({ option, index }))
      .filter(({ option }) => option.type === "ObjectProperty" && propertyName(option.key) === "worker");
    const lastWorkerEntry = workerEntries.at(-1);
    const workerOptions = lastWorkerEntry?.option;
    const workerValue = unwrap(workerOptions?.value);
    const workerObject = workerValue?.type === "ObjectExpression" ? workerValue : undefined;
    const rootSpreadAfterWorker = lastWorkerEntry
      ? config.properties.slice(lastWorkerEntry.index + 1).some((item) => item.type === "SpreadElement")
      : config.properties.some((item) => item.type === "SpreadElement");

    if (workerObject && !rootSpreadAfterWorker) {
      const formatEntries = workerObject.properties
        .map((option, index) => ({ option, index }))
        .filter(({ option }) => option.type === "ObjectProperty" && propertyName(option.key) === "format");
      const lastFormatEntry = formatEntries.at(-1);
      const formatOption = lastFormatEntry?.option;
      const workerSpreadAfterFormat = lastFormatEntry
        ? workerObject.properties.slice(lastFormatEntry.index + 1).some((item) => item.type === "SpreadElement")
        : workerObject.properties.some((item) => item.type === "SpreadElement");

      if (formatOption && !workerSpreadAfterFormat && stringValue(unwrap(formatOption.value)) === "iife") {
        addFinding(formatOption.value, "worker.format");
      } else if (options.includeDefault && !formatOption && !workerSpreadAfterFormat && !hasDirectFormatAssignment) {
        addImplicitDefaultFinding(workerOptions);
      }
    } else if (options.includeDefault && !workerOptions && !rootSpreadAfterWorker && !hasDirectFormatAssignment) {
      addImplicitDefaultFinding(config);
    }
  }

  // Direct assignments remain supported; these are explicit writes rather than
  // similarly named nested object properties.
  walk(ast, (node) => {
    if (isWorkerFormatAssignment(node) && stringValue(unwrap(node.right)) === "iife") addFinding(node.right, "worker.format");
  });
  return findings.sort((a, b) => a.line - b.line || a.setting.localeCompare(b.setting));
}
