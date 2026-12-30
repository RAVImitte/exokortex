import { readFileSync, writeFileSync } from "node:fs";

// The Worker cannot read files, so the starter portfolio is bundled as a module.
// Run `pnpm template` after changing anything in templates/portfolio.
const files = [
  ".gitignore",
  "package.json",
  "index.html",
  "vite.config.ts",
  "tsconfig.json",
  "exokortex.json",
  "README.md",
  "src/main.tsx",
  "src/App.tsx",
  "src/content.ts",
  "src/styles.css",
  "src/vite-env.d.ts",
  "src/data/profile.json",
];

const entries = files.map((path) => ({
  path,
  content: readFileSync(`templates/portfolio/${path}`, "utf8").replaceAll("\r\n", "\n"),
}));

writeFileSync(
  "packages/orchestrator/src/template-scaffold.ts",
  `// Made by scripts/template-scaffold.ts. Edit templates/portfolio instead.
export const portfolioTemplateFiles: { path: string; content: string }[] = ${JSON.stringify(entries, null, 2)};\n`,
);
