import react from "eslint-plugin-react";
export default [
  { ignores: ["**/.next/**"] },
  {
    files: ["**/*.{js,mjs,jsx}"],
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { react },
    rules: {
      "no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "no-dupe-keys": "error",
      "no-unreachable": "error",
      "no-undef": "error",
      "react/jsx-uses-vars": "error",
      "react/jsx-key": "error",
      "react/jsx-no-undef": "error",
    },
  },
  {
    languageOptions: {
      globals: Object.fromEntries(
        "process Buffer console crypto fetch AbortController AbortSignal setInterval clearInterval window document navigator sessionStorage localStorage location FormData URLSearchParams self caches URL"
          .split(" ")
          .map((k) => [k, "readonly"]),
      ),
    },
  },
];
