import { describe, expect, it } from "vitest";

import { analyzeTokenOrder } from "../../src/core/tokenSorting.js";

describe("analyzeTokenOrder", () => {
  it("reports the first inversion but sorts the whole list", () => {
    expect(analyzeTokenOrder("cover wide photo featured")).toEqual({
      currentToken: "photo",
      previousToken: "wide",
      replacementText: "cover featured photo wide"
    });
  });

  it("splits on ASCII whitespace and preserves each gap", () => {
    expect(
      analyzeTokenOrder("  wide\tphoto\nlarge\fframed\rfeatured cover\r\n")
        ?.replacementText
    ).toBe("  cover\tfeatured\nframed\flarge\rphoto wide\r\n");
  });

  it("does not split on non-ASCII whitespace such as NBSP", () => {
    expect(analyzeTokenOrder("wide featured\u00a0photo")).toEqual({
      currentToken: "featured\u00a0photo",
      previousToken: "wide",
      replacementText: "featured\u00a0photo wide"
    });
  });

  it("sorts by code unit and keeps prefixes and duplicates", () => {
    expect(
      analyzeTokenOrder("photo-2 photo Photo photo-10 photo")?.replacementText
    ).toBe("Photo photo photo photo-10 photo-2");
  });

  it("sorts punctuation-led ampersands used by Tailwind selectors", () => {
    expect(
      analyzeTokenOrder("[&:hover]:flex [&#cover]:block")?.replacementText
    ).toBe("[&#cover]:block [&:hover]:flex");
  });

  it.each(["&#32", "&#XAF", "&#xa0", "&Aacute", "&copy"])(
    "skips a possible %s reference even without a semicolon",
    (reference) => {
      expect(analyzeTokenOrder(`photo ${reference}`)).toBeNull();
    }
  );

  it.each(["", "   ", "featured photo", "photo"])(
    "leaves %j unchanged",
    (rawText) => {
      expect(analyzeTokenOrder(rawText)).toBeNull();
    }
  );
});
