import { ESLint, Linter } from "eslint";
import { assert, describe, expect, it } from "vitest";
import vue from "eslint-plugin-vue";

import attributeOrder from "../../src/index.js";
import { jsxConfig } from "../languageConfigs.js";
import { vueFigure } from "../vueFixtures.js";

const linter = new Linter(),
  { recommended } = attributeOrder.configs;

describe("recommended preset", () => {
  it("enables both rules as errors without selecting files", async () => {
    const eslint = new ESLint({
      overrideConfig: recommended,
      overrideConfigFile: true
    });

    const config = await eslint.calculateConfigForFile("sample.js");

    expect(config?.rules?.["attribute-order/names"]?.[0]).toBe(2);
    expect(config?.rules?.["attribute-order/values"]?.[0]).toBe(2);

    for (const extension of ["html", "jsx", "tsx", "vue"]) {
      expect(
        await eslint.calculateConfigForFile(`sample.${extension}`)
      ).toBeUndefined();
    }
  });

  it("offers the same minimal edit for each inversion", () => {
    const prefix = "<PhotoCard active ",
      unordered = 'src="lake.jpg"\n  featured  alt="Lake"';

    const expectedFix = {
      range: [prefix.length, prefix.length + unordered.length],
      text: 'alt="Lake"\n  featured  src="lake.jpg"'
    };

    const messages = linter.verify(`${prefix}${unordered} wide />`, [
      jsxConfig,
      recommended
    ]);

    expect(messages.map(({ fix }) => fix)).toEqual([expectedFix, expectedFix]);
  });

  it("fixes classes and other segments around an unsafe pair", () => {
    const before = `
      <PhotoCard src={getSource()} alt={getAlt()} className="photo featured"
        {...defaults} {...props} wide framed />
    `;

    const { messages, output } = linter.verifyAndFix(before, [
      jsxConfig,
      recommended
    ]);

    expect(output).toBe(`
      <PhotoCard src={getSource()} alt={getAlt()} className="featured photo"
        {...defaults} {...props} framed wide />
    `);
    expect(messages).toMatchObject([
      { messageId: "expressionOrder", ruleId: "attribute-order/names" }
    ]);
  });

  it("suggests a sort that needs review and applies it on request", () => {
    const before = '<img src={getSource()} className="photo" alt={getAlt()} />';

    const [first, second] = linter.verify(before, [jsxConfig, recommended]);

    assert.isDefined(first?.suggestions?.[0]);

    const { fix } = first.suggestions[0];

    expect(first.fix).toBeUndefined();
    expect(second?.suggestions).toEqual(first.suggestions);
    expect(
      before.slice(0, fix.range[0]) + fix.text + before.slice(fix.range[1])
    ).toBe('<img alt={getAlt()} className="photo" src={getSource()} />');
  });

  it.each([
    {
      code: '<img src="lake.jpg" /* caption */ alt="Lake" />',
      obstacle: "a comment"
    },
    { code: '<img src="lake.jpg"alt="Lake" />', obstacle: "a missing space" }
  ])("suggests nothing when $obstacle blocks the edit", ({ code }) => {
    const [message] = linter.verify(code, [jsxConfig, recommended]);

    expect(message).toMatchObject({ ruleId: "attribute-order/names" });
    expect(message?.fix).toBeUndefined();
    expect(message?.suggestions).toBeUndefined();
  });

  it("disables the competing Vue.js rule and keeps its parser", () => {
    const alphabetical = vueFigure(['class="photo"', 'id="lake"']),
      file = "PhotoCard.vue",
      grouped = vueFigure(['id="lake"', 'class="photo"']),
      vueConfig = vue.configs["flat/recommended"];

    const original = linter.verify(alphabetical, vueConfig, file);

    const result = linter.verifyAndFix(
      grouped,
      [...vueConfig, recommended],
      file
    );

    expect(original.map(({ ruleId }) => ruleId)).toContain(
      "vue/attributes-order"
    );
    expect(result.messages).toEqual([]);
    expect(result.output).toBe(alphabetical);
  });
});

describe("rule options", () => {
  it.each([
    { options: { order: "unknown" }, rule: "names" },
    { options: { additionalAttributes: ["rel"] }, rule: "names" },
    { options: { ignoreExpressionOrder: "always" }, rule: "names" },
    { options: { ignoreExpressionOrder: true }, rule: "values" },
    { options: { order: "alphabetical" }, rule: "values" },
    { options: { additionalAttributes: "rel" }, rule: "values" },
    { options: { additionalAttributes: [1] }, rule: "values" },
    { options: { additionalAttributes: [""] }, rule: "values" },
    { options: { additionalAttributes: ["rel sandbox"] }, rule: "values" },
    { options: { additionalAttributes: ["rel", "rel"] }, rule: "values" }
  ])("rejects $options for $rule", async ({ options, rule }) => {
    const ruleId = `attribute-order/${rule}`;

    const eslint = new ESLint({
      overrideConfig: [
        recommended,
        { rules: { [ruleId]: ["error", options] } }
      ],
      overrideConfigFile: true
    });

    // A crash inside the rule must not count as rejecting its options.
    await expect(eslint.calculateConfigForFile("sample.js")).rejects.toThrow(
      ruleId
    );
  });
});
