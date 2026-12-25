import type { AttributeDescriptor } from "../types.js";

// The groups follow the Vue.js style guide and match the default order of
// vue/attributes-order in eslint-plugin-vue.
enum VueGroup {
  definition,
  listRendering,
  conditionals,
  renderModifiers,
  global,
  uniqueAndSlot,
  twoWayBinding,
  otherDirectives,
  otherAttributes,
  events,
  content
}

function computeRankFromPropName(propName: string | null): number {
  switch (propName) {
    case "id":
      return VueGroup.global;
    case "is":
      return VueGroup.definition;
    case "key":
    case "ref":
    case "slot":
    case "slot-scope":
      return VueGroup.uniqueAndSlot;
    default:
      return VueGroup.otherAttributes;
  }
}

export function computeVueGroupRank({ vue }: AttributeDescriptor): number {
  if (!vue) {
    return VueGroup.otherAttributes;
  }

  switch (vue.directiveName) {
    case null:
    case "bind":
      return computeRankFromPropName(vue.propName);
    case "cloak":
    case "else":
    case "else-if":
    case "if":
    case "show":
      return VueGroup.conditionals;
    case "for":
      return VueGroup.listRendering;
    case "html":
    case "text":
      return VueGroup.content;
    case "is":
      return VueGroup.definition;
    case "model":
      return VueGroup.twoWayBinding;
    case "on":
      return VueGroup.events;
    case "once":
    case "pre":
      return VueGroup.renderModifiers;
    case "slot":
      return VueGroup.uniqueAndSlot;
    default:
      return VueGroup.otherDirectives;
  }
}
