/**
 * Builds a template that the recommended config of `eslint-plugin-vue` accepts
 * as formatted. The exact whitespace matters, so the lines are joined.
 */
export function vueFigure(attributes: readonly string[]): string {
  return [
    "<template>",
    "  <figure",
    ...attributes.map((attribute) => `    ${attribute}`),
    "  />",
    "</template>",
    ""
  ].join("\n");
}

export function vueTemplate(markup: string): string {
  return `<template>${markup}</template>`;
}

export function vueTemplateCase(markup: string) {
  return { code: vueTemplate(markup), filename: "component.vue" };
}
