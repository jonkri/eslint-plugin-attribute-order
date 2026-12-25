import type { AST } from "vue-eslint-parser";
import type { Rule } from "eslint";

import type { HtmlElementNode } from "../adapters/htmlAdapter.js";
import type { JsxOpeningElementNode } from "../adapters/jsxAdapter.js";
import type { MultiSyntaxRuleListener } from "./createRule.js";
import { hasReliableAttributes } from "../adapters/vueAdapter.js";

interface SyntaxHandlers {
  readonly handleHtmlElement: (node: HtmlElementNode) => void;
  readonly handleJsxElement: (node: JsxOpeningElementNode) => void;
  readonly handleVueStartTag: (node: AST.VStartTag) => void;
}

// Only vue-eslint-parser provides these services, and it provides both.
interface VueTemplateParserServices {
  readonly defineTemplateBodyVisitor?: (
    templateBodyVisitor: MultiSyntaxRuleListener,
    scriptVisitor: MultiSyntaxRuleListener
  ) => MultiSyntaxRuleListener;
  /** Returns `null` for a script file, which has no template. */
  readonly getDocumentFragment: () => AST.VDocumentFragment | null;
}

export function createMultiSyntaxVisitor(
  context: Rule.RuleContext,
  handlers: SyntaxHandlers
): MultiSyntaxRuleListener {
  const parserServices = context.sourceCode.parserServices as
    VueTemplateParserServices | null | undefined;

  const scriptVisitor = { JSXOpeningElement: handlers.handleJsxElement };

  if (typeof parserServices?.defineTemplateBodyVisitor === "function") {
    const parseErrors = parserServices.getDocumentFragment()?.errors ?? [];

    return parserServices.defineTemplateBodyVisitor(
      {
        VStartTag(tag: AST.VStartTag) {
          if (hasReliableAttributes(tag, parseErrors)) {
            handlers.handleVueStartTag(tag);
          }
        }
      },
      scriptVisitor
    );
  }

  return {
    ...scriptVisitor,
    ScriptTag: handlers.handleHtmlElement,
    StyleTag: handlers.handleHtmlElement,
    Tag: handlers.handleHtmlElement
  };
}
