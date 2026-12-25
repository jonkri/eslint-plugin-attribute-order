import { run } from "eslint-vitest-rule-tester";

import { jsxAndTsxConfigs } from "../languageConfigs.js";
import { names } from "../../src/rules/names.js";

// A plain read can move past another read but not past code that runs.
const reads = [
  "!wide",
  "[src]",
  "`${name}.jpg`",
  "src",
  "this",
  "typeof src",
  "wide && src",
  "wide ? src : fallback",
  "width * 2",
  "{ [key]: 640 }",
  "{ src }"
];

const typeScriptReads = ["src as string", "src satisfies string", "src!"];

for (const { configs, syntax } of jsxAndTsxConfigs) {
  const readsForSyntax =
    syntax === "TSX" ? [...reads, ...typeScriptReads] : reads;

  run({
    configs,
    invalid: [
      {
        code: '<figure id="lake" className="photo" />\n/* next photo */',
        errors: [
          {
            column: 19,
            data: { currentName: "className", previousName: "id" },
            endColumn: 28,
            endLine: 1,
            line: 1,
            messageId: "attributeOutOfOrder"
          }
        ],
        output: '<figure className="photo" id="lake" />\n/* next photo */'
      },
      {
        code: '<PhotoCard src="lake.jpg"featured />',
        errors: ["missingSpace"],
        output: null
      },
      // The suggestion offers the sort for review.
      {
        code: "<img src={getSource()} alt={getAlt()} />",
        errors: [
          {
            message:
              "Attribute 'alt' should precede 'src'. Sorting would evaluate 'alt' before 'src'. If that is safe, apply the suggestion in your editor.",
            suggestions: [
              {
                desc: "Sort these attributes.",
                fix: {
                  range: [5, 37],
                  text: "alt={getAlt()} src={getSource()}"
                },
                messageId: "sortAttributes"
              }
            ]
          }
        ],
        output: null
      },
      // Both reports name the two nonadjacent calls that block the fix.
      {
        code: '<img src={getSource()} loading="lazy" alt={getAlt()} />',
        errors: [
          {
            data: {
              currentName: "loading",
              earlierName: "src",
              laterName: "alt",
              previousName: "src"
            },
            messageId: "expressionOrder"
          },
          {
            data: {
              currentName: "alt",
              earlierName: "src",
              laterName: "alt",
              previousName: "loading"
            },
            messageId: "expressionOrder"
          }
        ],
        output: null
      },
      // The option lets calls and reads move like any other value.
      ...["<img />", "{getSource()}", "{photo.src}"].map((value) => ({
        code: `<Photo src=${value} alt={getAlt()} />`,
        errors: ["attributeOutOfOrder"],
        options: [{ ignoreExpressionOrder: true }],
        output: `<Photo alt={getAlt()} src=${value} />`
      })),
      // Two props that set the same attribute still need review.
      {
        code: `
          <label id={getId()} className={getClass()}
            htmlFor="photo" for="gallery" />
        `,
        errors: [
          {
            data: {
              currentName: "className",
              earlierName: "htmlFor",
              laterName: "for",
              previousName: "id"
            },
            messageId: "runtimeCollision"
          },
          {
            data: {
              currentName: "for",
              earlierName: "htmlFor",
              laterName: "for",
              previousName: "htmlFor"
            },
            messageId: "runtimeCollision"
          }
        ],
        options: [{ ignoreExpressionOrder: true }],
        output: null
      },
      // A value that never changes can move past a call.
      ...[
        '"lake.jpg"',
        "() => getSource()",
        "-1",
        "/lake/u",
        "640",
        "[, 480]",
        "[640, 480]",
        "`lake.jpg`",
        "function () {}",
        "null",
        "{ width: 640 }"
      ].map((value) => ({
        code: `<Photo src={${value}} alt={getAlt()} />`,
        errors: ["attributeOutOfOrder"],
        output: `<Photo alt={getAlt()} src={${value}} />`
      })),
      ...readsForSyntax.flatMap((read) => [
        {
          code: `<Photo src={${read}} alt={alt} />`,
          errors: ["attributeOutOfOrder"],
          output: `<Photo alt={alt} src={${read}} />`
        },
        // The call could change what the read sees.
        {
          code: `<Photo src={${read}} alt={getAlt()} />`,
          errors: ["expressionOrder"],
          output: null
        }
      ]),
      // Anything else may run code, so a later read stays behind it.
      ...[
        "<img />",
        "{(index = 1)}",
        "{<img />}",
        "{[...sources]}",
        "{delete photo.src}",
        "{getSource()}",
        "{index++}",
        "{label`Lake`}",
        "{new Image()}",
        "{photo.src}",
        "{photo?.src}",
        "{photos[0]}",
        "{{ ...photo }}"
      ].map((value) => ({
        code: `<Photo src=${value} alt={alt} />`,
        errors: ["expressionOrder"],
        output: null
      })),
      // The reads swap behind the call, and the static prop moves freely.
      {
        code: `
          <Photo alt={getAlt()} width={width} height={height}
            className="photo" />
        `,
        errors: ["attributeOutOfOrder", "attributeOutOfOrder"],
        output: `
          <Photo alt={getAlt()} className="photo" height={height}
            width={width} />
        `
      },
      // Moving the call would make it run before height is read.
      {
        code: "<Photo height={height} alt={getAlt()} />",
        errors: ["expressionOrder"],
        output: null
      },
      {
        code: '<use xlink:href="#camera" fill="red" />',
        errors: ["attributeOutOfOrder"],
        output: '<use fill="red" xlink:href="#camera" />'
      },
      ...[
        '<figure className="photo" class="featured" />',
        '<label htmlFor="photo" for="gallery" />',
        '<figure data-id="lake" DATA-ID="sky" />',
        '<path strokeWidth="2" stroke-width="3" />',
        '<use xlinkHref="#lake" xlink:href="#sky" />'
      ].map((code) => ({ code, errors: ["runtimeCollision"], output: null })),
      {
        code: '<PhotoCard className="photo" class="featured" />',
        errors: ["attributeOutOfOrder"],
        output: '<PhotoCard class="featured" className="photo" />'
      },
      // The last title still wins after moving the other prop.
      {
        code: '<PhotoCard title={title} title="Lake" featured />',
        errors: ["attributeOutOfOrder"],
        output: '<PhotoCard featured title={title} title="Lake" />'
      },
      // Even a comment next to an unmoved prop blocks the whole opening tag.
      ...[
        '<img /* lake */ alt="Lake" src="lake.jpg" height="480" />',
        '<img src="lake.jpg" /* caption */ alt="Lake" />',
        '<img src="lake.jpg" alt="Lake" /* caption */ />'
      ].map((code) => ({
        code,
        errors: ["boundaryComment"],
        output: null
      })),
      {
        code: `
          <img src="lake.jpg" alt="Lake" /* defaults */ {...props}
            width="640" height="480" />
        `,
        errors: ["boundaryComment", "boundaryComment"],
        output: null
      },
      // A comment inside a prop or spread stays with it.
      {
        code: '<button onClick={/* preview */ zoom} aria-label="Zoom" />',
        errors: ["attributeOutOfOrder"],
        output: '<button aria-label="Zoom" onClick={/* preview */ zoom} />'
      },
      {
        code: `
          <img src="lake.jpg" alt="Lake" {.../* defaults */ props}
            width="640" height="480" />
        `,
        errors: ["attributeOutOfOrder", "attributeOutOfOrder"],
        output: `
          <img alt="Lake" src="lake.jpg" {.../* defaults */ props}
            height="480" width="640" />
        `
      },
      // A nested tag and its parent have independent comment boundaries.
      {
        code: `
          <PhotoCard preview={<img alt="Lake" /* original */ src="lake.jpg" />}
            featured />
        `,
        errors: ["attributeOutOfOrder"],
        output: `
          <PhotoCard featured
            preview={<img alt="Lake" /* original */ src="lake.jpg" />} />
        `
      },
      {
        code: `
          <PhotoCard cover={<img src="lake.jpg" alt="Lake" />}
            /* album */ featured />
        `,
        errors: ["attributeOutOfOrder"],
        output: `
          <PhotoCard cover={<img alt="Lake" src="lake.jpg" />}
            /* album */ featured />
        `
      }
    ],
    name: `names (${syntax})`,
    rule: names,
    valid: [
      '<PhotoCard Zoom="2" alt="Lake" />',
      '<figure title="Lake" title={title} />',
      '<img src="lake.jpg" {...props} alt="Lake" />'
    ]
  });
}
