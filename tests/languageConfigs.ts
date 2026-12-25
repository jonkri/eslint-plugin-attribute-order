import html from "@html-eslint/eslint-plugin";
import { parser as typescriptParser } from "typescript-eslint";
import vueParser from "vue-eslint-parser";

export const htmlConfig = {
  language: "html/html",
  languageOptions: { templateEngineSyntax: { "{{": "}}" } },
  plugins: { html }
} as const;

export const jsxConfig = {
  languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } }
};

export const jsxAndTsxConfigs = [
  { configs: jsxConfig, syntax: "JSX" },
  {
    configs: {
      languageOptions: {
        ...jsxConfig.languageOptions,
        parser: typescriptParser
      }
    },
    syntax: "TSX"
  }
];

export const vueConfig = {
  languageOptions: { ...jsxConfig.languageOptions, parser: vueParser }
};
