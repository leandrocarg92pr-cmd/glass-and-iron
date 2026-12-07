// Lint of the built bundle for undefined identifiers (release.py static level).
// release.py extracts the inline scripts of index.html into one classic script, copies this file beside it in the
// temp folder and runs the ESLint from frontend/node_modules; GI_GLOBALS points at the `globals` package there.
import { pathToFileURL } from "node:url";

const globals = (await import(pathToFileURL(process.env.GI_GLOBALS).href)).default;

export default [
  {
    files: ["**/*.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "script",
      globals: {
        ...globals.browser,
        // the parts are classic scripts sharing one global scope; names one part reads from another are declared
        // at top level and need no entry here. These come from outside the bundle:
        module: "readonly", // engine.js, tube.js, templates.js also export for Node (`typeof module` guards)
        require: "readonly",
        __dirname: "readonly",
      },
    },
    linterOptions: { reportUnusedDisableDirectives: "off" },
    rules: { "no-undef": "error" },
  },
];
