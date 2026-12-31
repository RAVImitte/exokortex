import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
import { decryptString, encryptString, importAesKey } from "@exokortex/security";
import { createApp } from "../src/app.js";
import type { Env } from "../src/env.js";
import { explainFailure } from "../src/explain.js";
import { seal } from "../src/session.js";
import { testDatabase } from "./database.js";

afterEach(() => vi.unstubAllGlobals());

const SECRET = "sk-proj-abcdefghijklmnop1234";
const OTHER = "gsk_abcdefghijklmnopqrstWXYZ";

interface Key {
  id: string;
  model: string;
  keyHint: string;
  active: boolean;
}

async function fixture() {
  const data = testDatabase();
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
  const client = async (email: string) => {
    const user = await data.db.users.upsert({ authSubject: `dev:${email}`, email });
    const token = await seal(env.DEV_SESSION_SECRET!, {
      sub: user.authSubject,
      email,
      exp: Math.floor(Date.now() / 1000) + 900,
    });
    const call = (method: string, path: string, body?: object) =>
      app.request(
        `http://localhost:5173/api/llm-keys${path}`,
        {
          method,
          headers: { Cookie: `exo_session=${token}`, "Content-Type": "application/json" },
          ...(body ? { body: JSON.stringify(body) } : {}),
        },
        env,
      );
    const list = async () => ((await (await call("GET", "")).json()) as { keys: Key[] }).keys;
    const add = async (extra: object = {}) => {
      const response = await call("POST", "", { ...base, ...extra });
      expect(response.status).toBe(201);
      return ((await response.json()) as { key: Key }).key;
    };
    return { user, call, list, add };
  };
  return { ...data, env, client };
}

const base = {
  provider: "openai",
  baseUrl: "https://llm.example/v1",
  model: "first",
  apiKey: SECRET,
};

describe("saved AI keys", () => {
  it("stores a key encrypted and only ever returns its masked form", async () => {
    const { db, env, client } = await fixture();
    const { user, call, add } = await client("a@example.com");
    expect((await call("POST", "", { ...base, apiKey: "" })).status).toBe(400);
    const key = await add();
    expect(key).toMatchObject({ keyHint: "sk-…1234", active: true });
    const cipher = await db.llm.ciphertext(user.id, key.id);
    expect(cipher).not.toContain(SECRET);
    expect(await decryptString(await importAesKey(env.ENCRYPTION_KEY), cipher!)).toBe(SECRET);
    const text = await (await call("GET", "")).text();
    expect(text).not.toContain(SECRET);
    expect(text).not.toContain(cipher!);
  });

  it("keeps exactly one key active through adding, switching and deleting", async () => {
    const { client } = await fixture();
    const { call, list, add } = await client("a@example.com");
    const activeModels = async () => (await list()).filter((k) => k.active).map((k) => k.model);
    const first = await add();
    const second = await add({ model: "second", apiKey: OTHER });
    expect(await activeModels()).toEqual(["first"]);
    expect((await call("POST", `/${second.id}/activate`)).status).toBe(200);
    expect(await activeModels()).toEqual(["second"]);
    expect((await call("POST", "/missing/activate")).status).toBe(404);
    expect(await activeModels()).toEqual(["second"]);
    await add({ model: "third", activate: true });
    expect(await activeModels()).toEqual(["third"]);
    const third = (await list())[0]!;
    expect((await call("DELETE", `/${third.id}`)).status).toBe(200);
    expect(await activeModels()).toHaveLength(1);
    await call("DELETE", `/${first.id}`);
    await call("DELETE", `/${second.id}`);
    expect(await list()).toEqual([]);
  });

  it("keeps the secret when settings change, and never sends it to a new address", async () => {
    const { db, client } = await fixture();
    const { user, call, add } = await client("a@example.com");
    const key = await add();
    const cipher = await db.llm.ciphertext(user.id, key.id);
    const edit = (extra: object) => call("PATCH", `/${key.id}`, { ...base, apiKey: "", ...extra });
    expect((await edit({ model: "changed" })).status).toBe(200);
    expect(await db.llm.ciphertext(user.id, key.id)).toBe(cipher);
    expect((await edit({ baseUrl: "https://evil.example/v1" })).status).toBe(400);
    expect((await db.llm.find(user.id, key.id))?.baseUrl).toBe(base.baseUrl);
    const moved = await edit({ baseUrl: "https://other.example/v1", apiKey: OTHER });
    expect(((await moved.json()) as { key: Key }).key.keyHint).toBe("gsk_…WXYZ");
  });

  it("does not let one user read, use, change or delete another user's key", async () => {
    const { client } = await fixture();
    const owner = await client("a@example.com");
    const other = await client("b@example.com");
    const key = await owner.add();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await other.list()).toEqual([]);
    expect((await other.call("POST", `/${key.id}/activate`)).status).toBe(404);
    expect((await other.call("POST", `/${key.id}/test`)).status).toBe(404);
    expect((await other.call("PATCH", `/${key.id}`, base)).status).toBe(404);
    expect((await other.call("DELETE", `/${key.id}`)).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await owner.list()).toHaveLength(1);
  });

  it("limits how many keys one user can save", async () => {
    const { client } = await fixture();
    const { call, add } = await client("a@example.com");
    for (let i = 0; i < 10; i += 1) await add({ model: `m${i}` });
    expect((await call("POST", "", base)).status).toBe(409);
  });

  it("refuses a key that belongs to another provider, but allows a proxy", async () => {
    const { client } = await fixture();
    const { call, list } = await client("a@example.com");
    const body = { provider: "p", model: "m", apiKey: "sk-ant-abcdefghijklmnop", activate: true };
    const wrong = await call("POST", "", { ...body, baseUrl: "https://api.openai.com/v1" });
    expect(wrong.status).toBe(400);
    expect(await wrong.text()).toContain("This is a Claude key");
    expect(await list()).toEqual([]);
    for (const baseUrl of ["https://api.anthropic.com/v1", "https://proxy.example/v1"]) {
      expect((await call("POST", "", { ...body, baseUrl })).status).toBe(201);
    }
  });

  it("says when a saved Claude key was sent to OpenAI", () => {
    const raw =
      "LLM request failed with status 401: Incorrect API key provided: sk-ant-u****XwAA. You can find your API key at https://platform.openai.com/account/api-keys.";
    expect(explainFailure(raw)).toContain("Claude key, but it was sent to OpenAI");
    expect(explainFailure(raw)).not.toContain("XwAA");
  });

  it("explains a failed test without echoing the key", async () => {
    const { client } = await fixture();
    const { call, add } = await client("a@example.com");
    const key = await add();
    vi.stubGlobal("fetch", async () => new Response(`bad key ${SECRET}`, { status: 401 }));
    const failed = await call("POST", `/${key.id}/test`);
    expect(failed.status).toBe(200);
    expect(await failed.json()).toEqual({
      ok: false,
      model: "first",
      message: "The AI provider rejected this key.",
    });
    vi.stubGlobal("fetch", async () =>
      Response.json({ model: "first", choices: [{ message: { content: "pong" } }] }),
    );
    expect(await (await call("POST", `/${key.id}/test`)).json()).toMatchObject({ ok: true });
  });
});

describe("migration 0005", () => {
  it("carries the one existing key over as the active key and fills its hint later", async () => {
    const directory = new URL("../../../packages/database/migrations/", import.meta.url);
    const files = readdirSync(directory).sort();
    const old = new DatabaseSync(":memory:");
    old.exec("PRAGMA foreign_keys = ON");
    const run = (name: string) => old.exec(readFileSync(new URL(name, directory), "utf8"));
    files.filter((name) => name < "0005").forEach(run);
    old.exec(`INSERT INTO users (id, auth_subject, email, created_at, updated_at)
      VALUES ('u1', 's', 'a@example.com', '2026-01-01', '2026-01-01');
      INSERT INTO llm_configs VALUES
      ('k1', 'u1', 'openai', 'https://llm.example/v1', 'm', 'cipher', 1, '2026-01-01', '2026-01-02');`);
    files.filter((name) => name >= "0005").forEach(run);
    expect({ ...old.prepare("SELECT * FROM llm_configs").get() }).toMatchObject({
      id: "k1",
      encrypted_api_key: "cipher",
      is_active: 1,
      key_hint: null,
      updated_at: "2026-01-02",
    });

    const { db, sqlite, env, client } = await fixture();
    const { user, list, add } = await client("a@example.com");
    const key = await add();
    const cipher = await encryptString(await importAesKey(env.ENCRYPTION_KEY), OTHER);
    sqlite
      .prepare("UPDATE llm_configs SET key_hint = NULL, encrypted_api_key = ? WHERE id = ?")
      .run(cipher, key.id);
    expect((await list())[0]?.keyHint).toBe("gsk_…WXYZ");
    expect((await db.llm.find(user.id, key.id))?.keyHint).toBe("gsk_…WXYZ");
  });
});
