import type { Linter } from "eslint";

import { names } from "./rules/names.js";
import { packageMetadata } from "./packageMetadata.js";
import { values } from "./rules/values.js";

const configs: { recommended: Linter.Config } = {
  recommended: {
    name: "attribute-order/recommended",
    rules: {
      "attribute-order/names": "error",
      "attribute-order/values": "error",
      "vue/attributes-order": "off"
    }
  }
};

const plugin = {
  configs,
  meta: {
    name: packageMetadata.name,
    namespace: "attribute-order",
    version: packageMetadata.version
  },
  rules: { names, values }
};

// The preset and the plugin refer to each other, so link them once both exist.
configs.recommended.plugins = { "attribute-order": plugin };

export default plugin;

// Under this export name, a require call returns the plugin and not a module
// wrapper.
export { plugin as "module.exports" };
