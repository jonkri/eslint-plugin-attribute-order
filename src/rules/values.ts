import type { AttributeValueTarget } from "../types.js";
import { analyzeTokenOrder } from "../core/tokenSorting.js";
import { asciiLowercase } from "../utils/asciiLowercase.js";
import { createMultiSyntaxVisitor } from "../utils/visitorDispatch.js";
import { createRule, docsUrl } from "../utils/createRule.js";
import { extractHtmlAttributeValueTargets } from "../adapters/htmlAdapter.js";
import { extractJsxAttributeValueTargets } from "../adapters/jsxAdapter.js";
import { extractVueAttributeValueTargets } from "../adapters/vueAdapter.js";

interface RuleOptions {
  readonly additionalAttributes?: readonly string[];
}

export const values = createRule({
  create(context) {
    const options = context.options[0] as RuleOptions | undefined;

    const additionalAttributes = options?.additionalAttributes ?? [];

    const htmlAndVueAttributeNames = new Set([
      "class",
      ...additionalAttributes.map(asciiLowercase)
    ]);

    const jsxAttributeNames = new Set([
      "class",
      "className",
      ...additionalAttributes
    ]);

    const sourceText = context.sourceCode.text;

    return createMultiSyntaxVisitor(context, {
      handleHtmlElement(node) {
        checkTargets(
          extractHtmlAttributeValueTargets(
            node,
            sourceText,
            htmlAndVueAttributeNames
          )
        );
      },
      handleJsxElement(node) {
        checkTargets(
          extractJsxAttributeValueTargets(node, sourceText, jsxAttributeNames)
        );
      },
      handleVueStartTag(node) {
        checkTargets(
          extractVueAttributeValueTargets(
            node,
            sourceText,
            htmlAndVueAttributeNames
          )
        );
      }
    });

    function checkTargets(targets: readonly AttributeValueTarget[]): void {
      for (const { attributeName, reportNode, valueRange } of targets) {
        const analysis = analyzeTokenOrder(sourceText.slice(...valueRange));

        if (analysis === null) {
          continue;
        }

        context.report({
          data: {
            attributeName,
            currentToken: analysis.currentToken,
            previousToken: analysis.previousToken
          },
          fix(fixer) {
            return fixer.replaceTextRange(
              [...valueRange],
              analysis.replacementText
            );
          },
          messageId: "valueTokensOutOfOrder",
          node: reportNode
        });
      }
    }
  },
  meta: {
    docs: {
      description: "sort words in static class lists and other selected values",
      recommended: true,
      url: `${docsUrl}/rules/values.md`
    },
    fixable: "code",
    messages: {
      valueTokensOutOfOrder:
        "'{{currentToken}}' should precede '{{previousToken}}' in '{{attributeName}}'."
    },
    schema: [
      {
        additionalProperties: false,
        properties: {
          additionalAttributes: {
            description:
              "Names to sort besides the class attributes. HTML and Vue.js ignore ASCII case. JSX and TSX match exactly.",
            items: { pattern: "^[^\\t\\n\\f\\r ]+$", type: "string" },
            type: "array",
            uniqueItems: true
          }
        },
        type: "object"
      }
    ],
    type: "suggestion"
  }
});
