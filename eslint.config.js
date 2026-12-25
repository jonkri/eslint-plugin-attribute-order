import { Alphabet } from "eslint-plugin-perfectionist/alphabet";
import commentLength from "eslint-plugin-comment-length";
import { configs } from "typescript-eslint";
import perfectionist from "eslint-plugin-perfectionist";

export default [
  { ignores: ["dist"] },
  ...configs.recommended,
  {
    plugins: { "comment-length": commentLength, perfectionist },
    rules: {
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/member-ordering": [
        "error",
        { default: { memberTypes: "never", order: "alphabetically" } }
      ],
      "comment-length/limit-multi-line-comments": [
        "error",
        // This rule stops one column early, so 81 fills lines to 80.
        { maxLength: 81, mode: "compact" }
      ],
      "comment-length/limit-single-line-comments": [
        "error",
        { mode: "compact" }
      ],
      curly: "error",
      "func-style": ["error", "declaration"],
      "perfectionist/sort-imports": [
        "error",
        {
          // Compare character codes, as sort-keys does.
          alphabet: Alphabet.generateRecommendedAlphabet()
            .sortByCharCodeAt()
            .getCharacters(),
          groups: ["builtin", "external", ["parent", "sibling", "index"]],
          ignoreCase: false,
          sortBy: "specifier",
          type: "custom"
        }
      ],
      "prefer-const": "error",
      "prefer-template": "error",
      "sort-imports": ["error", { ignoreDeclarationSort: true }],
      "sort-keys": "error"
    }
  }
];
