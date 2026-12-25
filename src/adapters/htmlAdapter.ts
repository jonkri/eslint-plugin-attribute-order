import type { Attribute, AttributeValueTarget, SourceRange } from "../types.js";
import { asciiLowercase } from "../utils/asciiLowercase.js";
import { maySpanTags } from "./markup.js";

// The HTML Standard treats the contents of these elements as text.
const textElementNames = new Set([
  "iframe",
  "noembed",
  "noframes",
  "plaintext",
  "textarea",
  "title",
  "xmp"
]);

// In a class list, these characters mark an expression in template syntax that
// the parser was not told about.
const undeclaredExpressionPattern = /[<{}]/u;

// The html/html language lists the template expressions of a name or value in
// its parts array.
interface HtmlAttributeNode {
  readonly key?: {
    readonly parts: readonly unknown[];
    readonly type: string;
    readonly value: string;
  };
  readonly range: SourceRange;
  readonly value?: {
    readonly parts: readonly unknown[];
    readonly range: SourceRange;
    readonly type: string;
    readonly value: string;
  };
}

export interface HtmlElementNode {
  readonly attributes: readonly HtmlAttributeNode[];
  /** The lowercase tag name. Script and style tags have none. */
  readonly name?: string;
  readonly openEnd?: { readonly range: SourceRange; readonly value: string };
  readonly openStart: { readonly range: SourceRange };
  /** Another tag, or the document, which has no name. */
  readonly parent?: Pick<HtmlElementNode, "name" | "openEnd" | "parent">;
}

type NamedHtmlAttributeNode = HtmlAttributeNode &
  Required<Pick<HtmlAttributeNode, "key">>;

export function extractHtmlAttributeDescriptors(
  element: HtmlElementNode,
  sourceText: string
): Attribute[] {
  return getAttributes(element, sourceText).map(({ key, range, value }) => {
    if (key.parts.length > 0) {
      return { kind: "barrier" };
    }

    return {
      comparableName: asciiLowercase(key.value),
      displayName: key.value,
      // Only the attribute range includes the closing quote.
      hasUnquotedValue: value?.range[1] === range[1],
      keyNode: key,
      // A template expression is opaque, so it may run code.
      kind: value && value.parts.length > 0 ? "effectful" : "constant",
      range
    };
  });
}

export function extractHtmlAttributeValueTargets(
  element: HtmlElementNode,
  sourceText: string,
  attributeNames: ReadonlySet<string>
): AttributeValueTarget[] {
  const targets: AttributeValueTarget[] = [];

  for (const { key, value } of getAttributes(element, sourceText)) {
    if (
      !value ||
      key.parts.length > 0 ||
      value.parts.length > 0 ||
      undeclaredExpressionPattern.test(value.value)
    ) {
      continue;
    }

    if (attributeNames.has(asciiLowercase(key.value))) {
      targets.push({
        attributeName: key.value,
        reportNode: value,
        valueRange: value.range
      });
    }
  }

  return targets;
}

/** Returns no attributes when the parser may have misread the tag. */
function getAttributes(
  element: HtmlElementNode,
  sourceText: string
): readonly NamedHtmlAttributeNode[] {
  const { attributes, openEnd } = element;

  const last = attributes.at(-1);

  if (!last || !openEnd || ![">", "/>"].includes(openEnd.value)) {
    return [];
  }

  // The parser can leave a dangling equals sign outside the last attribute.
  if (sourceText.slice(last.range[1], openEnd.range[0]).trim()) {
    return [];
  }

  if (isInsideTextElement(element, sourceText)) {
    return [];
  }

  return attributes.every(isReliable) ? attributes : [];
}

/** The parser reads `<b>` in `<textarea><b></textarea>` as a tag. */
function isInsideTextElement(
  element: HtmlElementNode,
  sourceText: string
): boolean {
  const [start] = element.openStart.range;

  for (let ancestor = element.parent; ancestor; ancestor = ancestor.parent) {
    const { name, openEnd } = ancestor;

    if (!name || !openEnd || !textElementNames.has(name)) {
      continue;
    }

    // The parser can nest later tags under an unclosed tag in the text, so only
    // the first end tag shows where the text stops.
    const endTag = new RegExp(`</${name}`, "giu");
    endTag.lastIndex = openEnd.range[1];

    const end = endTag.exec(sourceText)?.index ?? Infinity;

    if (start < end) {
      return true;
    }
  }

  return false;
}

function isReliable(
  attribute: HtmlAttributeNode
): attribute is NamedHtmlAttributeNode {
  const { key, value } = attribute;

  // A stray ="Sky" has no name. A move could make it the value of the attribute
  // before it.
  if (!key) {
    return false;
  }

  // A quote or < in a name follows a missing quote. A brace marks template
  // delimiters that the parser was not told about.
  if (key.parts.length === 0 && /["'<{}]/u.test(key.value)) {
    return false;
  }

  return !(value?.parts.length === 0 && maySpanTags(value.value));
}
