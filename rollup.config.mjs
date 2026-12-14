import resolve from "@rollup/plugin-node-resolve";
import terser from "@rollup/plugin-terser";
import { readFileSync } from "node:fs";

// HACS distributes just the JS file, so include the bundled Lit license there.
const license = readFileSync("node_modules/lit/LICENSE", "utf8").replace(/\r\n/g, "\n").trim();

export default {
  input: "src/ha-notification-card.js",
  output: {
    file: "dist/ha-notification-card.js",
    format: "es",
    banner: `/*! Lit, LitElement, lit-html and reactive-element\n${license}\n*/`,
  },
  plugins: [resolve(), terser()],
};
