import { limits } from "@exokortex/core";
import { AppError, newId, nowIso } from "@exokortex/shared";
import type { LlmConfigRecord } from "../types.js";

interface LlmConfigRow {
  id: string;
  user_id: string;
  provider: string;
  base_url: string;
  model: string;
  key_hint: string | null;
  is_active: number;
  key_version: number;
  created_at: string;
  updated_at: string;
}

const COLUMNS =
  "id, user_id, provider, base_url, model, key_hint, is_active, key_version, created_at, updated_at";

function toConfig(row: LlmConfigRow): LlmConfigRecord {
  return {
    id: row.id,
    userId: row.user_id,
    provider: row.provider,
    baseUrl: row.base_url,
    model: row.model,
    keyHint: row.key_hint,
    active: row.is_active === 1,
    keyVersion: row.key_version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class LlmConfigRepository {
  constructor(private readonly db: D1Database) {}

  async list(userId: string): Promise<LlmConfigRecord[]> {
    const rows = await this.db
      .prepare(
        `SELECT ${COLUMNS} FROM llm_configs WHERE user_id = ? ORDER BY is_active DESC, created_at DESC`,
      )
      .bind(userId)
      .all<LlmConfigRow>();
    return rows.results.map(toConfig);
  }

  async find(userId: string, id: string): Promise<LlmConfigRecord | null> {
    const row = await this.db
      .prepare(`SELECT ${COLUMNS} FROM llm_configs WHERE id = ? AND user_id = ?`)
      .bind(id, userId)
      .first<LlmConfigRow>();
    return row ? toConfig(row) : null;
  }

  /** The key every agent run uses. */
  async active(userId: string): Promise<LlmConfigRecord | null> {
    const row = await this.db
      .prepare(`SELECT ${COLUMNS} FROM llm_configs WHERE user_id = ? AND is_active = 1`)
      .bind(userId)
      .first<LlmConfigRow>();
    return row ? toConfig(row) : null;
  }

  async ciphertext(userId: string, id: string): Promise<string | null> {
    const row = await this.db
      .prepare("SELECT encrypted_api_key FROM llm_configs WHERE id = ? AND user_id = ?")
      .bind(id, userId)
      .first<{ encrypted_api_key: string }>();
    return row?.encrypted_api_key ?? null;
  }

  /** The first key becomes active by itself, so a new user never has a saved but unused key. */
  async create(input: {
    userId: string;
    provider: string;
    baseUrl: string;
    model: string;
    encryptedApiKey: string;
    keyHint: string;
    keyVersion: number;
    activate: boolean;
    now?: string;
  }): Promise<LlmConfigRecord> {
    const now = input.now ?? nowIso();
    const id = newId();
    const insert = this.db
      .prepare(
        `INSERT INTO llm_configs
         (id, user_id, provider, base_url, model, encrypted_api_key, key_hint, is_active, key_version, created_at, updated_at)
         SELECT ?, ?, ?, ?, ?, ?, ?,
           CASE WHEN EXISTS (SELECT 1 FROM llm_configs WHERE user_id = ? AND is_active = 1) THEN 0 ELSE 1 END,
           ?, ?, ?
         WHERE (SELECT COUNT(*) FROM llm_configs WHERE user_id = ?) < ?`,
      )
      .bind(
        id,
        input.userId,
        input.provider,
        input.baseUrl,
        input.model,
        input.encryptedApiKey,
        input.keyHint,
        input.userId,
        input.keyVersion,
        now,
        now,
        input.userId,
        limits.maxLlmKeys,
      );
    const result = await insert.run();
    if ((result.meta.changes ?? 0) === 0) {
      throw new AppError(
        "key_limit",
        `You can save up to ${limits.maxLlmKeys} keys. Delete one first.`,
        409,
      );
    }
    if (input.activate) await this.activate(input.userId, id);
    const saved = await this.find(input.userId, id);
    if (!saved) throw new Error("key insert did not persist");
    return saved;
  }

  async update(
    userId: string,
    id: string,
    input: {
      provider: string;
      baseUrl: string;
      model: string;
      encryptedApiKey?: string;
      keyHint?: string;
    },
    now = nowIso(),
  ): Promise<LlmConfigRecord | null> {
    await this.db
      .prepare(
        `UPDATE llm_configs
         SET provider = ?, base_url = ?, model = ?,
             encrypted_api_key = COALESCE(?, encrypted_api_key),
             key_hint = COALESCE(?, key_hint),
             updated_at = ?
         WHERE id = ? AND user_id = ?`,
      )
      .bind(
        input.provider,
        input.baseUrl,
        input.model,
        input.encryptedApiKey ?? null,
        input.keyHint ?? null,
        now,
        id,
        userId,
      )
      .run();
    return this.find(userId, id);
  }

  /** Fills the hint for keys saved before hints existed. */
  async setHint(userId: string, id: string, keyHint: string): Promise<void> {
    await this.db
      .prepare("UPDATE llm_configs SET key_hint = ? WHERE id = ? AND user_id = ?")
      .bind(keyHint, id, userId)
      .run();
  }

  async activate(userId: string, id: string): Promise<boolean> {
    const [, result] = await this.db.batch([
      this.db
        .prepare(
          `UPDATE llm_configs SET is_active = 0
           WHERE user_id = ? AND is_active = 1
             AND EXISTS (SELECT 1 FROM llm_configs WHERE id = ? AND user_id = ?)`,
        )
        .bind(userId, id, userId),
      this.db
        .prepare("UPDATE llm_configs SET is_active = 1 WHERE id = ? AND user_id = ?")
        .bind(id, userId),
    ]);
    return (result?.meta.changes ?? 0) > 0;
  }

  /** Deleting the active key hands over to the newest one left, if there is one. */
  async remove(userId: string, id: string): Promise<boolean> {
    const [result] = await this.db.batch([
      this.db.prepare("DELETE FROM llm_configs WHERE id = ? AND user_id = ?").bind(id, userId),
      this.db
        .prepare(
          `UPDATE llm_configs SET is_active = 1
           WHERE id = (SELECT id FROM llm_configs WHERE user_id = ? ORDER BY created_at DESC LIMIT 1)
             AND NOT EXISTS (SELECT 1 FROM llm_configs WHERE user_id = ? AND is_active = 1)`,
        )
        .bind(userId, userId),
    ]);
    return (result?.meta.changes ?? 0) > 0;
  }
}
