import { createRequire } from "node:module";

interface PackageMetadata {
  readonly name: string;
  readonly repository: { readonly url: string };
  readonly version: string;
}

// The compiler emits only what is in src, so read package.json when the plugin
// loads. The relative path is the same from src and from dist.
export const packageMetadata = createRequire(import.meta.url)(
  "../package.json"
) as PackageMetadata;
