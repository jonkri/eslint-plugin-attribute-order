import { run } from "eslint-vitest-rule-tester";

import { names } from "../../src/rules/names.js";
import { vueConfig } from "../languageConfigs.js";
import { vueTemplate, vueTemplateCase } from "../vueFixtures.js";

run({
  configs: vueConfig,
  invalid: [
    {
      ...vueTemplateCase('<figure ID="lake" class="photo" />'),
      errors: [
        {
          data: { currentName: "class", previousName: "ID" },
          messageId: "attributeOutOfOrder"
        }
      ],
      options: [{ order: "alphabetical" }],
      output: vueTemplate('<figure class="photo" ID="lake" />')
    },
    {
      ...vueTemplateCase("<img data-å data-Å />"),
      errors: ["attributeOutOfOrder"],
      output: vueTemplate("<img data-Å data-å />")
    },
    {
      ...vueTemplateCase('<img src="lake.jpg" :alt="caption" />'),
      errors: ["attributeOutOfOrder"],
      output: vueTemplate('<img :alt="caption" src="lake.jpg" />')
    },
    {
      ...vueTemplateCase('<img title="Lake" v-bind:src="photo.src" />'),
      errors: ["attributeOutOfOrder"],
      output: vueTemplate('<img v-bind:src="photo.src" title="Lake" />')
    },
    {
      ...vueTemplateCase('<img src=lake.jpg alt="Lake"/>'),
      errors: ["unquotedValue"],
      output: null
    },
    {
      ...vueTemplateCase('<input type="file"disabled />'),
      errors: ["missingSpace"],
      output: null
    },
    {
      ...vueTemplateCase('<input type="file" disabled/>'),
      errors: ["attributeOutOfOrder"],
      output: vueTemplate('<input disabled type="file"/>')
    },
    {
      ...vueTemplateCase('<img :src="getSource()" :alt="getAlt()" />'),
      errors: ["expressionOrder"],
      output: null
    },
    // Only @click is out of order. The two @keydown listeners tie.
    {
      ...vueTemplateCase(
        '<button @keydown.esc="close" @keydown.enter="open" @click="zoom" />'
      ),
      errors: ["attributeOutOfOrder"],
      output: vueTemplate(
        '<button @click="zoom" @keydown.esc="close" @keydown.enter="open" />'
      )
    },
    // Two reads can swap, with or without the same-name shorthand.
    {
      ...vueTemplateCase('<img :src="source" :alt="caption" />'),
      errors: ["attributeOutOfOrder"],
      output: vueTemplate('<img :alt="caption" :src="source" />')
    },
    {
      ...vueTemplateCase("<img :src :alt />"),
      errors: ["attributeOutOfOrder"],
      output: vueTemplate("<img :alt :src />")
    },
    // A property read can call a getter, so it keeps its place.
    {
      ...vueTemplateCase('<img :src="photo.src" :alt="photo.alt" />'),
      errors: ["expressionOrder"],
      output: null
    },
    // The option lets property reads and calls move like plain names.
    {
      ...vueTemplateCase('<img :src="photo.src" :alt="getAlt()" />'),
      errors: ["attributeOutOfOrder"],
      options: [{ ignoreExpressionOrder: true }],
      output: vueTemplate('<img :alt="getAlt()" :src="photo.src" />')
    },
    {
      ...vueTemplateCase(
        '<img :src="photo.src" v-if="visible" :alt="photo.alt" />'
      ),
      errors: ["attributeOutOfOrder"],
      options: [{ ignoreExpressionOrder: true, order: "vueGroups" }],
      output: vueTemplate(
        '<img v-if="visible" :alt="photo.alt" :src="photo.src" />'
      )
    },
    // Hook order still needs review. The second report names that pair too.
    {
      ...vueTemplateCase(
        '<figure v-show="isVisible()" v-focus :title="getTitle()" />'
      ),
      errors: [
        "runtimeCollision",
        {
          data: {
            currentName: ":title",
            earlierName: "v-show",
            laterName: "v-focus",
            previousName: "v-focus"
          },
          messageId: "runtimeCollision"
        }
      ],
      options: [{ ignoreExpressionOrder: true }],
      output: null
    },
    // An empty binding has no expression to check.
    {
      ...vueTemplateCase('<img :src="" :alt="caption" />'),
      errors: ["expressionOrder"],
      output: null
    },
    // Vue.js applies these directives before it reads any other value.
    {
      ...vueTemplateCase(
        '<li v-for="photo in getPhotos()" :key="photo.id" class="photo" />'
      ),
      errors: ["attributeOutOfOrder", "attributeOutOfOrder"],
      output: vueTemplate(
        '<li class="photo" :key="photo.id" v-for="photo in getPhotos()" />'
      )
    },
    ...[
      "v-cloak",
      "v-else",
      'v-else-if="isVisible()"',
      'v-if="isVisible()"',
      'v-memo="[getSize()]"',
      "v-once",
      'v-slot="{ photo }"'
    ].map((directive) => ({
      ...vueTemplateCase(`<PhotoCard ${directive} :alt="getAlt()" />`),
      errors: ["attributeOutOfOrder"],
      output: vueTemplate(`<PhotoCard :alt="getAlt()" ${directive} />`)
    })),
    {
      ...vueTemplateCase('<template #caption="{ photo }" v-if="visible" />'),
      errors: ["attributeOutOfOrder"],
      output: vueTemplate('<template v-if="visible" #caption="{ photo }" />')
    },
    // An inline handler runs on the event, so it can move past a call.
    ...['@click="() => zoom()"', '@click="zoom(photo)"', '@click="zoom++"'].map(
      (listener) => ({
        ...vueTemplateCase(`<button ${listener} :disabled="isBusy()" />`),
        errors: ["attributeOutOfOrder"],
        output: vueTemplate(`<button :disabled="isBusy()" ${listener} />`)
      })
    ),
    // Rendering reads a method handler, like any other name.
    {
      ...vueTemplateCase('<button @click="zoom" :disabled="isBusy()" />'),
      errors: ["expressionOrder"],
      output: null
    },
    // A runtime directive moves past a binding according to its expression.
    {
      ...vueTemplateCase('<figure v-zoom="scale" :title="caption" />'),
      errors: ["attributeOutOfOrder"],
      output: vueTemplate('<figure :title="caption" v-zoom="scale" />')
    },
    {
      ...vueTemplateCase('<figure v-show="isVisible()" :title="caption" />'),
      errors: ["expressionOrder"],
      output: null
    },
    // Vue.js calls the hooks of runtime directives in tag order.
    ...[
      '<figure v-show="visible" v-focus />',
      "<figure v-zoom v-focus />",
      '<input v-model="query" v-focus />'
    ].map((markup) => ({
      ...vueTemplateCase(markup),
      errors: ["runtimeCollision"],
      output: null
    })),
    // Only a component accepts v-model with an argument. There it is a prop and
    // a listener, so it has no hooks.
    {
      ...vueTemplateCase(
        '<PhotoCard v-model:title="title" v-model:caption="caption" />'
      ),
      errors: ["attributeOutOfOrder"],
      output: vueTemplate(
        '<PhotoCard v-model:caption="caption" v-model:title="title" />'
      )
    },
    {
      ...vueTemplateCase('<PhotoCard v-model:caption="caption" v-focus />'),
      errors: ["attributeOutOfOrder"],
      output: vueTemplate('<PhotoCard v-focus v-model:caption="caption" />')
    },
    // Two attributes that write to the same target keep their order.
    ...[
      '<PhotoCard :albumId="album.id" id="lake" album-id="travel" />',
      '<PhotoCard v-model:album-id="id" albumId="travel" />',
      '<PhotoCard v-model:caption="caption" onUpdate:caption="save" />',
      '<PhotoCard v-model="selected" model-value="lake" />',
      '<button @click="zoom" onclick="reset()" />',
      '<button @click="zoom" ONCLICK="reset()" />',
      '<button @click.once="zoom" onclick="reset()" />',
      // Every listener for one event counts as one target.
      '<PhotoCard @click.once="zoom" onClick="reset" />',
      '<figcaption v-html="caption" innerHTML="Lake" />',
      '<figcaption v-text="caption" textContent="Lake" />',
      '<figure className="photo" class="featured" />',
      '<figure :className="size" class="featured" />',
      '<figure className="photo" :class="size" />',
      '<figure :className="size" CLASS="photo" />',
      '<label htmlFor="photo" :FOR="target" />',
      '<label htmlFor="photo" for="gallery" />'
    ].map((markup) => ({
      ...vueTemplateCase(markup),
      errors: ["runtimeCollision"],
      output: null
    })),
    // Attributes that interact only inside the browser sort like any others.
    {
      ...vueTemplateCase('<input type="range" max="10" />'),
      errors: ["attributeOutOfOrder"],
      output: vueTemplate('<input max="10" type="range" />')
    },
    // Moving an unrelated prop preserves the order of the two writes.
    {
      ...vueTemplateCase(
        '<PhotoCard album-id="travel" :albumId="id" active />'
      ),
      errors: ["attributeOutOfOrder"],
      output: vueTemplate(
        '<PhotoCard active album-id="travel" :albumId="id" />'
      )
    },
    {
      ...vueTemplateCase('<button @click="zoom" onfocus="preview()" />'),
      errors: ["attributeOutOfOrder"],
      output: vueTemplate('<button onfocus="preview()" @click="zoom" />')
    },
    // A dynamic argument, binding object or listener map splits the tag.
    ...[
      ':[name]="value"',
      '@[event]="open"',
      'v-bind="props"',
      'v-on="handlers"',
      'v-zoom:[axis]="scale"'
    ].map((barrier) => ({
      ...vueTemplateCase(
        `<PhotoCard selected featured ${barrier} wide framed />`
      ),
      errors: ["attributeOutOfOrder", "attributeOutOfOrder"],
      output: vueTemplate(
        `<PhotoCard featured selected ${barrier} framed wide />`
      )
    })),
    // The parser treats v-pre as a directive and the other names as literals.
    {
      ...vueTemplateCase(
        '<PhotoCard albumId="travel" album-id="nature" v-pre />'
      ),
      errors: ["attributeOutOfOrder"],
      output: vueTemplate(
        '<PhotoCard album-id="nature" albumId="travel" v-pre />'
      )
    },
    {
      ...vueTemplateCase(
        '<figure :aria-hidden="hidden" @click="zoom" v-pre />'
      ),
      errors: ["attributeOutOfOrder"],
      options: [{ order: "vueGroups" }],
      output: vueTemplate(
        '<figure v-pre :aria-hidden="hidden" @click="zoom" />'
      )
    },
    {
      ...vueTemplateCase('<img :alt="caption" v-if="visible" />'),
      errors: [
        {
          column: 31,
          data: { currentName: "v-if", previousName: ":alt" },
          endColumn: 35,
          messageId: "attributeOutOfOrder"
        }
      ],
      options: [{ order: "vueGroups" }],
      output: vueTemplate('<img v-if="visible" :alt="caption" />')
    },
    // The group takes priority over the name. Digits still sort as text.
    {
      ...vueTemplateCase('<figure data-2 data-10 id="lake" />'),
      errors: ["attributeOutOfOrder", "attributeOutOfOrder"],
      options: [{ order: "vueGroups" }],
      output: vueTemplate('<figure id="lake" data-10 data-2 />')
    },
    // Vue.js grouping applies to the template while JSX stays alphabetical.
    {
      code: `
        <template><figure class="photo" id="lake" /></template>
        <script><figure id="lake" className="photo" /></script>
      `,
      errors: ["attributeOutOfOrder", "attributeOutOfOrder"],
      filename: "component.vue",
      options: [{ order: "vueGroups" }],
      output: `
        <template><figure id="lake" class="photo" /></template>
        <script><figure className="photo" id="lake" /></script>
      `
    },
    // In a script file, the parser has no template to report errors for.
    {
      code: 'const cover = <figure id="lake" className="photo" />;',
      errors: ["attributeOutOfOrder"],
      filename: "PhotoCard.jsx",
      output: 'const cover = <figure className="photo" id="lake" />;'
    }
  ],
  name: "names",
  rule: names,
  valid: [
    ...[
      '<figure :aria-hidden="hidden" @click="zoom" v-pre />',
      '<input :min="minZoom" type="range" v-model="zoom" @input="scale" />',
      // Equal names keep their order across static and bound forms.
      '<PhotoCard :albumId="album.id" albumId="travel" />',
      '<PhotoCard albumId="travel" :albumId="album.id" />',
      '<figure :class="size" class="photo" />',
      '<figure class="photo" :class="size" />',
      '<button v-on:keydown.esc="close" @keydown.enter="open" />',
      '<figure id="lake" v-on.capture="handlers" class="photo" />'
    ].map(vueTemplateCase),
    {
      ...vueTemplateCase(`
        <PhotoCard v-for="photo in photos" v-if="visible" :id="photo.slug"
          :key="photo.id" v-model="selected" v-zoom :alt="photo.alt"
          @click="open" v-html="caption" />
      `),
      options: [{ order: "vueGroups" }]
    },
    {
      ...vueTemplateCase(
        '<figure @click="zoom" v-on="handlers" class="photo" />'
      ),
      options: [{ order: "vueGroups" }]
    }
  ]
});
