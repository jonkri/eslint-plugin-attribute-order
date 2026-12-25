import { compareCodeUnits } from "./comparators.js";

const entityCandidatePattern = /&(?:[A-Za-z]|#[0-9]|#[xX][0-9A-Fa-f])/u;

// Using \s would split a class name containing a nonbreaking space.
const tokenPattern = /[^\t\n\f\r ]+/gu;

interface TokenOrderAnalysis {
  readonly currentToken: string;
  readonly previousToken: string;
  readonly replacementText: string;
}

/**
 * Returns the first out-of-order pair and a fix for the whole value. Sorted
 * values and possible character references yield `null`.
 */
export function analyzeTokenOrder(rawText: string): TokenOrderAnalysis | null {
  // A reference like &#32; can hide a token boundary. The ampersand in a
  // Tailwind selector like [&>*] is safe.
  if (entityCandidatePattern.test(rawText)) {
    return null;
  }

  let previousToken: string | undefined;

  const tokens = rawText.match(tokenPattern) ?? [];

  for (const currentToken of tokens) {
    if (
      previousToken !== undefined &&
      compareCodeUnits(previousToken, currentToken) > 0
    ) {
      let index = 0;

      const sorted = tokens.toSorted(compareCodeUnits);

      return {
        currentToken,
        previousToken,
        // Joining the sorted tokens would lose the original spacing.
        replacementText: rawText.replace(tokenPattern, () => sorted[index++]!)
      };
    }

    previousToken = currentToken;
  }

  return null;
}
