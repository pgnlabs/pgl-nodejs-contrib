import { defineConfig } from "eslint/config";
import globals from "globals";
import js from "@eslint/js";
import tseslint from "typescript-eslint";

const IDENT_SIZE = 2;


export default defineConfig([
  { files: ["**/*.{js,mjs,cjs,ts,mts,cts}"], plugins: { js }, extends: ["js/recommended"], languageOptions: { globals: globals.node } },
  tseslint.configs.recommended,
  {
    rules: {
      "space-before-blocks": [
        "error",
        {
          "functions": "always",
          "keywords": "always",
          "classes": "always",
        },
      ],
      "no-useless-assignment": "off",
      "eol-last": "error",
      "no-magic-numbers": "off",
      "sort-imports": "error",
      "no-async-promise-executor": "error",
      "@typescript-eslint/no-explicit-any": "warn",
      "switch-colon-spacing": [
        "error",
        {
          "after": true,
          "before": false,
        },
      ],
      "no-dupe-keys": "error",
      "comma-dangle": [
        IDENT_SIZE,
        "always-multiline",
      ],
      "indent": [
        "error",
        IDENT_SIZE,
        {
          "SwitchCase": 1,
        },
      ],
      "linebreak-style": [
        "error",
        "unix",
      ],
      "quotes": [
        "error",
        "double",
      ],
      "semi": [
        "error",
        "always",
      ],
    },
  },
]);
