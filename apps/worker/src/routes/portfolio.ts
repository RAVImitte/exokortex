import { Database, type ConnectionRecord, type RepositoryRecord } from "@exokortex/database";
import { explainGitHubWriteError, type GitHubProvider } from "@exokortex/github";
import {
  isSampleProfile,
  portfolioSeedFiles,
  projectFromSource,
  starterProfile,
  starterProfilePath,
  starterProjectPath,
  type StarterProfile,
} from "@exokortex/orchestrator";
import { AppError } from "@exokortex/shared";
import type { DiscoveredRepository } from "@exokortex/source-providers";
import type { Hono } from "hono";
import type { AppBindings } from "../http/types.js";
import { githubProvider } from "../jobs.js";

const SEED_BRANCH = "exokortex/portfolio-seed";
const MAX_PROJECTS = 20;
// Leaves room for the publishing calls within the 50 outgoing requests of a free Worker.
const MAX_FILE_READS = 32;
const PACKAGE_LANGUAGES = ["JavaScript", "TypeScript", "HTML", "CSS", "SCSS", "Vue", "Svelte"];

function usesPackageJson(language: string | undefined): boolean {
  return language === undefined || PACKAGE_LANGUAGES.includes(language);
}

export function registerPortfolioRoutes(app: Hono<AppBindings>): void {
  app.post("/api/portfolio/build", async (c) => {
    const provider = githubProvider(c.env);
    if (!provider) {
      throw new AppError("github_unconfigured", "GitHub App is not configured", 503);
    }
    const db = new Database(c.env.DB);
    const userId = c.get("userId");
    const connections = await db.connections.list(userId);
    const existing = await db.repos.findByRole(userId, "PORTFOLIO");
    const watched = (await db.repos.list(userId)).filter(
      (repo) => repo.role === "SOURCE" && !repo.excluded && repo.id !== existing?.id,
    );
    if (watched.length === 0) {
      throw new AppError("no_sources", "Watch at least one repository first", 409);
    }
    try {
      const listed = await listGitHubRepositories(provider, connections);
      // A portfolio is public, so only repositories that GitHub reports as public are added.
      const sources = watched.filter(
        (repo) => listed.get(`${repo.connectionId}:${repo.externalId}`)?.repo.private === false,
      );
      if (sources.length === 0) {
        throw new AppError(
          "no_public_sources",
          "None of the repositories you watch are public on GitHub. Private ones are left out of a portfolio.",
          409,
        );
      }
      const chosen = sources.slice(0, MAX_PROJECTS);
      const reads = { left: MAX_FILE_READS };
      const projects = [];
      for (const source of chosen) {
        const found = listed.get(`${source.connectionId}:${source.externalId}`);
        if (!found) continue;
        const { repo, installation: ref } = found;
        const read = (path: string) => {
          if (reads.left <= 0) return null;
          reads.left -= 1;
          return readOptional(provider, ref, repo, path);
        };
        projects.push(
          projectFromSource({
            name: source.name,
            url: source.url,
            description: repo.description,
            language: repo.language,
            readme: repo.description ? null : await read("README.md"),
            packageJson: usesPackageJson(repo.language) ? await read("package.json") : null,
          }),
        );
      }
      const portfolio =
        existing ?? (await createPortfolioRepository(db, provider, userId, connections));
      const portfolioConnection = connections.find(
        (item) => item.id === portfolio.connectionId && item.status === "active",
      );
      if (
        portfolioConnection?.provider !== "github" ||
        !portfolioConnection.externalInstallationId
      ) {
        throw new AppError("not_github", "The portfolio repository has to be on GitHub", 409);
      }
      const installation = { installationId: portfolioConnection.externalInstallationId };
      const githubRepo = {
        externalId: portfolio.externalId,
        name: portfolio.name,
        defaultBranch: portfolio.defaultBranch ?? "main",
      };
      const paths = existing ? await provider.listTree(installation, githubRepo) : [];
      const starter = paths.includes("exokortex.json");
      if (!starter && (paths.includes("package.json") || paths.includes("index.html"))) {
        throw new AppError(
          "own_site",
          "This portfolio already has its own site, and filling it would replace that. Approve changes to update it instead.",
          409,
        );
      }
      const unfinished =
        !starter ||
        isSampleProfile(await readOptional(provider, installation, githubRepo, starterProfilePath));
      const profile = unfinished
        ? await publicProfile(provider, installation, portfolio.name.split("/")[0] ?? "")
        : null;
      // Once the site is the owner's, only add what is missing so their edits stay.
      const files = portfolioSeedFiles({ projects, profile }).filter(
        (file) => profile !== null || !paths.includes(file.path),
      );
      // Take down private projects that were added before, unless their owner approved them.
      const approved = new Set(
        (await db.projects.list(userId)).map((project) => starterProjectPath(project.slug)),
      );
      const written = new Set(files.map((file) => file.path));
      const remove = [
        ...new Set(
          [...listed.values()]
            .filter(({ repo }) => repo.private !== false)
            .map(({ repo }) => starterProjectPath(repo.name)),
        ),
      ].filter((path) => paths.includes(path) && !approved.has(path) && !written.has(path));
      if (files.length === 0 && remove.length === 0) {
        throw new AppError(
          "nothing_to_add",
          "Your portfolio already has a page for each public repository you watch.",
          409,
        );
      }
      const added = projects.filter((project) =>
        files.some((file) => file.path === starterProjectPath(project.name)),
      );
      const published = await provider.publishFiles({
        connection: installation,
        repository: githubRepo,
        branch: SEED_BRANCH,
        files,
        remove,
        commitMessage: "Add a portfolio from connected repositories",
        prTitle: "Build the portfolio from connected repositories",
        prBody: [
          "Pages for public repositories you watch:",
          "",
          ...added.map((project) => `- ${project.name}`),
          ...(profile
            ? [
                "",
                `The name and links come from your public GitHub profile. Edit them in ${starterProfilePath}.`,
              ]
            : []),
          ...(remove.length > 0 ? ["", "Removes pages for repositories that are private."] : []),
        ].join("\n"),
      });
      return c.json({
        ...published,
        projects: added.length,
        leftOut: watched.length - projects.length,
      });
    } catch (error) {
      if (error instanceof AppError) throw error;
      const message = error instanceof Error ? error.message : "Could not build the portfolio";
      throw new AppError("github_write", explainGitHubWriteError(message), 502);
    }
  });
}

interface ListedRepository {
  repo: DiscoveredRepository;
  installation: { installationId: string };
}

async function listGitHubRepositories(
  provider: GitHubProvider,
  connections: ConnectionRecord[],
): Promise<Map<string, ListedRepository>> {
  const found = new Map<string, ListedRepository>();
  for (const connection of connections) {
    if (connection.provider !== "github" || connection.status !== "active") continue;
    if (!connection.externalInstallationId) continue;
    const installation = { installationId: connection.externalInstallationId };
    for (const repo of await provider.discoverRepositories(installation)) {
      found.set(`${connection.id}:${repo.externalId}`, { repo, installation });
    }
  }
  return found;
}

async function publicProfile(
  provider: GitHubProvider,
  installation: { installationId: string },
  login: string,
): Promise<StarterProfile> {
  try {
    return starterProfile(await provider.publicProfile(installation, login));
  } catch {
    return starterProfile({ login });
  }
}

async function createPortfolioRepository(
  db: Database,
  provider: GitHubProvider,
  userId: string,
  connections: ConnectionRecord[],
): Promise<RepositoryRecord> {
  const github = connections.find(
    (item) => item.provider === "github" && item.status === "active" && item.externalInstallationId,
  );
  if (!github?.externalInstallationId) {
    throw new AppError("not_connected", "Connect GitHub before building a portfolio", 409);
  }
  const created = await provider.createRepository({
    connection: { installationId: github.externalInstallationId },
    name: "portfolio",
    description: "Portfolio built by ExoKortex from connected repositories.",
  });
  const saved = await db.repos.upsert({
    userId,
    connectionId: github.id,
    externalId: created.externalId,
    name: created.name,
    url: created.url,
    defaultBranch: created.defaultBranch,
  });
  const portfolio = await db.repos.setRole(userId, saved.record.id, "PORTFOLIO");
  if (!portfolio)
    throw new AppError("portfolio_save", "The new portfolio repository was not saved", 500);
  return portfolio;
}

async function readOptional(
  provider: NonNullable<ReturnType<typeof githubProvider>>,
  connection: { installationId: string },
  repository: { externalId: string; name: string; defaultBranch: string },
  path: string,
): Promise<string | null> {
  try {
    const file = await provider.getFile(connection, repository, path);
    return file.content;
  } catch (error) {
    if (error instanceof Error && error.message.includes("returned 404")) return null;
    throw error;
  }
}
