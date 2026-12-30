import { readFileSync } from "node:fs";
import { GitHubProvider } from "@exokortex/github";
import { portfolioSeedFiles, starterProfile } from "@exokortex/orchestrator";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import type { Env } from "../src/env.js";
import { seal } from "../src/session.js";
import { seed, testDatabase } from "./database.js";

afterEach(() => vi.restoreAllMocks());

const template = (path: string) =>
  readFileSync(new URL(`../../../templates/portfolio/${path}`, import.meta.url), "utf8");

async function fixture(input: { tree: string[]; profile?: string }) {
  const data = testDatabase();
  const { user, connection } = await seed(data.db);
  const names = ["acme/hidden", "acme/site", "acme/unknown"];
  for (const [index, name] of names.entries()) {
    const { record } = await data.db.repos.upsert({
      userId: user.id,
      connectionId: connection.id,
      externalId: String(20 + index),
      name,
      url: `https://github.com/${name}`,
      defaultBranch: "main",
    });
    if (name === "acme/site") await data.db.repos.setRole(user.id, record.id, "PORTFOLIO");
  }
  const listed = (externalId: string, name: string, extra: object) => ({
    externalId,
    name,
    url: `https://github.com/${name}`,
    defaultBranch: "main",
    ...extra,
  });
  vi.spyOn(GitHubProvider.prototype, "discoverRepositories").mockResolvedValue([
    listed("7", "acme/api", { private: false, language: "Java", description: "Serves things." }),
    listed("20", "acme/hidden", { private: true, language: "Python", description: "Secret." }),
    listed("21", "acme/site", { private: false }),
    listed("22", "acme/unknown", {}),
  ]);
  vi.spyOn(GitHubProvider.prototype, "listTree").mockResolvedValue(input.tree);
  vi.spyOn(GitHubProvider.prototype, "getFile").mockImplementation(async (_c, _r, path) => {
    if (path === "src/data/profile.json" && input.profile) return { path, content: input.profile };
    throw new Error("GitHub returned 404");
  });
  vi.spyOn(GitHubProvider.prototype, "publicProfile").mockResolvedValue({
    login: "acme",
    name: "Acme Person",
    bio: "",
    location: "",
    website: "",
    email: "",
  });
  const publish = vi
    .spyOn(GitHubProvider.prototype, "publishFiles")
    .mockResolvedValue({ url: "https://github.com/acme/site/pull/2", pullRequest: true });
  const env = {
    DB: data.d1,
    JOBS: { send: vi.fn() },
    ENVIRONMENT: "development",
    AUTH_MODE: "dev",
    ENCRYPTION_KEY: btoa("x".repeat(32)),
    DEV_SESSION_SECRET: "test-session",
    APP_BASE_URL: "http://localhost:5173",
    GITHUB_APP_ID: "1",
    GITHUB_APP_PRIVATE_KEY: "unused",
  } as unknown as Env;
  const token = await seal(env.DEV_SESSION_SECRET!, {
    sub: user.authSubject,
    email: "test@example.com",
    exp: Math.floor(Date.now() / 1000) + 900,
  });
  const build = () =>
    createApp().request(
      "http://localhost:5173/api/portfolio/build",
      {
        method: "POST",
        headers: { Cookie: `exo_session=${token}`, Origin: "http://localhost:5173" },
      },
      env,
    );
  return { ...data, user, publish, build };
}

const page = (slug: string) => `src/content/projects/${slug}.json`;
const starterTree = ["exokortex.json", "package.json", page("hidden"), page("api")];

describe("filling a portfolio", () => {
  it("repairs a starter that still shows the sample person and removes private pages", async () => {
    const f = await fixture({ tree: starterTree, profile: template("src/data/profile.json") });
    const response = await f.build();
    expect(await response.json()).toMatchObject({ projects: 1, leftOut: 2 });
    const sent = f.publish.mock.calls[0]![0];
    const paths = sent.files.map((file) => file.path);
    expect(paths).toContain("src/App.tsx");
    expect(paths.filter((path) => path.startsWith("src/content/projects/"))).toEqual([page("api")]);
    expect(sent.remove).toEqual([page("hidden")]);
    const text = JSON.stringify(sent.files) + sent.prBody;
    expect(text).toContain("Acme Person");
    expect(text).not.toMatch(/Avery|Secret|hidden|unknown|TypeScript\\"\]/);
    expect(JSON.parse(sent.files.find((file) => file.path === page("api"))!.content)).toMatchObject(
      {
        summary: "Serves things.",
        stack: ["Java"],
      },
    );
  });

  it("keeps the owner's edits and approved private pages", async () => {
    const mine = JSON.stringify({ name: "Me", email: "" });
    const f = await fixture({ tree: starterTree, profile: mine });
    await f.db.projects.create({
      userId: f.user.id,
      slug: "hidden",
      name: "Hidden",
      description: null,
      technologies: [],
    });
    const response = await f.build();
    expect(response.status).toBe(409);
    expect(f.publish).not.toHaveBeenCalled();
  });

  it("does not replace a hand-built site", async () => {
    const f = await fixture({ tree: ["package.json", "src/main.ts"] });
    expect((await f.build()).status).toBe(409);
    expect(f.publish).not.toHaveBeenCalled();
  });

  it("bundles the current template", () => {
    const files = portfolioSeedFiles({ projects: [], profile: starterProfile({ login: "x" }) });
    expect(files.length).toBeGreaterThan(10);
    for (const file of files) {
      if (file.path === "index.html" || file.path === "src/data/profile.json") continue;
      expect(file.content, `${file.path}: run pnpm template`).toBe(
        template(file.path).replaceAll("\r\n", "\n"),
      );
    }
  });
});
