import type { Rule } from "eslint";

import { packageMetadata } from "../packageMetadata.js";

const repository = packageMetadata.repository.url.replace(
  /^git\+|\.git$/gu,
  ""
);

export const docsUrl = `${repository}/blob/HEAD/docs`;

// Only ESLint calls these visitors. Typing the parameter as never lets each
// visitor accept its own node type.
export type MultiSyntaxRuleListener = Record<
  string,
  ((node: never) => void) | undefined
>;

interface MultiSyntaxRuleModule {
  readonly create: (context: Rule.RuleContext) => MultiSyntaxRuleListener;
  readonly meta: Rule.RuleModule["meta"];
}

export function createRule(rule: MultiSyntaxRuleModule): Rule.RuleModule {
  // ESLint types listeners for JavaScript nodes even when a parser adds others.
  return rule as Rule.RuleModule;
}
