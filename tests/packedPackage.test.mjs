import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import { tmpdir } from "node:os";

const commandTimeoutMilliseconds = 30 * 1000;

// Each consumer runs both rules on one tag and prints the result.
const consumerSource = `
  import { Linter } from "eslint";

  const { output } = new Linter().verifyAndFix(
    '<PhotoCard src="lake.jpg" className="photo featured" />',
    [
      attributeOrder.configs.recommended,
      {
        files: ["**/*.jsx"],
        languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } }
      }
    ],
    "fixture.jsx"
  );

  console.log(output);
`;

const fixedTag = '<PhotoCard className="featured photo" src="lake.jpg" />',
  projectDirectory = fileURLToPath(new URL("..", import.meta.url));

const typescriptCompilerPath = join(
  projectDirectory,
  "node_modules",
  "typescript",
  "bin",
  "tsc"
);

test("the packed package runs ESM and CommonJS consumers", (testContext) => {
  const temporaryDirectory = mkdtempSync(
    join(tmpdir(), "eslint-plugin-attribute-order-package-")
  );

  testContext.after(() => {
    rmSync(temporaryDirectory, { recursive: true });
  });

  const consumerDirectory = join(temporaryDirectory, "consumer");

  // The npm script has already built the package. npm prints the file name of
  // the archive.
  const archiveName = run(
    "npm",
    ["pack", "--ignore-scripts", "--pack-destination", temporaryDirectory],
    projectDirectory
  ).trim();

  writeConsumerFiles(consumerDirectory);

  // Outside the CI matrix, reuse the installed ESLint to stay offline.
  const eslintVersion = process.env.ESLINT_VERSION;

  const eslintArguments = eslintVersion
    ? [`eslint@${eslintVersion}`]
    : ["--offline", join(projectDirectory, "node_modules", "eslint")];

  run(
    "npm",
    [
      "install",
      "--ignore-scripts",
      "--no-audit",
      ...eslintArguments,
      join(temporaryDirectory, archiveName)
    ],
    consumerDirectory
  );

  run(
    process.execPath,
    [
      typescriptCompilerPath,
      "--module",
      "NodeNext",
      "--outDir",
      "dist",
      "--strict",
      "smoke.cts",
      "smoke.mts"
    ],
    consumerDirectory
  );

  for (const smokeTestFile of ["dist/smoke.cjs", "dist/smoke.mjs"]) {
    assert.equal(
      run(process.execPath, [smokeTestFile], consumerDirectory),
      `${fixedTag}\n`
    );
  }
});

/**
 * @param {string} command
 * @param {string[]} commandArguments
 * @param {string} workingDirectory
 */
function run(command, commandArguments, workingDirectory) {
  // A failure carries the captured output in its error.
  return execFileSync(command, commandArguments, {
    cwd: workingDirectory,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: commandTimeoutMilliseconds
  });
}

/** @param {string} directory */
function writeConsumerFiles(directory) {
  mkdirSync(directory);

  writeFileSync(
    join(directory, "package.json"),
    JSON.stringify({ private: true })
  );

  writeFileSync(
    join(directory, "smoke.cts"),
    `import attributeOrder = require("eslint-plugin-attribute-order");${consumerSource}`
  );
  writeFileSync(
    join(directory, "smoke.mts"),
    `import attributeOrder from "eslint-plugin-attribute-order";${consumerSource}`
  );
}
