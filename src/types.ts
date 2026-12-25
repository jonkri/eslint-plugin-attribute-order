/** A barrier splits a tag so each side sorts independently. */
export type Attribute = AttributeDescriptor | { readonly kind: "barrier" };

export interface AttributeDescriptor {
  /** Normalized name used for sorting, without directive modifiers. */
  readonly comparableName: string;
  /** The key exactly as written, for diagnostics. */
  readonly displayName: string;
  readonly hasUnquotedValue?: boolean;
  readonly keyNode: ReportNode;
  readonly kind: EvaluationKind;
  /** The entire attribute, including its value. */
  readonly range: SourceRange;
  /** Attributes that share a key must keep their relative order. */
  readonly runtimeCollisionKeys?: readonly string[];
  readonly vue?: VueAttributeMetadata;
}

export interface AttributeValueTarget {
  readonly attributeName: string;
  readonly reportNode: ReportNode;
  /** The raw value without surrounding quotes, with references intact. */
  readonly valueRange: SourceRange;
}

/**
 * What evaluating a value can do. A `constant` is the same wherever it is
 * evaluated. A `read` runs no code, so two reads can swap. A read can still see
 * a change that `effectful` code makes, so neither may pass the other.
 */
export type EvaluationKind = "constant" | "effectful" | "read";

export interface ReplacementOperation {
  readonly range: SourceRange;
  readonly replacementText: string;
}

interface ReportNode {
  readonly type: string;
}

/** Source offsets with an exclusive end, as in `slice`. */
export type SourceRange = readonly [start: number, end: number];

interface VueAttributeMetadata {
  readonly directiveName: string | null;
  /** The plain attribute name or `v-bind` argument used for group ranking. */
  readonly propName: string | null;
}
