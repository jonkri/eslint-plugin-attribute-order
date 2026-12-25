import { join } from "node:path";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";

import { Linter } from "eslint";
import { assert, describe, expect, it } from "vitest";

import attributeOrder from "../../src/index.js";
import { htmlConfig, jsxConfig, vueConfig } from "../languageConfigs.js";
import { vueFigure, vueTemplate } from "../vueFixtures.js";

const documents = [
  "README.md",
  "docs/architecture.md",
  "docs/rules/names.md",
  "docs/rules/values.md"
];

const examples = documents.flatMap((fileName) => {
  const source = readFileSync(
    new URL(`../../${fileName}`, import.meta.url),
    "utf8"
  );

  return source.split(/^#+ /mu).flatMap((section) => {
    const fences = section.matchAll(/^```(\w+)\n([\s\S]*?)\n^```$/gmu),
      heading = section.split("\n", 1)[0];

    return Array.from(fences, ([, language, code]) => {
      assert.isDefined(code);

      return { code, fileName, heading, language };
    });
  });
});

const fromScratch = await loadConfig("Configuration from scratch"),
  jsx = { ...jsxConfig, files: ["**/*.jsx"] },
  linter = new Linter(),
  photo = '<PhotoCard src="lake.jpg" className="photo featured" />',
  sorted = '<PhotoCard className="featured photo" src="lake.jpg" />';

const samples: [extension: string, before: string[], after: string[]][] = [
  [
    "html",
    [
      '<figure id="lake" class="photo {{ size }} featured">',
      '  <img src="lake.jpg" class="photo featured" />',
      "</figure>"
    ],
    [
      '<figure class="photo {{ size }} featured" id="lake">',
      '  <img class="featured photo" src="lake.jpg" />',
      "</figure>"
    ]
  ],
  [
    "jsx",
    [
      "export function PhotoCard({ onClick, ...imageProps }) {",
      "  return (",
      '    <button onClick={onClick} disabled className="photo featured">',
      '      <img {...imageProps} src="lake.jpg" alt="Lake" />',
      "    </button>",
      "  );",
      "}"
    ],
    [
      "export function PhotoCard({ onClick, ...imageProps }) {",
      "  return (",
      '    <button className="featured photo" disabled onClick={onClick}>',
      '      <img {...imageProps} alt="Lake" src="lake.jpg" />',
      "    </button>",
      "  );",
      "}"
    ]
  ],
  [
    "tsx",
    [
      "export function PhotoCard({ src }: { src: string }) {",
      '  return <img src={src} className="photo featured" alt="Lake" />;',
      "}"
    ],
    [
      "export function PhotoCard({ src }: { src: string }) {",
      '  return <img alt="Lake" className="featured photo" src={src} />;',
      "}"
    ]
  ],
  [
    "vue",
    [
      "<template>",
      "  <PhotoCard",
      '    v-model="selected"',
      '    @keydown.esc="close"',
      '    @keydown.enter="open"',
      '    class="photo featured"',
      '    v-bind="photo"',
      '    style="object-fit: cover"',
      '    :style="crop"',
      '    alt="Lake & Sky"',
      "  />",
      "</template>"
    ],
    [
      "<template>",
      "  <PhotoCard",
      '    class="featured photo"',
      '    v-model="selected"',
      '    @keydown.esc="close"',
      '    @keydown.enter="open"',
      '    v-bind="photo"',
      '    alt="Lake & Sky"',
      '    style="object-fit: cover"',
      '    :style="crop"',
      "  />",
      "</template>"
    ]
  ]
];

describe("documentation examples", () => {
  it("keeps JavaScript examples valid and object keys alphabetical", () => {
    const config = {
      ...jsxConfig,
      files: ["**/*.{js,jsx}"],
      // An example can disable a rule that this check leaves off.
      linterOptions: { reportUnusedDisableDirectives: "off" },
      plugins: { "attribute-order": attributeOrder },
      rules: { "sort-keys": "error" }
    } satisfies Linter.Config;

    for (const { code, fileName, language } of examples) {
      if (language === "js" || language === "jsx") {
        const messages = linter.verify(code, config, `example.${language}`);

        expect(messages, fileName).toEqual([]);
      }
    }
  });

  it("uses the existing JSX parser for the architecture example", async () => {
    const config = await loadConfig("Existing ESLint projects");

    expectFix(
      [jsx, ...config],
      "PhotoCard.jsx",
      example("Architecture", "jsx"),
      sorted
    );
  });

  it("fixes the README example exactly as shown", () => {
    const [before, after] = examples.filter(
      ({ fileName, language }) =>
        fileName === "README.md" && language === "html"
    );

    assert.isDefined(before);
    assert.isDefined(after);

    const messages = linter.verify(before.code, fromScratch, "index.html");

    expect(messages.map(({ ruleId }) => ruleId).sort()).toEqual([
      "attribute-order/names",
      "attribute-order/values"
    ]);

    expectFix(fromScratch, "index.html", before.code, after.code);
  });

  it("keeps expressions in place with each delimiter map in the README", () => {
    const readme = readFileSync(
      new URL("../../README.md", import.meta.url),
      "utf8"
    );

    const delimiterMaps = Array.from(
      readme.matchAll(/`(\{ "[^`]+" \})`/gu),
      ([, delimiterMap]) => {
        assert.isDefined(delimiterMap);

        return JSON.parse(delimiterMap) as Record<string, string>;
      }
    );

    expect(delimiterMaps).toHaveLength(2);

    for (const templateEngineSyntax of delimiterMaps) {
      const config = [
        {
          ...htmlConfig,
          files: ["**/*.html"],
          languageOptions: { templateEngineSyntax }
        },
        attributeOrder.configs.recommended
      ];

      // Without its delimiters, the rule would skip the tag.
      for (const [open, close] of Object.entries(templateEngineSyntax)) {
        const expression = `${open} attrs ${close}`;

        expectFix(
          config,
          "index.html",
          `<img src="lake.jpg" alt="Lake" ${expression}>`,
          `<img alt="Lake" src="lake.jpg" ${expression}>`
        );
      }
    }
  });

  it.each(samples)(
    "fixes the %s sample with the README config and makes no further edits",
    (extension, before, after) => {
      const file = `sample.${extension}`,
        fixed = after.join("\n");

      expectFix(fromScratch, file, before.join("\n"), fixed);

      const second = linter.verifyAndFix(fixed, fromScratch, file);

      expect(second.fixed).toBe(false);
      expect(second.messages).toEqual([]);
    }
  );

  it.each([
    ["html", '<img ="Lake">'],
    ["html", '<img title alt="Lake" ="Sky">'],
    ["html", '<img src="lake.jpg" alt = >'],
    ["html", '<img src="lake.jpg" class="photo featured"'],
    ["html", '<img class="photo featured>\n<a href="/lake">Lake</a>'],
    ["html", '<img src="lake.jpg" alt"Lake">'],
    ["html", '<img src="lake.jpg" class="photo featured> <img alt=" >'],
    ["vue", '<template><img src="lake.jpg" alt="Lake></template>'],
    ["vue", '<template><img class="photo featured></template>'],
    [
      "vue",
      '<template><img src="lake" class="photo featured> <img alt=" ></template>'
    ]
  ])("skips incomplete or ambiguous %s markup in %s", (extension, code) => {
    const result = linter.verifyAndFix(code, fromScratch, `photo.${extension}`);

    expect(result.output).toBe(code);
    expect(result.messages).toEqual([]);
  });

  it("keeps checking complete tags next to an unfinished one", () => {
    const unfinished = '<img class="photo featured></template>';

    expectFix(
      fromScratch,
      "PhotoCard.vue",
      `<template><img src="lake.jpg" alt="Lake">${unfinished}`,
      `<template><img alt="Lake" src="lake.jpg">${unfinished}`
    );
  });

  it.each([
    ["Why some attributes stay in place", "jsx", "const before", "const after"],
    ["Which expressions can move", "jsx", "const before", "const after"],
    ["`attribute-order/names`", "html", "Before", "After autofix"],
    ["`attribute-order/values`", "html", "Before", "After autofix"]
  ])("fixes the example in “%s”", (heading, language, from, to) => {
    const [before, after] = example(heading, language).split("\n\n");

    assert.isDefined(before);
    assert.isDefined(after);

    // Only the label changes outside the markup.
    expectFix(
      fromScratch,
      `example.${language}`,
      before.replace(from, to),
      after
    );
  });

  it.each([
    ["Why some attributes stay in place", "vue"],
    ["Why a value might be skipped", "html"]
  ])("leaves the example in “%s” unchanged", (heading, language) => {
    const code = example(heading, language);

    expect(linter.verify(code, fromScratch, `example.${language}`)).toEqual([]);
  });

  it.each([
    ["Use Vue.js attribute groups", "featured photo"],
    ["Choose an order", "photo featured"]
  ])("applies the Vue.js config in “%s”", async (heading, classes) => {
    const before = vueFigure(['class="photo featured"', 'id="lake"']),
      config = await loadConfig(heading);

    const messages = linter.verify(before, config, "PhotoCard.vue");

    expect(messages).toContainEqual(
      expect.objectContaining({
        messageId: "attributeOutOfOrder",
        ruleId: "attribute-order/names",
        severity: 2
      })
    );
    expectFix(
      config,
      "PhotoCard.vue",
      before,
      vueFigure(['id="lake"', `class="${classes}"`])
    );
  });

  it("fixes a tag that depends on expression order on request", async () => {
    const config = await loadConfig("Reports left for review");

    expectFix(
      [jsx, ...config],
      "PhotoCard.jsx",
      "<img src={getSource()} alt={getAlt()} />",
      "<img alt={getAlt()} src={getSource()} />"
    );
  });

  it.each(["html", "jsx", "vue"])(
    "keeps the %s tag as written below its disable comment",
    (language) => {
      const code = example("Keep one tag as written", language),
        file = `example.${language}`;

      const withoutComment = code.replace(/^.*eslint-disable.*\n/mu, "");

      // An unused comment would produce a warning of its own.
      expect(linter.verify(code, fromScratch, file)).toEqual([]);
      expect(linter.verify(withoutComment, fromScratch, file)).toMatchObject([
        { messageId: "expressionOrder", ruleId: "attribute-order/names" }
      ]);
    }
  );

  it("leaves classes to the existing sorter", async () => {
    const config = await loadConfig("Keep an existing class sorter");

    expectFix(
      [jsx, ...config],
      "PhotoCard.jsx",
      photo,
      '<PhotoCard className="photo featured" src="lake.jpg" />'
    );
  });

  it("sorts additional attributes along with the defaults", async () => {
    const config = await loadConfig("`additionalAttributes`");

    expectFix(
      [{ ...vueConfig, files: ["**/*.vue"] }, ...config],
      "PhotoCard.vue",
      vueTemplate(
        '<Transition class="photo featured" enter-active-class="slow fade" />'
      ),
      vueTemplate(
        '<Transition class="featured photo" enter-active-class="fade slow" />'
      )
    );
  });

  it("checks Vue.js templates alongside TypeScript scripts", async () => {
    const config = await loadConfig("TypeScript in Vue.js"),
      script =
        '<script setup lang="ts">const src: string = "lake.jpg";</script>';

    expectFix(
      config,
      "PhotoCard.vue",
      `${script}<template><img :src="src" alt="Lake" /></template>`,
      `${script}<template><img alt="Lake" :src="src" /></template>`
    );
  });

  it("checks TSX in Vue.js scripts", async () => {
    const config = await loadConfig("TypeScript in Vue.js");

    expectFix(
      config,
      "PhotoCard.vue",
      `<script lang="tsx">const preview = ${photo};</script>`,
      `<script lang="tsx">const preview = ${sorted};</script>`
    );
  });
});

function example(heading: string, language: string) {
  const match = examples.find(
    (example_) => example_.heading === heading && example_.language === language
  );

  assert.isDefined(match, heading);

  return match.code;
}

function expectFix(
  config: Linter.Config[],
  fileName: string,
  before: string,
  after: string
) {
  const { fixed, messages, output } = linter.verifyAndFix(
    before,
    config,
    fileName
  );

  expect(messages).toEqual([]);
  expect(fixed).toBe(true);
  expect(output).toBe(after);
}

async function loadConfig(heading: string): Promise<Linter.Config[]> {
  const code = example(heading, "js");

  // Resolve parser imports from the project and run the source without a build.
  const directory = mkdtempSync(join(import.meta.dirname, ".example-"));

  try {
    const path = join(directory, "eslint.config.mjs");

    writeFileSync(
      path,
      code.replace('"eslint-plugin-attribute-order"', '"../../../src/index.ts"')
    );

    return (await import(path)).default;
  } finally {
    rmSync(directory, { recursive: true });
  }
}
