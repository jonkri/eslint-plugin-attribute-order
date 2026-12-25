import type {
  Attribute,
  AttributeDescriptor,
  ReplacementOperation
} from "../types.js";
import { compareCodeUnits } from "./comparators.js";

type AttributeComparator = (
  left: AttributeDescriptor,
  right: AttributeDescriptor
) => number;

interface AttributeOrderInversion {
  readonly current: AttributeDescriptor;
  readonly previous: AttributeDescriptor;
}

interface AttributeOrderSegmentResult {
  readonly fix: SegmentFix;
  readonly inversions: readonly AttributeOrderInversion[];
}

/**
 * One edit sorts the whole segment. A `suggested` edit could change behavior,
 * so a person must review it. A `manual` segment has no edit, because moving
 * the text would break the markup. Each reason is also a message ID.
 */
export type SegmentFix =
  | { readonly edit: ReplacementOperation; readonly status: "automatic" }
  | (SortConflict & {
      readonly edit: ReplacementOperation;
      readonly status: "suggested";
    })
  | {
      readonly reason: "boundaryComment" | "missingSpace" | "unquotedValue";
      readonly status: "manual";
    };

/**
 * Sorting would move `later` ahead of `earlier`. This pair can differ from the
 * adjacent pairs that the rule reports.
 */
interface SortConflict {
  readonly earlier: AttributeDescriptor;
  readonly later: AttributeDescriptor;
  readonly reason: "expressionOrder" | "runtimeCollision";
}

interface SortOptions {
  /** Ranks Vue.js groups ahead of names. */
  readonly computeGroupRank:
    ((attribute: AttributeDescriptor) => number) | undefined;
  /** Lets an edit change the order in which expressions are evaluated. */
  readonly ignoreExpressionOrder: boolean;
}

/** Returns adjacent out-of-order pairs grouped by segment. */
export function analyzeAttributeOrder(
  attributes: readonly Attribute[],
  sourceText: string,
  { computeGroupRank, ignoreExpressionOrder }: SortOptions
): AttributeOrderSegmentResult[] {
  const results: AttributeOrderSegmentResult[] = [];

  for (const segment of splitOnBarriers(attributes)) {
    const inversions = findInversions(segment, compare);

    if (inversions.length > 0) {
      results.push({
        fix: buildFix(segment, sourceText, compare, ignoreExpressionOrder),
        inversions
      });
    }
  }

  return results;

  function compare(
    left: AttributeDescriptor,
    right: AttributeDescriptor
  ): number {
    if (computeGroupRank) {
      const difference = computeGroupRank(left) - computeGroupRank(right);

      if (difference !== 0) {
        return difference;
      }
    }

    return compareCodeUnits(left.comparableName, right.comparableName);
  }
}

function buildFix(
  segment: readonly AttributeDescriptor[],
  sourceText: string,
  compare: AttributeComparator,
  ignoreExpressionOrder: boolean
): SegmentFix {
  let end = 0,
    replacementText = "";

  const sorted = segment.toSorted(compare);

  let start: number | undefined;

  for (const [index, original] of segment.entries()) {
    const incoming = sorted[index]!,
      previous = segment[index - 1];

    // Attributes that touch could merge into one name after a move.
    if (previous) {
      const gap = sourceText.slice(previous.range[1], original.range[0]);

      if (!/^[\t\n\f\r ]+$/u.test(gap)) {
        return { reason: "missingSpace", status: "manual" };
      }
    }

    if (incoming === original) {
      continue;
    }

    const [originalStart, originalEnd] = original.range;

    const next = sourceText[originalEnd];

    // The next attribute may be a barrier outside this segment.
    if (index === segment.length - 1 && next && !/[\t\n\f\r />]/u.test(next)) {
      return { reason: "missingSpace", status: "manual" };
    }

    // An unquoted value can absorb the closing slash in a self-closing tag.
    if (
      next === "/" &&
      (original.hasUnquotedValue || incoming.hasUnquotedValue)
    ) {
      return { reason: "unquotedValue", status: "manual" };
    }

    // ESLint would merge separate edits for each report. Build one shared
    // replacement that preserves gaps and unchanged attributes.
    if (start === undefined) {
      start = originalStart;
    } else {
      replacementText += sourceText.slice(end, originalStart);
    }

    replacementText += sourceText.slice(...incoming.range);
    end = originalEnd;
  }

  const conflict = findSortConflict(segment, compare, ignoreExpressionOrder),
    // A segment with an inversion always has a first changed attribute.
    edit: ReplacementOperation = { range: [start!, end], replacementText };

  return conflict
    ? { ...conflict, edit, status: "suggested" }
    : { edit, status: "automatic" };
}

function findInversions(
  segment: readonly AttributeDescriptor[],
  compare: AttributeComparator
): AttributeOrderInversion[] {
  const inversions: AttributeOrderInversion[] = [];

  let previous: AttributeDescriptor | undefined;

  for (const current of segment) {
    if (previous && compare(previous, current) > 0) {
      inversions.push({ current, previous });
    }

    previous = current;
  }

  return inversions;
}

function findSortConflict(
  segment: readonly AttributeDescriptor[],
  compare: AttributeComparator,
  ignoreExpressionOrder: boolean
): SortConflict | undefined {
  let greatestEvaluated: AttributeDescriptor | undefined,
    lastEffectful: AttributeDescriptor | undefined;

  const previousWrites = new Map<string, AttributeDescriptor>();

  // A stable sort preserves ties. Only a strict inversion can change which
  // expression runs first or which write wins.
  for (const attribute of segment) {
    if (!ignoreExpressionOrder && attribute.kind !== "constant") {
      // Effectful code must stay behind every earlier read and call. A read
      // must stay behind every earlier call but can pass another read.
      const limit =
        attribute.kind === "effectful" ? greatestEvaluated : lastEffectful;

      if (limit && compare(limit, attribute) > 0) {
        return { earlier: limit, later: attribute, reason: "expressionOrder" };
      }

      if (attribute.kind === "effectful") {
        lastEffectful = attribute;
      }

      if (!greatestEvaluated || compare(greatestEvaluated, attribute) <= 0) {
        greatestEvaluated = attribute;
      }
    }

    for (const key of attribute.runtimeCollisionKeys ?? []) {
      const previous = previousWrites.get(key);

      if (previous && compare(previous, attribute) > 0) {
        return {
          earlier: previous,
          later: attribute,
          reason: "runtimeCollision"
        };
      }

      previousWrites.set(key, attribute);
    }
  }
}

function splitOnBarriers(
  attributes: readonly Attribute[]
): AttributeDescriptor[][] {
  let segment: AttributeDescriptor[] | undefined;

  const segments: AttributeDescriptor[][] = [];

  for (const attribute of attributes) {
    if (attribute.kind === "barrier") {
      segment = undefined;

      continue;
    }

    if (!segment) {
      segment = [];
      segments.push(segment);
    }

    segment.push(attribute);
  }

  return segments;
}
