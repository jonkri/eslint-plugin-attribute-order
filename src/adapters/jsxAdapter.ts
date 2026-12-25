import type { Rule, SourceCode } from "eslint";

import type {
  Attribute,
  AttributeValueTarget,
  EvaluationKind,
  SourceRange
} from "../types.js";
import type { ExpressionNode } from "./expressions.js";
import { classifyExpression } from "./expressions.js";
import { domAttributeName } from "./markup.js";

interface JsxAttributeNode {
  readonly name: { readonly range: SourceRange; readonly type: string };
  readonly range: SourceRange;
  readonly type: "JSXAttribute";
  readonly value:
    | {
        readonly expression: ExpressionNode;
        readonly type: "JSXExpressionContainer";
      }
    | {
        readonly range: SourceRange;
        readonly type: "Literal";
        readonly value?: unknown;
      }
    | { readonly type: "JSXElement" | "JSXFragment" }
    | null;
}

interface JsxSpreadAttributeNode {
  readonly range: SourceRange;
  readonly type: "JSXSpreadAttribute";
}

export interface JsxOpeningElementNode {
  readonly attributes: readonly (JsxAttributeNode | JsxSpreadAttributeNode)[];
  readonly name:
    | { readonly name: string; readonly type: "JSXIdentifier" }
    | { readonly type: "JSXMemberExpression" | "JSXNamespacedName" };
}

export function extractJsxAttributeDescriptors(
  openingElement: JsxOpeningElementNode,
  sourceText: string
): Attribute[] {
  const { name: tag } = openingElement;

  const native = tag.type === "JSXIdentifier" && /^[a-z]/u.test(tag.name);

  return openingElement.attributes.map((attribute) => {
    if (attribute.type === "JSXSpreadAttribute") {
      return { kind: "barrier" };
    }

    const { name, range, value } = attribute;

    const displayName = sourceText.slice(...name.range);

    return {
      comparableName: displayName,
      displayName,
      keyNode: name,
      kind: classifyValue(value),
      range,
      // React maps strokeWidth and stroke-width to the same attribute.
      runtimeCollisionKeys: native
        ? [domAttributeName(displayName).replace(/[-:]/gu, "")]
        : []
    };
  });
}

export function extractJsxAttributeValueTargets(
  openingElement: JsxOpeningElementNode,
  sourceText: string,
  attributeNames: ReadonlySet<string>
): AttributeValueTarget[] {
  const targets: AttributeValueTarget[] = [];

  for (const attribute of openingElement.attributes) {
    if (attribute.type !== "JSXAttribute") {
      continue;
    }

    const { name, value } = attribute;

    if (value?.type !== "Literal" || typeof value.value !== "string") {
      continue;
    }

    const attributeName = sourceText.slice(...name.range);

    if (attributeNames.has(attributeName)) {
      targets.push({
        attributeName,
        reportNode: value,
        // JSX literal ranges include both quotes.
        valueRange: [value.range[0] + 1, value.range[1] - 1]
      });
    }
  }

  return targets;
}

/** Checks for comments outside all props and spreads in the opening tag. */
export function hasBoundaryComment(
  openingElement: JsxOpeningElementNode,
  sourceCode: SourceCode
): boolean {
  // ESLint accepts JSX here even though Rule.Node excludes JSX nodes.
  const comments = sourceCode.getCommentsInside(
    openingElement as unknown as Rule.Node
  );

  return comments.some(({ range }) => {
    // ESLint always sets the range, although the type makes it optional.
    const [start, end] = range!;

    return !openingElement.attributes.some(
      ({ range: [attributeStart, attributeEnd] }) =>
        attributeStart <= start && end <= attributeEnd
    );
  });
}

function classifyValue(value: JsxAttributeNode["value"]): EvaluationKind {
  if (value === null || value.type === "Literal") {
    return "constant";
  }

  // A bare element such as cover=<img /> calls the JSX runtime.
  return value.type === "JSXExpressionContainer"
    ? classifyExpression(value.expression)
    : "effectful";
}
