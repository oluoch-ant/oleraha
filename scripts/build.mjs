// Bundles the Firebase SDK into public/vendor/firebase.js.
// Run with `npm run build`. The output is committed so `firebase deploy`
// works from a fresh clone without a build step.
import { build } from "esbuild";
import { mkdirSync } from "node:fs";

mkdirSync("public/vendor", { recursive: true });
await build({
  entryPoints: ["src/firebase-sdk.js"],
  bundle: true,
  format: "esm",
  minify: true,
  target: ["es2020"],
  outfile: "public/vendor/firebase.js",
  legalComments: "none"
});
console.log("Built public/vendor/firebase.js");
