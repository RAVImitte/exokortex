import { Database, type LlmConfigRecord } from "@exokortex/database";
import { LLM_TEST_PROMPT, OpenAICompatibleProvider, llmTestPassed } from "@exokortex/llm";
import { decryptString, encryptString, importAesKey, maskSecret } from "@exokortex/security";
import { AppError } from "@exokortex/shared";
import type { Hono } from "hono";
import type { Env } from "../env.js";
import { explainFailure } from "../explain.js";
import type { AppBindings } from "../http/types.js";

const TEST_TIMEOUT_MS = 30_000;

interface KeyBody {
  provider: string;
  baseUrl: string;
  model: string;
  apiKey: string;
  activate: boolean;
}

export function registerLlmRoutes(app: Hono<AppBindings>): void {
  app.get("/api/llm-keys", async (c) => {
    const db = new Database(c.env.DB);
    const userId = c.get("userId");
    const keys = await db.llm.list(userId);
    return c.json({
      keys: await Promise.all(
        keys.map(async (key) =>
          publicKey({ ...key, keyHint: key.keyHint ?? (await fillHint(c.env, db, key)) }),
        ),
      ),
    });
  });

  app.post("/api/llm-keys", async (c) => {
    const body = readBody(await c.req.json(), c.env);
    if (!body.apiKey) throw new AppError("invalid_config", "Paste an API key");
    const saved = await new Database(c.env.DB).llm.create({
      userId: c.get("userId"),
      provider: body.provider,
      baseUrl: body.baseUrl,
      model: body.model,
      encryptedApiKey: await encryptString(await importAesKey(c.env.ENCRYPTION_KEY), body.apiKey),
      keyHint: maskSecret(body.apiKey),
      keyVersion: 1,
      activate: body.activate,
    });
    return c.json({ key: publicKey(saved) }, 201);
  });

  app.patch("/api/llm-keys/:id", async (c) => {
    const body = readBody(await c.req.json(), c.env);
    const db = new Database(c.env.DB);
    const userId = c.get("userId");
    const current = await db.llm.find(userId, c.req.param("id"));
    if (!current) throw new AppError("not_found", "Key not found", 404);
    // A saved key must never be sent to a new server just because the address was edited.
    if (!body.apiKey && new URL(body.baseUrl).origin !== originOf(current.baseUrl)) {
      throw new AppError("key_required", "Paste the API key again to use a different base URL");
    }
    const updated = await db.llm.update(userId, current.id, {
      provider: body.provider,
      baseUrl: body.baseUrl,
      model: body.model,
      ...(body.apiKey
        ? {
            encryptedApiKey: await encryptString(
              await importAesKey(c.env.ENCRYPTION_KEY),
              body.apiKey,
            ),
            keyHint: maskSecret(body.apiKey),
          }
        : {}),
    });
    if (!updated) throw new AppError("not_found", "Key not found", 404);
    return c.json({ key: publicKey(updated) });
  });

  app.post("/api/llm-keys/:id/activate", async (c) => {
    const ok = await new Database(c.env.DB).llm.activate(c.get("userId"), c.req.param("id"));
    if (!ok) throw new AppError("not_found", "Key not found", 404);
    return c.json({ ok: true });
  });

  app.delete("/api/llm-keys/:id", async (c) => {
    const ok = await new Database(c.env.DB).llm.remove(c.get("userId"), c.req.param("id"));
    if (!ok) throw new AppError("not_found", "Key not found", 404);
    return c.json({ ok: true });
  });

  app.post("/api/llm-keys/:id/test", async (c) => {
    const db = new Database(c.env.DB);
    const userId = c.get("userId");
    const config = await db.llm.find(userId, c.req.param("id"));
    const cipher = config ? await db.llm.ciphertext(userId, config.id) : null;
    if (!config || !cipher) throw new AppError("not_found", "Key not found", 404);
    const provider = new OpenAICompatibleProvider({
      baseUrl: config.baseUrl,
      apiKey: await decryptString(await importAesKey(c.env.ENCRYPTION_KEY), cipher),
      model: config.model,
      timeoutMs: TEST_TIMEOUT_MS,
    });
    try {
      const result = await provider.generate({ user: LLM_TEST_PROMPT });
      const ok = llmTestPassed(result.text);
      return c.json({
        ok,
        model: result.model,
        message: ok
          ? `${result.model} replied.`
          : `${result.model} replied, but did not follow a simple instruction. Try a stronger model.`,
      });
    } catch (error) {
      const raw = error instanceof Error ? `${error.name}: ${error.message}` : "";
      const known = /LLM request failed|time/i.test(raw);
      return c.json({
        ok: false,
        model: config.model,
        message: known ? explainFailure(raw) : "The base URL could not be reached.",
      });
    }
  });
}

function publicKey(key: LlmConfigRecord) {
  return {
    id: key.id,
    provider: key.provider,
    baseUrl: key.baseUrl,
    model: key.model,
    keyHint: key.keyHint ?? "••••",
    active: key.active,
    createdAt: key.createdAt,
    updatedAt: key.updatedAt,
  };
}

async function fillHint(env: Env, db: Database, key: LlmConfigRecord): Promise<string | null> {
  try {
    const cipher = await db.llm.ciphertext(key.userId, key.id);
    if (!cipher) return null;
    const hint = maskSecret(await decryptString(await importAesKey(env.ENCRYPTION_KEY), cipher));
    await db.llm.setHint(key.userId, key.id, hint);
    return hint;
  } catch {
    // An unreadable key still has to be listed, so it can be replaced or deleted.
    return null;
  }
}

function readBody(value: unknown, env: Env): KeyBody {
  const body = (value ?? {}) as Record<string, unknown>;
  const text = (key: string) => (typeof body[key] === "string" ? body[key].trim() : "");
  const provider = text("provider");
  const model = text("model");
  if (!provider || !model || !text("baseUrl")) {
    throw new AppError("invalid_config", "Provider, base URL, and model are required");
  }
  if (body.apiKey !== undefined && typeof body.apiKey !== "string") {
    throw new AppError("invalid_config", "The API key must be text");
  }
  const baseUrl = checkedUrl(text("baseUrl"), env);
  const mismatch = keyMismatch(text("apiKey"), baseUrl);
  if (mismatch) throw new AppError("key_mismatch", mismatch);
  return {
    provider,
    model,
    baseUrl,
    apiKey: text("apiKey"),
    activate: body.activate === true,
  };
}

const KEY_OWNERS = [
  { name: "Claude", prefix: "sk-ant-", host: "api.anthropic.com" },
  { name: "OpenRouter", prefix: "sk-or-", host: "openrouter.ai" },
  { name: "Groq", prefix: "gsk_", host: "api.groq.com" },
  { name: "OpenAI", prefix: "sk-proj-", host: "api.openai.com" },
];

/** Only compares providers we recognise, so a proxy or self-hosted address is still allowed. */
function keyMismatch(apiKey: string, baseUrl: string): string | null {
  const owner = KEY_OWNERS.find((item) => apiKey.startsWith(item.prefix));
  const target = KEY_OWNERS.find((item) => item.host === new URL(baseUrl).hostname);
  if (!owner || !target || owner === target) return null;
  return `This is a ${owner.name} key, but the address belongs to ${target.name}. Choose ${owner.name} as the provider.`;
}

function checkedUrl(value: string, env: Env): string {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new AppError(
      "invalid_config",
      "Enter a full base URL, such as https://api.openai.com/v1",
    );
  }
  const local = env.ENVIRONMENT === "development" && parsed.protocol === "http:";
  if (parsed.protocol !== "https:" && !local) {
    throw new AppError("invalid_config", "The base URL must start with https://");
  }
  return value;
}

function originOf(value: string): string | null {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}
