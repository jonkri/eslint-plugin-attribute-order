import { run } from "eslint-vitest-rule-tester";

import { values } from "../../src/rules/values.js";
import { vueConfig } from "../languageConfigs.js";
import { vueTemplate, vueTemplateCase } from "../vueFixtures.js";

run({
  configs: vueConfig,
  invalid: [
    {
      ...vueTemplateCase('<figure CLASS="photo featured" />'),
      errors: [
        {
          column: 25,
          endColumn: 41,
          message: "'featured' should precede 'photo' in 'CLASS'.",
          messageId: "valueTokensOutOfOrder"
        }
      ],
      output: vueTemplate('<figure CLASS="featured photo" />')
    },
    {
      ...vueTemplateCase("<figure class='\n  photo\n  featured\n' />"),
      errors: ["valueTokensOutOfOrder"],
      output: vueTemplate("<figure class='\n  featured\n  photo\n' />")
    },
    {
      ...vueTemplateCase('<figure data-Å="lake fog" data-å="lake fog" />'),
      errors: ["valueTokensOutOfOrder"],
      options: [{ additionalAttributes: ["DATA-å"] }],
      output: vueTemplate('<figure data-Å="lake fog" data-å="fog lake" />')
    },
    // An additional name ignores ASCII case in the template but not in JSX.
    {
      code: `
        <template>
          <PhotoCard class="photo featured" Tags="lake fog" />
        </template>
        <script><PhotoCard tags="sea fog" Tags="wide cover" /></script>
      `,
      errors: [
        "valueTokensOutOfOrder",
        "valueTokensOutOfOrder",
        "valueTokensOutOfOrder"
      ],
      filename: "component.vue",
      options: [{ additionalAttributes: ["tags"] }],
      output: `
        <template>
          <PhotoCard class="featured photo" Tags="fog lake" />
        </template>
        <script><PhotoCard tags="fog sea" Tags="wide cover" /></script>
      `
    },
    // Only JSX in the script treats className as a class list.
    {
      code: `
        <template>
          <figure class="photo featured" className="wide cover" />
        </template>
        <script><img className="wide cover" classname="sea fog" /></script>
      `,
      errors: ["valueTokensOutOfOrder", "valueTokensOutOfOrder"],
      filename: "component.vue",
      output: `
        <template>
          <figure class="featured photo" className="wide cover" />
        </template>
        <script><img className="cover wide" classname="sea fog" /></script>
      `
    },
    {
      code: '<script><figure className="photo featured" /></script>',
      errors: ["valueTokensOutOfOrder"],
      filename: "component.vue",
      output: '<script><figure className="featured photo" /></script>'
    }
  ],
  name: "values",
  rule: values,
  valid: [
    '<PhotoCard className="photo featured" />',
    `<figure :class="'photo featured'" />`,
    '<figure v-bind:class="{ wide: isWide, featured: isCover }" />',
    '<svg viewBox="0 0 640 480" />',
    "<figure class />",
    "<figure class=photo />",
    '<figure class="&copy photo featured" />',
    '<figure class="photo black&amp;white" />'
  ].map(vueTemplateCase)
});
