# Changelog

## 0.1.0 - 2026-12-25

Initial release for HTML, JSX, TSX and Vue.js templates.

- [`attribute-order/names`](docs/rules/names.md) sorts attributes and props
  alphabetically or by Vue.js group.
- [`attribute-order/values`](docs/rules/values.md) sorts static class lists.
- The [`recommended` preset](README.md#configuration) enables both rules and
  disables `vue/attributes-order`.
- The package is an ES module with TypeScript declarations, and CommonJS configs
  can load it with `require`. It supports ESLint `^9.12.0 || ^10.0.0` and
  Node.js `^20.19.0 || ^22.13.0 || >=24.0.0`.
