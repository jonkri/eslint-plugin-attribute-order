import { run } from "eslint-vitest-rule-tester";

import { htmlConfig } from "../languageConfigs.js";
import { names } from "../../src/rules/names.js";

run({
  configs: htmlConfig,
  invalid: [
    {
      code: '<img SRC="lake.jpg" alt="Lake">',
      errors: [
        {
          column: 21,
          data: { currentName: "alt", previousName: "SRC" },
          endColumn: 24,
          messageId: "attributeOutOfOrder"
        }
      ],
      output: '<img alt="Lake" SRC="lake.jpg">'
    },
    {
      code: "<img data-å data-Å>",
      errors: ["attributeOutOfOrder"],
      output: "<img data-Å data-å>"
    },
    {
      code: '<input type="file" disabled>',
      errors: ["attributeOutOfOrder"],
      output: '<input disabled type="file">'
    },
    {
      code: "<img src=lake.jpg alt=Lake>",
      errors: ["attributeOutOfOrder"],
      output: "<img alt=Lake src=lake.jpg>"
    },
    // Moving src next to /> would change the URL to lake.jpg/.
    {
      code: '<img src=lake.jpg alt="Lake"/>',
      errors: ["unquotedValue"],
      output: null
    },
    {
      code: '<img src=lake.jpg alt="Lake" />',
      errors: ["attributeOutOfOrder"],
      output: '<img alt="Lake" src=lake.jpg />'
    },
    {
      code: '<input type="file"disabled>',
      errors: ["missingSpace"],
      output: null
    },
    {
      code: '<img src="lake.jpg" alt="Lake"{{ attrs }}>',
      errors: ["missingSpace"],
      output: null
    },
    {
      code: "<img\n  src='lake.jpg'\n  alt='Lake'\n>",
      errors: ["attributeOutOfOrder"],
      output: "<img\n  alt='Lake'\n  src='lake.jpg'\n>"
    },
    {
      code: '<img src="{{ getSource() }}" alt="{{ getAlt() }}">',
      errors: ["expressionOrder"],
      output: null
    },
    {
      code: '<img src="{{ getSource() }}" alt="{{ getAlt() }}">',
      errors: ["attributeOutOfOrder"],
      options: [{ ignoreExpressionOrder: true }],
      output: '<img alt="{{ getAlt() }}" src="{{ getSource() }}">'
    },
    // Static attributes can move as long as the calls stay in order.
    {
      code: `
        <img src="lake.jpg" height="{{ getHeight() }}"
          width="{{ getWidth() }}" alt="Lake">
      `,
      errors: [
        {
          data: { currentName: "height", previousName: "src" },
          messageId: "attributeOutOfOrder"
        },
        {
          data: { currentName: "alt", previousName: "width" },
          messageId: "attributeOutOfOrder"
        }
      ],
      output: `
        <img alt="Lake" height="{{ getHeight() }}"
          src="lake.jpg" width="{{ getWidth() }}">
      `
    },
    // {{ attrs }} can set any attribute, so each side sorts independently.
    {
      code: `
        <img src="{{ getSource() }}" alt="Lake" {{ attrs }}
          width="640" height="{{ getHeight() }}">
      `,
      errors: ["attributeOutOfOrder", "attributeOutOfOrder"],
      output: `
        <img alt="Lake" src="{{ getSource() }}" {{ attrs }}
          height="{{ getHeight() }}" width="640">
      `
    },
    {
      code: '<script src="gallery.js" defer></script>',
      errors: ["attributeOutOfOrder"],
      output: '<script defer src="gallery.js"></script>'
    },
    {
      code: '<style media="print" id="gallery"></style>',
      errors: ["attributeOutOfOrder"],
      output: '<style id="gallery" media="print"></style>'
    },
    // A text element sorts its own attributes and leaves its text alone.
    {
      code: '<textarea rows="3" cols="40"><b id="lake" class="photo"></textarea>',
      errors: ["attributeOutOfOrder"],
      output:
        '<textarea cols="40" rows="3"><b id="lake" class="photo"></textarea>'
    },
    // The parser nests the image under the unclosed <p> in the text.
    ...["TEXTAREA", "textarea", "title"].map((name) => ({
      code: `<${name}><p></${name}><img src="lake.jpg" alt="Lake">`,
      errors: ["attributeOutOfOrder"],
      output: `<${name}><p></${name}><img alt="Lake" src="lake.jpg">`
    }))
  ],
  name: "names",
  rule: names,
  valid: [
    "<figure></figure>",
    '<figure data-album="lake" DATA-ALBUM="sea"></figure>',
    "<input disabled>",
    // The parser reads the markup inside these elements as tags.
    ...["iframe", "noembed", "noframes", "plaintext", "title", "xmp"].map(
      (name) => `<${name}><b id="lake" class="photo"></${name}>`
    ),
    '<textarea><b id="lake" class="photo">',
    // A brace in a name marks delimiters that the parser was not told about.
    '<option value="lake" {% if selected %}selected{% endif %}></option>'
  ]
});
