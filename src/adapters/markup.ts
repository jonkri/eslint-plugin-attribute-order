import { asciiLowercase } from "../utils/asciiLowercase.js";

/** Different prop names can set the same case-insensitive HTML attribute. */
export function domAttributeName(name: string): string {
  switch (name) {
    case "className":
      return "class";
    case "htmlFor":
      return "for";
    default:
      return asciiLowercase(name);
  }
}

/** A missing quote can pair with the opening quote on the next tag. */
export function maySpanTags(value: string): boolean {
  const end = value.indexOf(">");

  return (
    end >= 0 &&
    value.trimEnd().endsWith("=") &&
    /<[a-z]/iu.test(value.slice(end + 1))
  );
}
