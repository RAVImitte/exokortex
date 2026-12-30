import { describe, expect, it } from "vitest";
import { seed, testDatabase } from "./database.js";

const api = {
  externalId: "7",
  name: "acme/api",
  url: "https://github.com/acme/api",
  defaultBranch: "main",
};

async function reconnected() {
  const data = testDatabase();
  const seeded = await seed(data.db);
  const reconnect = (provider = "github") =>
    data.db.connections.upsert({
      userId: seeded.user.id,
      provider,
      externalInstallationId: "100",
      encryptedCredentials: "unused",
    });
  return { ...data, ...seeded, userId: seeded.user.id, reconnect };
}

describe("reconnecting an account", () => {
  it("hides repositories of a disconnected account", async () => {
    const f = await reconnected();
    expect((await f.db.dashboard.snapshot(f.userId)).repositoryCount).toBe(1);
    await f.db.connections.disconnect(f.userId, f.connection.id);
    expect(await f.db.repos.list(f.userId)).toEqual([]);
    expect(await f.db.repos.count(f.userId)).toBe(0);
    expect((await f.db.dashboard.snapshot(f.userId)).repositoryCount).toBe(0);
    expect(await f.db.repos.find(f.userId, f.repo.id)).not.toBeNull();
  });

  it("moves a repository to the new connection with its role and last revision", async () => {
    const f = await reconnected();
    await f.db.repos.setRole(f.userId, f.repo.id, "EXCLUDED");
    await f.db.repos.markScanned(f.userId, f.repo.id, "aaa", "2026-12-01T00:00:00.000Z");
    await f.db.connections.disconnect(f.userId, f.connection.id);
    const next = await f.reconnect();
    const saved = await f.db.repos.upsert({ userId: f.userId, connectionId: next.id, ...api });
    expect(saved.created).toBe(false);
    expect(await f.db.repos.list(f.userId)).toMatchObject([
      { id: f.repo.id, connectionId: next.id, role: "EXCLUDED", lastRevision: "aaa" },
    ]);
  });

  it("shows one row when both connections already have the repository", async () => {
    const f = await reconnected();
    const next = await f.reconnect();
    const newer = await f.db.repos.upsert({ userId: f.userId, connectionId: next.id, ...api });
    await f.db.connections.disconnect(f.userId, f.connection.id);
    await f.db.repos.upsert({ userId: f.userId, connectionId: next.id, ...api });
    expect((await f.db.repos.list(f.userId)).map((repo) => repo.id)).toEqual([newer.record.id]);
  });

  it("does not take a repository from an active, different, or another user's account", async () => {
    const f = await reconnected();
    const second = await f.reconnect();
    const active = await f.db.repos.upsert({ userId: f.userId, connectionId: second.id, ...api });
    expect(active.created).toBe(true);

    const g = await reconnected();
    await g.db.connections.disconnect(g.userId, g.connection.id);
    const kaggle = await g.reconnect("kaggle");
    const other = await g.db.repos.upsert({ userId: g.userId, connectionId: kaggle.id, ...api });
    expect(other.created).toBe(true);

    const stranger = await seed(g.db, "dev:stranger@example.com");
    expect(stranger.repo.id).not.toBe(g.repo.id);
    expect((await g.db.repos.find(g.userId, g.repo.id))?.connectionId).toBe(g.connection.id);
  });
});
