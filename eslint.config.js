import react from "eslint-plugin-react";
export default [
  { ignores: ["dist/**"] },
  {
    files: ["**/*.{js,jsx}"],
    plugins: { react },
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: {
      "react/jsx-uses-vars": "error",
      "no-unused-vars": [
        "error",
        { args: "none", varsIgnorePattern: "^React$" },
      ],
      "no-unreachable": "error",
      "no-dupe-keys": "error",
    },
  },
];
