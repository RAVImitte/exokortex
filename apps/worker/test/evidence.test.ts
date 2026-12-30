import { describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import type { Env } from "../src/env.js";
import { explainFailure } from "../src/explain.js";
import { seal } from "../src/session.js";
import { seed, testDatabase } from "./database.js";

const NOW = "2026-12-01T00:00:00.000Z";

async function fixture() {
  const data = testDatabase();
  const seeded = await seed(data.db);
  const env = {
    DB: data.d1,
    JOBS: { send: vi.fn() },
    ENVIRONMENT: "development",
    AUTH_MODE: "dev",
    ENCRYPTION_KEY: btoa("x".repeat(32)),
    DEV_SESSION_SECRET: "test-session",
    APP_BASE_URL: "http://localhost:5173",
  } as unknown as Env;
  const app = createApp();
  const get = async (
    path: string,
    subject = seeded.user.authSubject,
    email = "test@example.com",
  ) => {
    const token = await seal(env.DEV_SESSION_SECRET!, {
      sub: subject,
      email,
      exp: Math.floor(Date.now() / 1000) + 900,
    });
    const response = await app.request(
      `http://localhost:5173${path}`,
      { headers: { Cookie: `exo_session=${token}` } },
      env,
    );
    expect(response.status).toBe(200);
    return (await response.json()) as Record<string, Record<string, unknown>[]>;
  };
  return { ...data, ...seeded, get };
}

async function pendingApproval(f: Awaited<ReturnType<typeof fixture>>, analyst: string) {
  await f.db.changes.insert({
    userId: f.user.id,
    repositoryId: f.repo.id,
    fromRevision: "aaa",
    toRevision: "bbb",
  });
  const change = (await f.db.changes.list(f.user.id))[0]!;
  const run = (agentName: string, outputJson: string) =>
    f.db.agents.complete({ userId: f.user.id, changeEventId: change.id, agentName, outputJson });
  await run(
    "scout",
    JSON.stringify({
      meaningful: true,
      significance: "high",
      summary: "Adds offline maps.",
      evidence: [{ path: "src/map.ts", status: "added", note: "New map cache" }],
    }),
  );
  await run("analyst", analyst);
  const project = await f.db.projects.create({
    userId: f.user.id,
    slug: "api",
    name: "API",
    description: "Old text",
    technologies: ["Go"],
  });
  await f.db.approvals.create({
    userId: f.user.id,
    projectId: project.id,
    changeEventId: change.id,
    workflowId: null,
    action: "UPDATED_PROJECT",
    reason: "It works offline now.",
  });
}

describe("approval evidence", () => {
  it("shows the repository, the change and what will be published", async () => {
    const f = await fixture();
    await pendingApproval(
      f,
      JSON.stringify({ purpose: "Maps that work offline.", technologies: ["Rust"] }),
    );
    const body = await f.get("/api/approvals");
    expect(body.portfolio).toBeNull();
    expect(body.approvals![0]).toMatchObject({
      repository: { name: "acme/api", provider: "github" },
      compareUrl: "https://github.com/acme/api/compare/aaa...bbb",
      changeSummary: "Adds offline maps.",
      files: [{ path: "src/map.ts" }],
      current: { name: "API", description: "Old text", technologies: ["Go"] },
      proposed: { name: "API", description: "Maps that work offline.", technologies: ["Rust"] },
    });
    expect((await f.get("/api/approvals", "dev:b@example.com", "b@example.com")).approvals).toEqual(
      [],
    );
  });

  it("still lists an approval when stored agent output is unreadable", async () => {
    const f = await fixture();
    await pendingApproval(f, "{not json");
    expect((await f.get("/api/approvals")).approvals![0]).toMatchObject({
      proposed: { description: "Old text", technologies: ["Go"] },
    });
  });
});

describe("scan status", () => {
  it("reports where a scan failed and a reason without the raw error", async () => {
    const f = await fixture();
    const { job } = await f.db.jobs.insert({
      userId: f.user.id,
      type: "scan",
      workflowState: "SCAN_PENDING",
      payload: { provider: "github" },
      idempotencyKey: `scan:${f.user.id}:manual:x`,
      maxAttempts: 3,
    });
    await f.db.workflows.transition(f.user.id, job.workflowId!, "SCANNING", NOW);
    await f.db.workflows.transition(f.user.id, job.workflowId!, "FAILED", NOW);
    await f.db.jobs.fail(job.id, "GitHub /repos/acme/api/commits/main returned 409", null, NOW);
    const [scan] = (await f.get("/api/scans")).scans!;
    expect(scan).toMatchObject({
      trigger: "manual",
      status: "failed",
      state: "FAILED",
      failedFrom: "SCANNING",
      retryAt: null,
      error: "acme/api has no commits yet. Ignore it under Repositories to continue.",
    });
    expect((await f.get("/api/scans", "dev:b@example.com", "b@example.com")).scans).toEqual([]);
  });

  it("explains common failures in plain words", () => {
    expect(explainFailure("LLM request failed with status 429")).toContain("rate limiting");
    expect(
      explainFailure("LLM request failed with status 400: Your credit balance is too low"),
    ).toContain("no credit left");
    expect(explainFailure("LLM request failed with status 400: Unknown field x")).toContain(
      "Unknown field x",
    );
    expect(explainFailure("Save an LLM config before an agent can run")).toContain("AI key");
    expect(explainFailure("GitHub /repos/a/b/compare/x...y returned 404")).toContain("a/b");
    expect(explainFailure("Hugging Face token is missing")).toContain("Connect it again");
    expect(explainFailure("secret internal detail")).not.toContain("secret");
  });
});

describe("change outcomes", () => {
  it("gives Home and Activity the same answer for a change", async () => {
    const f = await fixture();
    await pendingApproval(f, "{}");
    const change = (await f.db.changes.list(f.user.id))[0]!;
    const curate = (outputJson: string) =>
      f.db.agents.complete({
        userId: f.user.id,
        changeEventId: change.id,
        agentName: "curator",
        outputJson,
      });
    await curate(
      JSON.stringify({
        classification: "UPDATED_PROJECT",
        projectSlug: "api",
        reason: "It works offline now.",
        followupQuestion: null,
      }),
    );
    const expected = {
      repositoryName: f.repo.name,
      classification: "UPDATED_PROJECT",
      approvalStatus: "pending",
    };
    expect((await f.get("/api/changes")).changes).toMatchObject([expected]);
    const home = await f.get("/api/dashboard");
    expect(home.recentActivity).toMatchObject([expected]);
    expect(home).toMatchObject({ pendingApprovals: 1, llmConfigured: false });

    const stranger = await f.get("/api/dashboard", "dev:b@example.com", "b@example.com");
    expect(stranger).toMatchObject({
      recentActivity: [],
      repositoryCount: 0,
      portfolioName: null,
      sourceConnected: false,
    });
  });

  it("survives unreadable curator output", async () => {
    const f = await fixture();
    await pendingApproval(f, "{}");
    const change = (await f.db.changes.list(f.user.id))[0]!;
    await f.db.agents.complete({
      userId: f.user.id,
      changeEventId: change.id,
      agentName: "curator",
      outputJson: "{not json",
    });
    expect((await f.get("/api/changes")).changes![0]).toMatchObject({ classification: null });
    expect((await f.get("/api/dashboard")).recentActivity![0]).toMatchObject({
      classification: null,
    });
  });
});
