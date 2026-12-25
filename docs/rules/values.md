# `attribute-order/values`

Sort static class lists in HTML, JSX, TSX and Vue.js templates. A **static**
value is plain text in the tag, outside any expression. The
[`recommended` preset](../../README.md#configuration) also
[sorts the attributes themselves](names.md).

```html
<!-- Before -->
<article class="featured card wide"></article>

<!-- After autofix -->
<article class="card featured wide"></article>
```

## Which values to sort

| Syntax           | Names                | Name matching      |
| ---------------- | -------------------- | ------------------ |
| HTML             | `class`              | Ignores ASCII case |
| JSX and TSX      | `class`, `className` | Exact spelling     |
| Vue.js templates | `class`              | Ignores ASCII case |

Sorting preserves ordinary CSS class matches but changes the exact string. If
you rely on selectors like `[class="featured card"]` or compare the full string
in tests, [disable this rule](../../README.md#keep-an-existing-class-sorter).

### `additionalAttributes`

Components often take class lists through other attributes, such as
`enter-active-class` on a Vue.js `<Transition>` or `containerClassName` in a
React library. List those names in `additionalAttributes` to sort them too. The
names in the table stay sorted.

```js
import attributeOrder from "eslint-plugin-attribute-order";

export default [
  // Keep your existing configuration here.
  attributeOrder.configs.recommended,
  {
    rules: {
      "attribute-order/values": [
        "error",
        { additionalAttributes: ["enter-active-class", "leave-active-class"] }
      ]
    }
  }
];
```

Names match as in the table. HTML and Vue.js ignore ASCII case but not hyphens,
so list both `enter-active-class` and `enterActiveClass` if you use both. JSX
and TSX match the exact spelling. ESLint rejects empty strings and names
containing ASCII whitespace.

Avoid attributes where order matters. Reordering the IDs in
[`aria-labelledby`](https://www.w3.org/TR/wai-aria-1.2/#aria-labelledby) can
change the label a screen reader announces. [`autocomplete`][autocomplete] also
requires a specific order.

[autocomplete]:
  https://developer.mozilla.org/en-US/docs/Web/HTML/Attributes/autocomplete

## How fixes work

The rule splits the value into words (**tokens**) at ASCII whitespace (spaces,
tabs, line feeds, form feeds and carriage returns). It reports the first
out-of-order pair and sorts all the words using JavaScript's case-sensitive
string comparison. For example, `p-10` precedes `p-2`.

Fixes preserve duplicates, quotes and spacing. In `class="z  a b"`, the double
space stays after the first word, giving `class="a  b z"`.

## Why a value might be skipped

**Expressions.** The rule skips HTML template expressions recognized by the
[configured parser](../../README.md#configuration-from-scratch), JSX and TSX
expressions such as `className={classes}`, and Vue.js bindings such as
`:class="classes"`. This includes string literals inside expressions.

**Undeclared template syntax in HTML.** The rule skips a value containing `{`,
`}` or `<`. Those characters mark template code that the parser was not told
about, as in `class="photo {% if wide %}wide{% endif %}"`, where sorting the
words would pull the `{% if %}` block apart.

**Character references.** `&#32;` stands for a space, so `class="z&#32;a"`
contains two classes. The rule skips the entire value if it finds `&` followed
by an ASCII letter, `&#` followed by a digit, or `&#x` or `&#X` followed by a
hexadecimal digit, even without a closing semicolon.

```html
<!-- Left unchanged -->
<div class="z &amp; a"></div>
<div class="z &#38; a"></div>
<div class="z &#x26; a"></div>
```

Tailwind variants such as `[&>*]:block` and `[&:hover]:underline` remain
sortable.

**Unreliable markup.** Like `names`, the rule skips
[tags that the parser may have misread](names.md#tags-the-rule-skips).
