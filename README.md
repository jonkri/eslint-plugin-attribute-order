# eslint-plugin-attribute-order

Sort attributes, props and static class lists in HTML, JSX, TSX and Vue.js
templates.

Before:

```html
<a href="/docs" aria-current="page" class="nav-link active">Docs</a>
```

After:

```html
<a aria-current="page" class="active nav-link" href="/docs">Docs</a>
```

## Installation

```sh
npm install --save-dev eslint-plugin-attribute-order
```

Use ESLint 9 (9.12+) or 10 with Node.js 20 (20.19+), 22 (22.13+) or 24 and
later. For HTML, use `@html-eslint/eslint-plugin` 0.35 or later. The examples
below use its `html/html` language, which needs 0.40.

## Configuration

ESLint's [flat config][eslint-files] is an array of settings. For each file,
later matching entries can override earlier ones. The `recommended` preset
registers the plugin and enables both [rules of this package](#rules) as errors.

[eslint-files]: https://eslint.org/docs/latest/use/configure/configuration-files

### Existing ESLint projects

If ESLint already parses your files, append the preset to your configuration.
Otherwise, [set up your parsers and file patterns](#configuration-from-scratch).

```js
// eslint.config.mjs
import attributeOrder from "eslint-plugin-attribute-order";

export default [
  // Keep your existing configuration here.
  attributeOrder.configs.recommended
];
```

Run `npx eslint .` to see issues. Use `npx eslint . --fix` to apply fixes.

**Check that ESLint reads your files.** Without a matching `files` pattern,
ESLint checks only `.js`, `.cjs` and `.mjs` files and skips the rest without a
message. Name one file to find out, as in `npx eslint src/App.vue`. If ESLint
answers `File ignored because no matching configuration was supplied`,
[set up that format](#configuration-from-scratch).

If you use `eslint-plugin-vue`, put its config first. The preset disables
`vue/attributes-order` to prevent conflicting fixes.

For CommonJS, load the plugin with `require("eslint-plugin-attribute-order")`
and assign the array to `module.exports` in `eslint.config.cjs`.

### Configuration from scratch

Install ESLint and the parsers for the formats you use. Keep the corresponding
imports and file patterns in `eslint.config.mjs`.

```sh
npm install --save-dev eslint @html-eslint/eslint-plugin eslint-plugin-vue \
  typescript typescript-eslint vue-eslint-parser
```

- **HTML** uses the `html/html` language from `@html-eslint/eslint-plugin`.
- **JSX** works with ESLint's built-in parser. For JSX in `.js` files, add
  `"**/*.js"` to the JSX patterns.
- **TSX** (JSX in TypeScript) uses `typescript` and `typescript-eslint`.
- **Vue.js** uses the `flat/base` config from `eslint-plugin-vue`. It sets
  `vue-eslint-parser` for `.vue` files and lets
  [disable comments](docs/rules/names.md#keep-one-tag-as-written) work in
  templates. It enables no style rules. The other flat presets from
  `eslint-plugin-vue` include it.

**Declare your template engine's delimiters.** The rules then keep each
expression, such as `{{ size }}`, intact and in order. The example declares
`{{ ... }}`. For Jinja, Django, Twig, Nunjucks or Liquid, set
`templateEngineSyntax` to `{ "{#": "#}", "{%": "%}", "{{": "}}" }`. For ERB or
EJS, use `{ "<%": "%>" }`. For plain HTML, omit the HTML `languageOptions`
entry. The rules leave most tags and class lists with
[undeclared delimiters](docs/rules/names.md#tags-the-rule-skips) unsorted.

```js
// eslint.config.mjs
import attributeOrder from "eslint-plugin-attribute-order";
import html from "@html-eslint/eslint-plugin";
import { parser as typescriptParser } from "typescript-eslint";
import vue from "eslint-plugin-vue";

export default [
  {
    files: ["**/*.html"],
    language: "html/html",
    languageOptions: { templateEngineSyntax: { "{{": "}}" } },
    plugins: { html }
  },
  {
    files: ["**/*.jsx"],
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } }
  },
  {
    files: ["**/*.tsx"],
    languageOptions: { parser: typescriptParser }
  },
  ...vue.configs["flat/base"],
  attributeOrder.configs.recommended
];
```

Then [run ESLint](#existing-eslint-projects).

### TypeScript in Vue.js

For `<script setup lang="ts">` or `<script lang="tsx">`, let `vue-eslint-parser`
use the TypeScript parser for those scripts. In the configuration above, add the
`.vue` entry below after `flat/base`. Omit `ecmaFeatures` if you don't use JSX
or TSX.

```js
import attributeOrder from "eslint-plugin-attribute-order";
import { parser as typescriptParser } from "typescript-eslint";
import vue from "eslint-plugin-vue";

export default [
  ...vue.configs["flat/base"],
  {
    files: ["**/*.vue"],
    languageOptions: {
      parserOptions: {
        ecmaFeatures: { jsx: true },
        parser: { ts: typescriptParser, tsx: typescriptParser }
      }
    }
  },
  attributeOrder.configs.recommended
];
```

### Use Vue.js attribute groups

Set `order` to `"vueGroups"` to follow the [Vue.js style guide][vue-order].
Names sort alphabetically within each group.

[vue-order]:
  https://vuejs.org/style-guide/rules-recommended.html#element-attribute-order

| Order                      | Example                                   |
| -------------------------- | ----------------------------------------- |
| `"alphabetical"` (default) | `<input type="search" v-model="query" />` |
| `"vueGroups"`              | `<input v-model="query" type="search" />` |

This example uses `eslint-plugin-vue`. If you already configured a Vue.js
parser, add only the last entry after `recommended`.

```js
import attributeOrder from "eslint-plugin-attribute-order";
import vue from "eslint-plugin-vue";

export default [
  ...vue.configs["flat/recommended"],
  attributeOrder.configs.recommended,
  {
    files: ["**/*.vue"],
    rules: {
      "attribute-order/names": ["error", { order: "vueGroups" }]
    }
  }
];
```

To limit both rules to Vue.js files, replace
`attributeOrder.configs.recommended` with
`{ ...attributeOrder.configs.recommended, files: ["**/*.vue"] }`.

## Rules

- [`names`](docs/rules/names.md) sorts attributes and props on each side of a
  spread such as `{...props}`. It fixes a tag only when the new order cannot
  change which expression runs first or which of two values wins, and leaves the
  [other reports](#reports-left-for-review) for you.
- [`values`](docs/rules/values.md) sorts static `class` lists and, in JSX and
  TSX, `className` strings. It preserves spacing and skips expressions and
  possible character references such as `&amp;`. To sort class lists in other
  attributes, such as `enter-active-class`, name them in
  [`additionalAttributes`](docs/rules/values.md#additionalattributes).

### Reports left for review

Sorting `<img src={getSource()} alt={getAlt()} />` would call `getAlt` first, so
`--fix` leaves the tag alone. The report names the two attributes and offers the
sort as a [suggestion][suggestions], an edit you apply yourself. An editor with
an ESLint integration, such as the [ESLint extension][vscode-eslint] for VS
Code, lists it among the quick fixes for the report.

[React][react-purity] and [Vue.js][vue-purity] expect the expressions in a tag
to have no side effects. If yours have none, set `ignoreExpressionOrder` and
`--fix` sorts these tags too.

[react-purity]:
  https://react.dev/reference/rules/components-and-hooks-must-be-pure
[suggestions]:
  https://eslint.org/docs/latest/use/core-concepts/#rule-suggestions
[vscode-eslint]:
  https://marketplace.visualstudio.com/items?itemName=dbaeumer.vscode-eslint
[vue-purity]:
  https://vuejs.org/guide/essentials/template-syntax.html#calling-functions

```js
import attributeOrder from "eslint-plugin-attribute-order";

export default [
  // Keep your existing configuration here.
  attributeOrder.configs.recommended,
  {
    rules: {
      "attribute-order/names": ["error", { ignoreExpressionOrder: true }]
    }
  }
];
```

A later entry for the same rule replaces its options. To keep Vue.js groups too,
pass `{ ignoreExpressionOrder: true, order: "vueGroups" }`.

The [rule reference](docs/rules/names.md#when-a-fix-needs-review) covers the
reports that still need review, such as `class` next to `className`, and how to
[keep one tag as written](docs/rules/names.md#keep-one-tag-as-written).

### Keep an existing class sorter

If another tool sorts your classes, disable `values` after the preset. With a
sorter such as [`prettier-plugin-tailwindcss`][tailwind-sorter], each tool would
otherwise undo the other's order.

[tailwind-sorter]: https://github.com/tailwindlabs/prettier-plugin-tailwindcss

```js
import attributeOrder from "eslint-plugin-attribute-order";

export default [
  // Keep your existing configuration here.
  attributeOrder.configs.recommended,
  { rules: { "attribute-order/values": "off" } }
];
```

## Troubleshooting

- **ESLint reports nothing for a format.**
  [Check that ESLint reads your files](#existing-eslint-projects), then look at
  `files` and `ignores` in your configuration.
- **ESLint reports a parsing error.** Set up the
  [parser for that format](#configuration-from-scratch).
- **Errors remain after `--fix`.** Those are
  [reports left for review](#reports-left-for-review).
- **A fix is undone or a sorted tag is reported again.** Another rule sorts the
  same attributes. Put the preset after the config that enables it, or turn that
  rule off, as with [an existing class sorter](#keep-an-existing-class-sorter).
  Rules to look for include `react/jsx-sort-props`,
  `perfectionist/sort-jsx-props` and `sort-attrs` from
  `@html-eslint/eslint-plugin`.

## Contributing

The [architecture notes](docs/architecture.md) explain how the rules work and
how to test a change.
