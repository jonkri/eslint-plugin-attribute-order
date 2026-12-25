# Architecture

This JSX tag triggers both [rules](../src/rules).

```jsx
<PhotoCard src="lake.jpg" className="photo featured" />
```

`names` moves `className` before `src`. `values` moves `featured` before
`photo`. The edits overlap. With `--fix`, ESLint applies one and runs the rules
again on the updated text to apply the other.

## How ESLint runs a rule

[`src/index.ts`](../src/index.ts) exports a plugin with two rules and the
[`recommended` preset](../README.md#configuration). ESLint is a peer dependency,
so the plugin uses the project's copy of ESLint.

The project's [parser](../README.md#configuration-from-scratch) turns a file
into a tree of **nodes**, such as an opening tag or one of its props. A rule
registers **visitors**, callbacks that ESLint runs for a particular node type.
ESLint's guide to
[custom rules](https://eslint.org/docs/latest/extend/custom-rules) covers the
rest of the rule API.

[`visitorDispatch.ts`](../src/utils/visitorDispatch.ts) connects visitors to
[adapters](../src/adapters), which translate parser nodes into
[shared types](../src/types.ts) for the [sorting code](../src/core).

- [HTML](../src/adapters/htmlAdapter.ts) uses `Tag`, `ScriptTag` and `StyleTag`
  from `html/html`. An incomplete attribute can lack a name.
- [JSX and TSX](../src/adapters/jsxAdapter.ts) use `JSXOpeningElement` for
  opening tags like `PhotoCard` above.
- [Vue.js](../src/adapters/vueAdapter.ts) uses `defineTemplateBodyVisitor`, a
  helper that `vue-eslint-parser` provides through
  `context.sourceCode.parserServices`. It registers visitors for `VStartTag` in
  templates and JSX in scripts.

A missing quote can make an attribute span the next tag. The HTML and Vue.js
adapters skip start tags whose attribute ranges look unreliable, even when the
parser recovers without reporting an error. The rule reference
[lists those cases](rules/names.md#tags-the-rule-skips).

ESLint's TypeScript types assume JavaScript nodes.
[`createRule.ts`](../src/utils/createRule.ts) tells TypeScript to accept our
visitors for the other node types.

## From a report to a fix

Both rules report a message with a location. A report can carry a fix, which is
a **range** and its replacement text. The range `[start, end]` selects the same
text as `sourceCode.text.slice(start, end)`. `names` can also attach a
suggestion, an edit that ESLint applies only when someone picks it in an editor.

In the example, the first rule highlights `className` but replaces both props.
The second replaces only `photo featured`, leaving the quotes in place.

### Moving attributes

An `AttributeDescriptor` stores the original name for messages, the name used
for sorting and the range of the whole attribute. For example, Vue.js `:src`
sorts as `src`.

[`attributeSorting.ts`](../src/core/attributeSorting.ts) splits a tag into
**segments** at [barriers such as `{...props}`][barriers]. It compares
attributes within each segment by [Vue.js group](../src/core/vueGroupRanking.ts)
when enabled, then by [name](rules/names.md#how-names-compare). The rule reports
each **adjacent inversion**, two neighboring attributes in the wrong order.

[barriers]: rules/names.md#why-some-attributes-stay-in-place

The adapters give each attribute a `kind` that says [what evaluating its value
can do][expressions]. A `constant` value moves freely. A `read` such as
`src={src}` runs no code, so reads can pass each other. An `effectful` value,
such as a call, keeps its place among reads and other effectful values, because
it could change what a read sees.
[`expressions.ts`](../src/adapters/expressions.ts) classifies JSX and Vue.js
expressions and treats any syntax it does not list as `effectful`. HTML template
expressions are opaque, so they are `effectful` too.

[expressions]: rules/names.md#which-expressions-can-move

`runtimeCollisionKeys` identifies attributes that write to the same target and
must also stay in order. For example, `class` and `className` can set the same
DOM attribute in React and Vue.js, and every listener for one event shares a
key. Runtime directives such as `v-show` share a key too, because Vue.js calls
their hooks in tag order.

Tracking the greatest evaluated attribute, the last effectful one and the last
write to each key catches conflicts even between nonadjacent attributes. Every
report in a segment gets the same result. It records the two attributes in
conflict, so each message can name them even when it reports another pair.

With [`ignoreExpressionOrder`](rules/names.md#ignoreexpressionorder), the sort
skips the expression check. Only attributes that share a key can then turn an
edit into a suggestion.

- An `automatic` edit becomes the fix. It spans the first changed attribute
  through the last and preserves the spacing between them.
- After a conflict, the edit is `suggested`. The report [explains the
  reason][review] and offers the edit as a suggestion.
- A missing separator or a comment between JSX props leaves the segment
  `manual`, [with no edit][manual-fix].

[manual-fix]: rules/names.md#when-the-source-needs-a-change-first
[review]: rules/names.md#when-a-fix-needs-review

Checking safety in one pass and sharing the edit reduced median lint time from
about 65 ms to 7 ms for 500 JSX props in reverse order. The local benchmark used
`ESLint.lintText` with the preset, four warmups and nine measured runs on macOS
arm64 with Node.js 24.15.0 and ESLint 10.8.1.

### Sorting values

[`values.ts`](../src/rules/values.ts) selects the
[attribute names to sort](rules/values.md#which-values-to-sort). Adapters return
the ranges of matching static values, excluding quotes.

[`tokenSorting.ts`](../src/core/tokenSorting.ts) skips possible character
references. It finds the first out-of-order pair and sorts all
[tokens](rules/values.md#how-fixes-work) without changing the whitespace between
them.

## Building and testing a change

`npm run build` compiles `src` to `dist` with `tsc`. The package is an ES
module. Its `"module.exports"` export makes `require` return the plugin itself,
so CommonJS configs can load it too.

Run `npm ci` and `npm run verify` to reproduce the full CI check on Node.js 26.
Use `npm test` for a quick test run.

- [Unit tests](../tests/unit) check token sorting and Vue.js group order.
- [Rule tests](../tests/rules) run examples through each parser. JSX and TSX
  share the same cases. A `valid` example must produce no reports. An `invalid`
  example with `output: null` must trigger a report and stay unchanged.
- [Integration tests](../tests/integration) check the preset, rule options and
  documented configurations. They run the README config on a sample for each
  format and check that a second run makes no edits.
- [The package test](../tests/packedPackage.test.mjs) installs the archive from
  `npm pack`, then type-checks and runs examples using `import` and `require`.
