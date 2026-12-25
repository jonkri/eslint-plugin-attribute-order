export function asciiLowercase(text: string): string {
  // HTML treats data-Å and data-å as distinct names.
  return text.replace(/[A-Z]/g, (letter) => letter.toLowerCase());
}
