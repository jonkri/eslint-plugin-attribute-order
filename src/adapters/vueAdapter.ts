import type { AST } from "vue-eslint-parser";

import type {
  Attribute,
  AttributeValueTarget,
  EvaluationKind,
  SourceRange
} from "../types.js";
import { asciiLowercase } from "../utils/asciiLowercase.js";
import { classifyExpression } from "./expressions.js";
import { domAttributeName, maySpanTags } from "./markup.js";

// Vue.js calls the hooks of runtime directives such as v-show in tag order.
const directiveHookOrder = "directive hooks";

// Vue.js permits self-closing elements, and the names rule reports a missing
// separator itself. Any other parse error can leave unreliable ranges.
const recoverableErrorCodes = new Set<AST.ErrorCode | undefined>([
  "missing-whitespace-between-attributes",
  "non-void-html-element-start-tag-with-trailing-solidus"
]);

// These directives shape the render function wherever they sit in the tag.
const structuralDirectives = new Set([
  "cloak",
  "else",
  "else-if",
  "for",
  "if",
  "memo",
  "once",
  "pre",
  "slot"
]);

export function extractVueAttributeDescriptors(
  startTag: AST.VStartTag,
  sourceText: string
): Attribute[] {
  const hasVPre = startTag.attributes.some(
      ({ directive, key }) => directive && key.name.name === "pre"
    ),
    native = /^[a-z][a-z0-9]*$/u.test(startTag.parent.rawName);

  return startTag.attributes.map(({ directive, key, range, value }) => {
    const displayName = sourceText.slice(...key.range);

    const descriptor = {
      displayName,
      hasUnquotedValue: value !== null && !isQuoted(sourceText, value.range),
      keyNode: key,
      range
    };

    if (!directive) {
      // Under v-pre, album-id and albumId are distinct literal names.
      const prop = hasVPre ? displayName : camelizeRuntimeName(displayName);

      return {
        ...descriptor,
        comparableName: asciiLowercase(key.name),
        kind: "constant",
        runtimeCollisionKeys: getPropRuntimeKeys(prop),
        vue: { directiveName: null, propName: key.name }
      };
    }

    const { argument, name } = key;

    if (argument && argument.type !== "VIdentifier") {
      return { kind: "barrier" };
    }

    const directiveName = name.name;

    const runtimeCollisionKeys = getDirectiveRuntimeKeys(
      directiveName,
      argument
    );

    if (runtimeCollisionKeys === null) {
      return { kind: "barrier" };
    }

    const argumentSuffix = argument ? `:${argument.rawName}` : "",
      boundProp = directiveName === "bind" ? argument : null;

    // Ignore modifiers so listeners for the same event keep their order.
    const comparableName =
      boundProp?.rawName ?? `v-${directiveName}${argumentSuffix}`;

    return {
      ...descriptor,
      comparableName: asciiLowercase(comparableName),
      kind: classifyDirective(directiveName, value),
      runtimeCollisionKeys,
      vue: { directiveName, propName: boundProp?.name ?? null }
    };
  });

  /** A missing argument on `v-bind` or `v-on` makes it a barrier. */
  function getDirectiveRuntimeKeys(
    directive: string,
    argument: AST.VIdentifier | null
  ): string[] | null {
    switch (directive) {
      case "bind":
        return argument
          ? getPropRuntimeKeys(camelizeRuntimeName(argument.rawName))
          : null;
      case "html":
        return getPropRuntimeKeys("innerHTML");
      case "model": {
        const modelKeys = getModelRuntimeKeys(argument);

        // Only a component accepts an argument. There, v-model is a prop and a
        // listener, so it has no hooks.
        return argument ? modelKeys : [...modelKeys, directiveHookOrder];
      }
      case "on":
        return argument ? getEventRuntimeKeys(argument.rawName) : null;
      case "text":
        return getPropRuntimeKeys("textContent");
      default:
        return structuralDirectives.has(directive) ? [] : [directiveHookOrder];
    }
  }

  /** On a native element, `className` and `class` set the same attribute. */
  function getPropRuntimeKeys(name: string): string[] {
    if (!native) {
      return [name];
    }

    const attribute = domAttributeName(name);

    return attribute === name ? [name] : [name, attribute];
  }
}

export function extractVueAttributeValueTargets(
  startTag: AST.VStartTag,
  sourceText: string,
  attributeNames: ReadonlySet<string>
): AttributeValueTarget[] {
  const targets: AttributeValueTarget[] = [];

  for (const { directive, key, value } of startTag.attributes) {
    if (directive || !value) {
      continue;
    }

    if (!attributeNames.has(asciiLowercase(key.rawName))) {
      continue;
    }

    const { range } = value;
    targets.push({
      attributeName: key.rawName,
      reportNode: value,
      valueRange: isQuoted(sourceText, range)
        ? [range[0] + 1, range[1] - 1]
        : range
    });
  }

  return targets;
}

/** A missing quote can make an attribute span the next tag. */
export function hasReliableAttributes(
  startTag: AST.VStartTag,
  parseErrors: readonly AST.ParseError[]
): boolean {
  const [start, end] = startTag.range;

  const hasParseError = parseErrors.some(
    ({ code, index }) =>
      !recoverableErrorCodes.has(code) && start <= index && index <= end
  );

  return (
    !hasParseError &&
    !startTag.attributes.some(
      ({ value }) => value?.type === "VLiteral" && maySpanTags(value.value)
    )
  );
}

function camelizeRuntimeName(name: string): string {
  return name.replace(/-\w/gu, (match) => match.slice(1).toUpperCase());
}

function capitalize(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function classifyDirective(
  directiveName: string,
  value: AST.VExpressionContainer | null
): EvaluationKind {
  if (value === null || structuralDirectives.has(directiveName)) {
    return "constant";
  }

  const { expression } = value;

  if (expression === null) {
    return "effectful";
  }

  // Vue.js wraps an inline handler such as @click="count++" in a function that
  // runs on the event.
  return expression.type === "VOnExpression"
    ? "constant"
    : classifyExpression(expression);
}

/** Every listener for one event shares these keys, whatever its modifiers. */
function getEventRuntimeKeys(eventName: string): string[] {
  // An inline handler such as onclick can run before or after @click.
  return [toHandlerRuntimeKey(eventName), `on${asciiLowercase(eventName)}`];
}

function getModelRuntimeKeys(argument: AST.VIdentifier | null): string[] {
  const modelName = argument
    ? camelizeRuntimeName(argument.rawName)
    : "modelValue";

  return [modelName, toHandlerRuntimeKey(`update:${modelName}`)];
}

function isQuoted(sourceText: string, [start]: SourceRange): boolean {
  const first = sourceText[start];

  return first === '"' || first === "'";
}

function toHandlerRuntimeKey(eventName: string): string {
  return `on${capitalize(camelizeRuntimeName(eventName))}`;
}
