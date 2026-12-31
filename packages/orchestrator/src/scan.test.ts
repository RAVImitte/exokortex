import type { Database } from "@exokortex/database";
import type { SourceProvider } from "@exokortex/source-providers";
import { describe, expect, it } from "vitest";
import { runUserScan, scanRepositories, type ScanRepo } from "./scan.js";

function repo(overrides: Partial<ScanRepo> = {}): ScanRepo {
  return {
    id: "repo_1",
    name: "acme/api",
    url: "https://github.com/acme/api",
    role: "SOURCE",
    defaultBranch: "main",
    lastRevision: null,
    externalId: "1",
    ...overrides,
  };
}

describe("scanRepositories", () => {
  const scan = (repos: ScanRepo[], errors: Record<string, string>, scanned: string[] = []) =>
    scanRepositories({
      repos,
      known: { ids: new Set(), urls: new Set() },
      getLatestRevision: async (item) => {
        const error = errors[item.id];
        if (error) throw new Error(error);
        return "sha-1";
      },
      markScanned: async (id) => {
        scanned.push(id);
      },
      insertChange: async () => "created",
    });

  it("skips a repository that is gone and still scans the rest", async () => {
    const scanned: string[] = [];
    const repos = [repo({ id: "gone" }), repo({ id: "empty" }), repo({ id: "fine" })];
    const errors = {
      gone: "GitHub /repos/acme/gone/commits/main returned 404",
      empty: "GitHub /repos/acme/empty/commits/main returned 409",
    };
    expect(await scan(repos, errors, scanned)).toMatchObject({ baselined: 1, unreadable: 2 });
    expect(scanned).toEqual(["fine"]);
  });

  it("still fails when nothing can be read or the source is unavailable", async () => {
    const gone = "GitHub /repos/acme/api/commits/main returned 404";
    await expect(scan([repo()], { repo_1: gone })).rejects.toThrow("returned 404");
    const down = "GitHub /repos/acme/api/commits/main returned 503";
    await expect(scan([repo(), repo({ id: "b" })], { repo_1: down })).rejects.toThrow("503");
  });

  it("baselines first, records one change, then ignores a repeat", async () => {
    const scanned: { id: string; revision: string }[] = [];
    const changes: { from: string; to: string }[] = [];
    const known = { ids: new Set<string>(), urls: new Set<string>() };

    const first = await scanRepositories({
      repos: [repo(), repo({ id: "port", role: "PORTFOLIO", url: "https://github.com/acme/site" })],
      known,
      getLatestRevision: async () => "sha-1",
      markScanned: async (id, revision) => {
        scanned.push({ id, revision });
      },
      insertChange: async () => "created",
    });
    expect(first).toEqual({ baselined: 1, unchanged: 0, changed: 0, skipped: 1, unreadable: 0 });
    expect(scanned.map((item) => item.id)).toEqual(["repo_1"]);

    scanned.length = 0;
    const second = await scanRepositories({
      repos: [repo({ lastRevision: "sha-1" })],
      known,
      getLatestRevision: async () => "sha-2",
      markScanned: async (id, revision) => {
        scanned.push({ id, revision });
      },
      insertChange: async (id, from, to) => {
        changes.push({ from, to });
        return "created";
      },
    });
    expect(second.changed).toBe(1);
    expect(changes).toEqual([{ from: "sha-1", to: "sha-2" }]);

    const third = await scanRepositories({
      repos: [repo({ lastRevision: "sha-2" })],
      known,
      getLatestRevision: async () => "sha-2",
      markScanned: async () => undefined,
      insertChange: async () => {
        throw new Error("should not insert");
      },
    });
    expect(third).toEqual({ baselined: 0, unchanged: 1, changed: 0, skipped: 0, unreadable: 0 });
  });

  it("does not create a second change event for the same revision pair", async () => {
    const summary = await scanRepositories({
      repos: [repo({ lastRevision: "sha-1" })],
      known: { ids: new Set(), urls: new Set() },
      getLatestRevision: async () => "sha-2",
      markScanned: async () => undefined,
      insertChange: async () => "exists",
    });
    expect(summary.changed).toBe(0);
    expect(summary.unchanged).toBe(1);
  });
});

describe("runUserScan", () => {
  it("reads revisions only for the connection that owns the job", async () => {
    const seen: string[] = [];
    const db = {
      repos: {
        list: async () => [
          {
            id: "gh",
            connectionId: "github",
            role: "SOURCE",
            url: "https://github.com/ada/api",
            name: "ada/api",
            defaultBranch: "main",
            lastRevision: null,
            externalId: "1",
          },
          {
            id: "hf",
            connectionId: "huggingface",
            role: "SOURCE",
            url: "https://huggingface.co/ada/bert",
            name: "ada/bert",
            defaultBranch: "main",
            lastRevision: null,
            externalId: "models/ada/bert",
          },
        ],
        markScanned: async () => undefined,
      },
      changes: { insert: async () => "created" as const },
    };
    const provider = {
      getLatestRevision: async (
        _connection: { installationId: string },
        repository: { externalId: string },
      ) => {
        seen.push(repository.externalId);
        return { sha: "sha-1", branch: "main" };
      },
    };
    const summary = await runUserScan({
      db: db as unknown as Database,
      provider: provider as unknown as SourceProvider,
      userId: "user",
      installationId: "ada",
      connectionId: "huggingface",
      now: "2026-10-16T00:00:00.000Z",
    });
    expect(seen).toEqual(["models/ada/bert"]);
    expect(summary.baselined).toBe(1);
  });
});
