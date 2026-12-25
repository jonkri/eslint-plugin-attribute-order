import { run } from "eslint-vitest-rule-tester";

import { htmlConfig } from "../languageConfigs.js";
import { values } from "../../src/rules/values.js";

run({
  configs: htmlConfig,
  invalid: [
    {
      code: '<figure CLASS="photo featured"></figure>',
      errors: [
        {
          column: 16,
          endColumn: 30,
          message: "'featured' should precede 'photo' in 'CLASS'.",
          messageId: "valueTokensOutOfOrder"
        }
      ],
      output: '<figure CLASS="featured photo"></figure>'
    },
    {
      code: "<figure class='\n  photo\n  featured\n'></figure>",
      errors: ["valueTokensOutOfOrder"],
      output: "<figure class='\n  featured\n  photo\n'></figure>"
    },
    // Additional names ignore ASCII case, and class stays sorted.
    {
      code: '<figure class="photo featured" CLASSNAME="wide cover"></figure>',
      errors: ["valueTokensOutOfOrder", "valueTokensOutOfOrder"],
      options: [{ additionalAttributes: ["classname"] }],
      output: '<figure class="featured photo" CLASSNAME="cover wide"></figure>'
    },
    {
      code: '<figure data-Å="lake fog" data-å="lake fog"></figure>',
      errors: ["valueTokensOutOfOrder"],
      options: [{ additionalAttributes: ["DATA-å"] }],
      output: '<figure data-Å="lake fog" data-å="fog lake"></figure>'
    },
    {
      code: '<figure class="flex [&>*]:block"></figure>',
      errors: ["valueTokensOutOfOrder"],
      output: '<figure class="[&>*]:block flex"></figure>'
    }
  ],
  name: "values",
  rule: values,
  valid: [
    '<figure class=""></figure>',
    '<figure class="photo {{ size }} featured"></figure>',
    "<figure class></figure>",
    '<figure classname="photo featured"></figure>',
    {
      code: '<img {{name}}="photo featured">',
      options: [{ additionalAttributes: ["{{name}}"] }]
    },
    '<textarea><b class="photo featured"></textarea>',
    // These delimiters differ from the {{ ... }} that the parser was given.
    '<figure class="photo {% if wide %}wide{% endif %} featured"></figure>',
    '<figure class="photo <%= size %> featured"></figure>',
    // Each value would need sorting if the reference were ignored.
    '<figure class="photo &#122;"></figure>',
    '<figure class="photo&#32;featured cover"></figure>'
  ]
});
