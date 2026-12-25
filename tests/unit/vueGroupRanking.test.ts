import { expect, it } from "vitest";

import { computeVueGroupRank } from "../../src/core/vueGroupRanking.js";

const groups = [
  ["is", "v-is"],
  ["v-for"],
  ["v-if", "v-else-if", "v-else", "v-show", "v-cloak"],
  ["v-pre", "v-once"],
  ["id"],
  ["key", "ref", "slot", "slot-scope", "v-slot"],
  ["v-model"],
  ["v-zoom"],
  ["class", "src"],
  ["v-on"],
  ["v-html", "v-text"]
] as const;

it("uses the same Vue.js group order for static and bound props", () => {
  let previousRank = -Infinity;

  for (const group of groups) {
    const rank = rankOf(group[0]);

    expect(rank, group.join(", ")).toBeGreaterThan(previousRank);

    for (const name of group) {
      expect(rankOf(name), name).toBe(rank);

      if (!name.startsWith("v-")) {
        expect(rankOf(`:${name}`), name).toBe(rank);
      }
    }

    previousRank = rank;
  }
});

function rankOf(name: string) {
  const bound = name.startsWith(":"),
    directive = name.startsWith("v-");

  return computeVueGroupRank({
    comparableName: name,
    displayName: name,
    keyNode: { type: "VIdentifier" },
    kind: "constant",
    range: [0, name.length],
    vue: {
      directiveName: directive ? name.slice(2) : bound ? "bind" : null,
      propName: directive ? null : bound ? name.slice(1) : name
    }
  });
}
