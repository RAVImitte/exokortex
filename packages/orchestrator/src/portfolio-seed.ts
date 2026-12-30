import { caseStudySlug, projectDataFile, templateProjectContent } from "./portfolio.js";
import { portfolioTemplateFiles } from "./template-scaffold.js";
import type { EngineerProject } from "./engineer.js";

const PROJECT_PATTERN = "src/content/projects/{slug}.json";
export const starterProfilePath = "src/data/profile.json";

const SAMPLE_NAME = "Avery Chen";
const SAMPLE_EMAIL = "avery.chen@example.com";

/** The person a starter portfolio is about. Unknown fields stay empty and are not shown. */
export interface StarterProfile {
  name: string;
  role: string;
  bio: string;
  location: string;
  email: string;
  links: { label: string; href: string }[];
}

/** Uses only what the person already shows on their public GitHub profile. */
export function starterProfile(user: {
  login: string;
  name?: string;
  bio?: string;
  location?: string;
  website?: string;
  email?: string;
}): StarterProfile {
  const website = webAddress(user.website ?? "");
  return {
    name: user.name?.trim() || user.login,
    role: "",
    bio: user.bio?.replace(/\s+/g, " ").trim() ?? "",
    location: user.location?.trim() ?? "",
    email: user.email?.trim() ?? "",
    links: [
      { label: "GitHub", href: `https://github.com/${user.login}` },
      ...(website ? [{ label: "Website", href: website }] : []),
    ],
  };
}

/** True while a starter still shows the sample person, so it is safe to fill in. */
export function isSampleProfile(content: string | null): boolean {
  if (!content) return false;
  try {
    const parsed = JSON.parse(content) as { name?: unknown; email?: unknown } | null;
    return parsed?.name === SAMPLE_NAME && parsed.email === SAMPLE_EMAIL;
  } catch {
    return false;
  }
}

export function starterProjectPath(repositoryName: string): string {
  return projectDataFile(PROJECT_PATTERN, caseStudySlug(shortName(repositoryName)));
}

export function projectFromSource(input: {
  name: string;
  url: string;
  description?: string | null;
  language?: string | null;
  readme?: string | null;
  packageJson?: string | null;
}): EngineerProject {
  const short = shortName(input.name);
  const slug = caseStudySlug(short);
  const fromReadme = summaryFromReadme(input.readme ?? "");
  const manifest = packageDetails(input.packageJson ?? "");
  return {
    slug,
    name: short,
    description: input.description?.trim() || fromReadme || manifest.description || null,
    architecture: null,
    technologies: [...new Set([...(input.language ? [input.language] : []), ...manifest.stack])],
    sourceUrl: input.url,
  };
}

export function portfolioSeedFiles(input: {
  projects: EngineerProject[];
  /** Set to write the starter site itself, about this person. */
  profile: StarterProfile | null;
}): { path: string; content: string }[] {
  const files = input.profile ? starterFiles(input.profile) : [];
  const used = new Set<string>();
  for (const project of input.projects) {
    let slug = caseStudySlug(project.slug || project.name);
    const base = slug;
    let n = 2;
    while (used.has(slug)) {
      slug = `${base}-${n}`;
      n += 1;
    }
    used.add(slug);
    files.push({
      path: projectDataFile(PROJECT_PATTERN, slug),
      content: templateProjectContent({ ...project, slug }, null),
    });
  }
  return files;
}

function starterFiles(profile: StarterProfile): { path: string; content: string }[] {
  return portfolioTemplateFiles.map((file) => {
    if (file.path === starterProfilePath) {
      return { path: file.path, content: `${JSON.stringify(profile, null, 2)}\n` };
    }
    if (file.path === "index.html") {
      const name = escapeHtml(profile.name);
      return { path: file.path, content: file.content.replaceAll(SAMPLE_NAME, () => name) };
    }
    return { ...file };
  });
}

function shortName(name: string): string {
  return name.split("/").pop()?.trim() || name.trim();
}

function webAddress(value: string): string {
  const text = value.trim();
  if (!text) return "";
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const SUMMARY_LENGTH = 280;

/** The first real paragraph of a readme, as plain text. */
function summaryFromReadme(raw: string): string {
  const text = raw
    .replace(/\r\n?/g, "\n")
    .replace(/^(```|~~~)[\s\S]*?^\1.*$/gm, "\n\n")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(h[1-6]|table|details|script|style|pre)\b[\s\S]*?<\/\1\s*>/gi, "\n\n")
    .replace(/<\/?(?:div|p|br|hr|ul|ol|li|center|section|blockquote)\b[^>]*>/gi, "\n\n")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/^.+\n(?:=+|-+)[ \t]*$/gm, "\n\n")
    .replace(/^#{1,6}(?:[ \t].*)?$/gm, "\n\n");
  for (const block of text.split(/\n[ \t]*\n/)) {
    const lines = block
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    const list = lines.findIndex((line) => /^(?:[-*+]|\d+[.)])\s|^\|/.test(line));
    const paragraph = plainText((list < 0 ? lines : lines.slice(0, list)).join(" "));
    if (paragraph.split(" ").length < 4) continue;
    if (/bootstrapped with (?:Create React App|create-next-app)/i.test(paragraph)) return "";
    return shorten(paragraph);
  }
  return "";
}

function plainText(markdown: string): string {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^>\s*/, "")
    .replace(/[*`]/g, "")
    .replace(/(^|\W)_+(?=\S)|(?<=\S)_+(?=\W|$)/g, "$1")
    .replaceAll("&nbsp;", " ")
    .replaceAll("&quot;", '"')
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&")
    .replace(/\s+/g, " ")
    .trim();
}

function shorten(text: string): string {
  if (text.length <= SUMMARY_LENGTH) return text;
  const cut = text.slice(0, SUMMARY_LENGTH);
  const sentence = cut.search(/[.!?](?=\s)(?!.*[.!?]\s)/);
  if (sentence > 40) return cut.slice(0, sentence + 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,;:.]+$/, "")}…`;
}

const KNOWN_PACKAGES: Record<string, string> = {
  typescript: "TypeScript",
  react: "React",
  "react-native": "React Native",
  next: "Next.js",
  vue: "Vue",
  nuxt: "Nuxt",
  svelte: "Svelte",
  "@angular/core": "Angular",
  astro: "Astro",
  vite: "Vite",
  express: "Express",
  fastify: "Fastify",
  hono: "Hono",
  "@nestjs/core": "NestJS",
  electron: "Electron",
};

function packageDetails(raw: string): { description: string; stack: string[] } {
  if (!raw.trim()) return { description: "", stack: [] };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return { description: "", stack: [] };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { description: "", stack: [] };
  }
  const record = parsed as {
    description?: unknown;
    dependencies?: unknown;
    devDependencies?: unknown;
  };
  const description = typeof record.description === "string" ? record.description.trim() : "";
  const names = [
    ...dependencyNames(record.dependencies),
    ...dependencyNames(record.devDependencies),
  ];
  const stack = names.flatMap((name) => KNOWN_PACKAGES[name] ?? []).slice(0, 6);
  return { description, stack };
}

function dependencyNames(value: unknown): string[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  return Object.keys(value);
}
