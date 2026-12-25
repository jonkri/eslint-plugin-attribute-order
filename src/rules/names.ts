import type { Rule } from "eslint";

import type { Attribute, ReplacementOperation } from "../types.js";
import type { JsxOpeningElementNode } from "../adapters/jsxAdapter.js";
import type { SegmentFix } from "../core/attributeSorting.js";
import { analyzeAttributeOrder } from "../core/attributeSorting.js";
import { computeVueGroupRank } from "../core/vueGroupRanking.js";
import { createMultiSyntaxVisitor } from "../utils/visitorDispatch.js";
import { createRule, docsUrl } from "../utils/createRule.js";
import { extractHtmlAttributeDescriptors } from "../adapters/htmlAdapter.js";
import {
  extractJsxAttributeDescriptors,
  hasBoundaryComment
} from "../adapters/jsxAdapter.js";
import { extractVueAttributeDescriptors } from "../adapters/vueAdapter.js";

interface RuleOptions {
  readonly ignoreExpressionOrder?: boolean;
  readonly order?: "alphabetical" | "vueGroups";
}

const outOfOrder =
  "Attribute '{{currentName}}' should precede '{{previousName}}'.";

// ESLint shows suggestions in editors, so say where to find the edit.
const reviewSuggestion =
  "If that is safe, apply the suggestion in your editor.";

export const names = createRule({
  create(context) {
    const options = context.options[0] as RuleOptions | undefined;

    const sortOptions = {
      computeGroupRank:
        options?.order === "vueGroups" ? computeVueGroupRank : undefined,
      ignoreExpressionOrder: options?.ignoreExpressionOrder === true
    };

    const { sourceCode } = context;

    return createMultiSyntaxVisitor(context, {
      handleHtmlElement(node) {
        checkElement(extractHtmlAttributeDescriptors(node, sourceCode.text));
      },
      handleJsxElement(node) {
        checkElement(
          extractJsxAttributeDescriptors(node, sourceCode.text),
          node
        );
      },
      handleVueStartTag(node) {
        checkElement(extractVueAttributeDescriptors(node, sourceCode.text));
      }
    });

    function checkElement(
      attributes: readonly Attribute[],
      jsxOpeningElement?: JsxOpeningElementNode
    ): void {
      const results = analyzeAttributeOrder(
        attributes,
        sourceCode.text,
        sortOptions
      );

      if (results.length === 0) {
        return;
      }

      // A comment between props could describe either neighbor.
      const commentBlocksFix =
        jsxOpeningElement && hasBoundaryComment(jsxOpeningElement, sourceCode);

      for (const { fix, inversions } of results) {
        const segmentFix: SegmentFix = commentBlocksFix
          ? { reason: "boundaryComment", status: "manual" }
          : fix;

        const { status } = segmentFix;

        // The pair that blocks the fix can differ from each reported pair.
        const blockingNames =
          status === "suggested"
            ? {
                earlierName: segmentFix.earlier.displayName,
                laterName: segmentFix.later.displayName
              }
            : {};

        for (const { current, previous } of inversions) {
          context.report({
            data: {
              ...blockingNames,
              currentName: current.displayName,
              previousName: previous.displayName
            },
            fix: status === "automatic" ? applyEdit(segmentFix.edit) : null,
            messageId:
              status === "automatic"
                ? "attributeOutOfOrder"
                : segmentFix.reason,
            node: current.keyNode,
            suggest:
              status === "suggested"
                ? [
                    {
                      fix: applyEdit(segmentFix.edit),
                      messageId: "sortAttributes"
                    }
                  ]
                : []
          });
        }
      }
    }
  },
  meta: {
    docs: {
      description: "sort attributes and props by name or Vue.js group",
      recommended: true,
      url: `${docsUrl}/rules/names.md`
    },
    fixable: "code",
    hasSuggestions: true,
    messages: {
      attributeOutOfOrder: outOfOrder,
      boundaryComment: `${outOfOrder} A comment outside the props blocks the fix. Move it above the tag.`,
      expressionOrder: `${outOfOrder} Sorting would evaluate '{{laterName}}' before '{{earlierName}}'. ${reviewSuggestion}`,
      missingSpace: `${outOfOrder} Add a space between attributes before sorting.`,
      runtimeCollision: `${outOfOrder} Sorting would move '{{laterName}}' before '{{earlierName}}', which can change the result. ${reviewSuggestion}`,
      sortAttributes: "Sort these attributes.",
      unquotedValue: `${outOfOrder} Add a space before '/>' to keep the slash out of the value.`
    },
    schema: [
      {
        additionalProperties: false,
        properties: {
          ignoreExpressionOrder: {
            description:
              "Also fix tags where sorting changes the order in which expressions are evaluated.",
            type: "boolean"
          },
          order: { enum: ["alphabetical", "vueGroups"] }
        },
        type: "object"
      }
    ],
    type: "suggestion"
  }
});

function applyEdit({ range, replacementText }: ReplacementOperation) {
  return (fixer: Rule.RuleFixer) =>
    fixer.replaceTextRange([...range], replacementText);
}
