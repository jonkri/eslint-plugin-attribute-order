import { run } from "eslint-vitest-rule-tester";

import { jsxAndTsxConfigs } from "../languageConfigs.js";
import { values } from "../../src/rules/values.js";

for (const { configs, syntax } of jsxAndTsxConfigs) {
  run({
    configs,
    invalid: [
      {
        code: '<figure className="photo featured" />',
        errors: [
          {
            column: 19,
            endColumn: 35,
            message: "'featured' should precede 'photo' in 'className'.",
            messageId: "valueTokensOutOfOrder"
          }
        ],
        output: '<figure className="featured photo" />'
      },
      {
        code: "<figure class='photo featured' />",
        errors: ["valueTokensOutOfOrder"],
        output: "<figure class='featured photo' />"
      },
      // Additional names must match exactly, and the defaults stay sorted.
      {
        code: `
          <PhotoCard className="photo featured" {...props} tags="lake fog"
            Tags="wide cover" />
        `,
        errors: ["valueTokensOutOfOrder", "valueTokensOutOfOrder"],
        options: [{ additionalAttributes: ["tags"] }],
        output: `
          <PhotoCard className="featured photo" {...props} tags="fog lake"
            Tags="wide cover" />
        `
      }
    ],
    name: `values (${syntax})`,
    rule: values,
    valid: [
      '<figure CLASSNAME="photo featured" />',
      '<figure classname="photo featured" />',
      // Even strings inside expressions are outside the rule's scope.
      "<figure className={'photo featured'} />",
      "<figure className={`photo featured`} />",
      '<figure className={clsx("photo", "featured")} />',
      '<figure className="photo &amp;" />',
      '<figure className="photo &#x7a;" />'
    ]
  });
}
