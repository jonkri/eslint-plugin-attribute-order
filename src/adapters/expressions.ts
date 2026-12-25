import type { AST } from "vue-eslint-parser";

import type { EvaluationKind } from "../types.js";

// The supported parsers share these ESTree shapes. AST.Node leaves out the
// legacy spread property. Only typescript-eslint adds the type-only wrappers.
export type ExpressionNode =
  | AST.ESLintLegacySpreadProperty
  | AST.Node
  | {
      readonly expression: ExpressionNode;
      readonly type:
        "TSAsExpression" | "TSNonNullExpression" | "TSSatisfiesExpression";
    };

/**
 * Tells whether evaluating an expression can run code. Syntax that is not
 * listed counts as `effectful`. That includes a property read such as
 * `photo.src`, because it can call a getter.
 */
export function classifyExpression(node: ExpressionNode): EvaluationKind {
  switch (node.type) {
    case "ArrayExpression":
      return combine(node.elements);
    case "ArrowFunctionExpression":
    case "FunctionExpression":
    case "Literal":
      return "constant";
    case "BinaryExpression":
    case "LogicalExpression":
      return combine([node.left, node.right]);
    case "ConditionalExpression":
      return combine([node.test, node.consequent, node.alternate]);
    case "Identifier":
    case "ThisExpression":
      return "read";
    case "ObjectExpression":
      return combine(node.properties);
    case "Property":
      return combine(node.computed ? [node.key, node.value] : [node.value]);
    case "TemplateLiteral":
      return combine(node.expressions);
    case "TSAsExpression":
    case "TSNonNullExpression":
    case "TSSatisfiesExpression":
      return classifyExpression(node.expression);
    case "UnaryExpression":
      return node.operator === "delete"
        ? "effectful"
        : classifyExpression(node.argument);
    default:
      return "effectful";
  }
}

function combine(nodes: readonly (ExpressionNode | null)[]): EvaluationKind {
  // A sparse array such as [, 1] has null for the missing element.
  const kinds = nodes.map((node) =>
    node ? classifyExpression(node) : "constant"
  );

  if (kinds.includes("effectful")) {
    return "effectful";
  }

  return kinds.includes("read") ? "read" : "constant";
}
