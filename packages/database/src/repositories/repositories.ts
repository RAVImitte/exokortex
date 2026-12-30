import { isRepositoryRole, limits, type RepositoryRole } from "@exokortex/core";
import { newId, nowIso } from "@exokortex/shared";
import { toRepository, type RepositoryRow } from "../rows.js";
import type { RepositoryRecord } from "../types.js";

export class TrackedRepositoryRepository {
  constructor(private readonly db: D1Database) {}

  /** Counts repositories on connected accounts, like `list`. */
  async count(userId: string): Promise<number> {
    const row = await this.db
      .prepare(
        `SELECT COUNT(*) AS n FROM repositories r
         JOIN connections c ON c.id = r.connection_id AND c.status = 'active'
         WHERE r.user_id = ?`,
      )
      .bind(userId)
      .first<{ n: number }>();
    return row?.n ?? 0;
  }

  async upsert(input: {
    userId: string;
    connectionId: string;
    externalId: string;
    name: string;
    url: string;
    defaultBranch: string | null;
    now?: string;
  }): Promise<{ record: RepositoryRecord; created: boolean }> {
    const now = input.now ?? nowIso();
    const existing = await this.db
      .prepare(
        "SELECT * FROM repositories WHERE user_id = ? AND connection_id = ? AND external_id = ?",
      )
      .bind(input.userId, input.connectionId, input.externalId)
      .first<RepositoryRow>();
    if (existing) {
      const defaultBranch =
        existing.role === "PORTFOLIO" ? existing.default_branch : input.defaultBranch;
      await this.db
        .prepare(
          `UPDATE repositories SET name = ?, url = ?, default_branch = ?, updated_at = ?
           WHERE id = ? AND user_id = ?`,
        )
        .bind(input.name, input.url, defaultBranch, now, existing.id, input.userId)
        .run();
      return {
        created: false,
        record: toRepository({
          ...existing,
          name: input.name,
          url: input.url,
          default_branch: defaultBranch,
        }),
      };
    }
    if ((await this.count(input.userId)) >= limits.maxRepositories) {
      throw new Error(`repository limit of ${limits.maxRepositories} reached`);
    }
    const moved = await this.moveFromDisconnected(input, now);
    if (moved) return { created: false, record: moved };
    const id = newId();
    await this.db
      .prepare(
        `INSERT INTO repositories
         (id, user_id, connection_id, external_id, name, url, default_branch, role, excluded, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'SOURCE', 0, ?, ?)`,
      )
      .bind(
        id,
        input.userId,
        input.connectionId,
        input.externalId,
        input.name,
        input.url,
        input.defaultBranch,
        now,
        now,
      )
      .run();
    const row = await this.find(input.userId, id);
    if (!row) throw new Error("repository insert did not persist");
    return { created: true, record: row };
  }

  /**
   * Reconnecting an account can create a new connection. Its repositories move over, so the
   * role, last revision, and history are kept and nothing is listed twice.
   */
  private async moveFromDisconnected(
    input: {
      userId: string;
      connectionId: string;
      externalId: string;
      name: string;
      url: string;
      defaultBranch: string | null;
    },
    now: string,
  ): Promise<RepositoryRecord | null> {
    const previous = await this.db
      .prepare(
        `SELECT r.* FROM repositories r
         JOIN connections old ON old.id = r.connection_id AND old.status = 'revoked'
         JOIN connections current ON current.id = ? AND current.provider = old.provider
         WHERE r.user_id = ? AND r.external_id = ?
         ORDER BY old.updated_at DESC LIMIT 1`,
      )
      .bind(input.connectionId, input.userId, input.externalId)
      .first<RepositoryRow>();
    if (!previous) return null;
    await this.db
      .prepare(
        `UPDATE repositories
         SET connection_id = ?, name = ?, url = ?, default_branch = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`,
      )
      .bind(
        input.connectionId,
        input.name,
        input.url,
        previous.role === "PORTFOLIO" ? previous.default_branch : input.defaultBranch,
        now,
        previous.id,
        input.userId,
      )
      .run();
    return this.find(input.userId, previous.id);
  }

  /** Repositories on connected accounts. Use `find` for one that may be disconnected. */
  async list(userId: string): Promise<RepositoryRecord[]> {
    const rows = await this.db
      .prepare(
        `SELECT r.* FROM repositories r
         JOIN connections c ON c.id = r.connection_id AND c.status = 'active'
         WHERE r.user_id = ? ORDER BY r.name`,
      )
      .bind(userId)
      .all<RepositoryRow>();
    return rows.results.map(toRepository);
  }

  async setDefaultBranch(
    userId: string,
    repositoryId: string,
    branch: string,
    now = nowIso(),
  ): Promise<RepositoryRecord | null> {
    const existing = await this.find(userId, repositoryId);
    if (!existing || existing.role !== "PORTFOLIO") return null;
    await this.db
      .prepare(
        "UPDATE repositories SET default_branch = ?, updated_at = ? WHERE id = ? AND user_id = ?",
      )
      .bind(branch, now, repositoryId, userId)
      .run();
    return this.find(userId, repositoryId);
  }

  async findByRole(userId: string, role: RepositoryRole): Promise<RepositoryRecord | null> {
    const row = await this.db
      .prepare("SELECT * FROM repositories WHERE user_id = ? AND role = ? LIMIT 1")
      .bind(userId, role)
      .first<RepositoryRow>();
    return row ? toRepository(row) : null;
  }

  async find(userId: string, repositoryId: string): Promise<RepositoryRecord | null> {
    const row = await this.db
      .prepare("SELECT * FROM repositories WHERE id = ? AND user_id = ?")
      .bind(repositoryId, userId)
      .first<RepositoryRow>();
    return row ? toRepository(row) : null;
  }

  async findByExternalId(
    userId: string,
    connectionId: string,
    externalId: string,
  ): Promise<RepositoryRecord | null> {
    const row = await this.db
      .prepare(
        "SELECT * FROM repositories WHERE user_id = ? AND connection_id = ? AND external_id = ? LIMIT 1",
      )
      .bind(userId, connectionId, externalId)
      .first<RepositoryRow>();
    return row ? toRepository(row) : null;
  }

  async setRole(
    userId: string,
    repositoryId: string,
    role: RepositoryRole,
    now = nowIso(),
  ): Promise<RepositoryRecord | null> {
    if (!isRepositoryRole(role)) return null;
    if (role === "PORTFOLIO") {
      await this.db
        .prepare(
          `UPDATE repositories SET role = 'SOURCE', excluded = 0, updated_at = ?
           WHERE user_id = ? AND role = 'PORTFOLIO' AND id != ?`,
        )
        .bind(now, userId, repositoryId)
        .run();
    }
    const result = await this.db
      .prepare(
        "UPDATE repositories SET role = ?, excluded = ?, updated_at = ? WHERE id = ? AND user_id = ?",
      )
      .bind(role, role === "EXCLUDED" ? 1 : 0, now, repositoryId, userId)
      .run();
    if ((result.meta.changes ?? 0) === 0) return null;
    return this.find(userId, repositoryId);
  }

  async markScanned(
    userId: string,
    repositoryId: string,
    revision: string,
    scannedAt: string,
  ): Promise<void> {
    await this.db
      .prepare(
        `UPDATE repositories
         SET last_revision = ?, last_scanned_at = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`,
      )
      .bind(revision, scannedAt, scannedAt, repositoryId, userId)
      .run();
  }
}
