import { newId, nowIso } from "@exokortex/shared";

export interface ApprovalRow {
  id: string;
  user_id: string;
  project_id: string | null;
  change_event_id: string | null;
  workflow_id: string | null;
  action: string;
  status: string;
  reason: string | null;
  pull_request_url: string | null;
  created_at: string;
}

export interface ApprovalRecord {
  id: string;
  userId: string;
  projectId: string | null;
  changeEventId: string | null;
  workflowId: string | null;
  action: string;
  status: string;
  reason: string | null;
  pullRequestUrl: string | null;
  createdAt: string;
}

/** An approval with everything a person needs to decide on it. */
export interface ApprovalDetail extends ApprovalRecord {
  resolvedAt: string | null;
  change: {
    repositoryName: string;
    repositoryUrl: string;
    provider: string;
    fromRevision: string;
    toRevision: string;
    summary: string | null;
    significance: string | null;
  } | null;
  project: { name: string; description: string | null; technologiesJson: string } | null;
  scoutJson: string | null;
  analystJson: string | null;
}

interface ApprovalDetailRow extends ApprovalRow {
  resolved_at: string | null;
  repository_name: string | null;
  repository_url: string | null;
  provider: string | null;
  from_revision: string | null;
  to_revision: string | null;
  summary: string | null;
  significance: string | null;
  project_name: string | null;
  project_description: string | null;
  project_technologies: string | null;
  scout_json: string | null;
  analyst_json: string | null;
}

const latestRun = (agent: "scout" | "analyst") =>
  `(SELECT output_json FROM agent_runs r
    WHERE r.change_event_id = c.id AND r.user_id = a.user_id
      AND r.agent_name = '${agent}' AND r.status = 'completed'
    ORDER BY r.completed_at DESC LIMIT 1)`;

function toApproval(row: ApprovalRow): ApprovalRecord {
  return {
    id: row.id,
    userId: row.user_id,
    projectId: row.project_id,
    changeEventId: row.change_event_id,
    workflowId: row.workflow_id,
    action: row.action,
    status: row.status,
    reason: row.reason,
    pullRequestUrl: row.pull_request_url,
    createdAt: row.created_at,
  };
}

export class ApprovalRepository {
  constructor(private readonly db: D1Database) {}

  async create(input: {
    userId: string;
    projectId: string | null;
    changeEventId: string;
    workflowId: string | null;
    action: string;
    reason: string;
    now?: string;
  }): Promise<ApprovalRecord> {
    const now = input.now ?? nowIso();
    const id = newId();
    const result = await this.db
      .prepare(
        `INSERT INTO approvals
         (id, user_id, project_id, change_event_id, workflow_id, action, status, reason, created_at)
         SELECT ?, ?, ?, ?, ?, ?, 'pending', ?, ?
         WHERE NOT EXISTS (SELECT 1 FROM approvals WHERE user_id = ? AND change_event_id = ?)`,
      )
      .bind(
        id,
        input.userId,
        input.projectId,
        input.changeEventId,
        input.workflowId,
        input.action,
        input.reason,
        now,
        input.userId,
        input.changeEventId,
      )
      .run();
    if ((result.meta.changes ?? 0) === 0) {
      const existing = await this.findByChange(input.userId, input.changeEventId);
      if (!existing) throw new Error("approval insert did not persist");
      return existing;
    }
    return {
      id,
      userId: input.userId,
      projectId: input.projectId,
      changeEventId: input.changeEventId,
      workflowId: input.workflowId,
      action: input.action,
      status: "pending",
      reason: input.reason,
      pullRequestUrl: null,
      createdAt: now,
    };
  }

  async findByChange(userId: string, changeEventId: string): Promise<ApprovalRecord | null> {
    const row = await this.db
      .prepare(
        `SELECT * FROM approvals
         WHERE user_id = ? AND change_event_id = ?
         ORDER BY created_at DESC LIMIT 1`,
      )
      .bind(userId, changeEventId)
      .first<ApprovalRow>();
    return row ? toApproval(row) : null;
  }

  async get(userId: string, approvalId: string): Promise<ApprovalRecord | null> {
    const row = await this.db
      .prepare("SELECT * FROM approvals WHERE id = ? AND user_id = ?")
      .bind(approvalId, userId)
      .first<ApprovalRow>();
    return row ? toApproval(row) : null;
  }

  async list(userId: string): Promise<ApprovalRecord[]> {
    const rows = await this.db
      .prepare("SELECT * FROM approvals WHERE user_id = ? ORDER BY created_at DESC LIMIT 50")
      .bind(userId)
      .all<ApprovalRow>();
    return rows.results.map(toApproval);
  }

  /** Pending approvals come first, so older ones still waiting are never cut off by the limit. */
  async listDetailed(userId: string): Promise<ApprovalDetail[]> {
    const rows = await this.db
      .prepare(
        `SELECT a.*, repo.name AS repository_name, repo.url AS repository_url, n.provider,
                c.from_revision, c.to_revision, c.summary, c.significance,
                p.name AS project_name, p.description AS project_description,
                p.technologies_json AS project_technologies,
                ${latestRun("scout")} AS scout_json, ${latestRun("analyst")} AS analyst_json
         FROM approvals a
         LEFT JOIN change_events c ON c.id = a.change_event_id AND c.user_id = a.user_id
         LEFT JOIN repositories repo ON repo.id = c.repository_id AND repo.user_id = a.user_id
         LEFT JOIN connections n ON n.id = repo.connection_id
         LEFT JOIN portfolio_projects p ON p.id = a.project_id AND p.user_id = a.user_id
         WHERE a.user_id = ?
         ORDER BY a.status = 'pending' DESC, a.created_at DESC LIMIT 50`,
      )
      .bind(userId)
      .all<ApprovalDetailRow>();
    return rows.results.map((row) => ({
      ...toApproval(row),
      resolvedAt: row.resolved_at,
      change:
        row.repository_name && row.from_revision && row.to_revision
          ? {
              repositoryName: row.repository_name,
              repositoryUrl: row.repository_url ?? "",
              provider: row.provider ?? "github",
              fromRevision: row.from_revision,
              toRevision: row.to_revision,
              summary: row.summary,
              significance: row.significance,
            }
          : null,
      project: row.project_name
        ? {
            name: row.project_name,
            description: row.project_description,
            technologiesJson: row.project_technologies ?? "[]",
          }
        : null,
      scoutJson: row.scout_json,
      analystJson: row.analyst_json,
    }));
  }

  async listApprovedWithoutPullRequest(
    userId: string,
    workflowId: string,
  ): Promise<ApprovalRecord[]> {
    const rows = await this.db
      .prepare(
        `SELECT * FROM approvals
         WHERE user_id = ? AND workflow_id = ? AND status = 'approved' AND pull_request_url IS NULL
         ORDER BY created_at`,
      )
      .bind(userId, workflowId)
      .all<ApprovalRow>();
    return rows.results.map(toApproval);
  }

  async setPullRequestUrl(userId: string, approvalId: string, url: string): Promise<void> {
    await this.db
      .prepare(
        `UPDATE approvals SET pull_request_url = ?
         WHERE id = ? AND user_id = ? AND pull_request_url IS NULL`,
      )
      .bind(url, approvalId, userId)
      .run();
  }

  async listPending(userId: string, workflowId: string): Promise<ApprovalRecord[]> {
    const rows = await this.db
      .prepare(
        `SELECT * FROM approvals
         WHERE user_id = ? AND workflow_id = ? AND status = 'pending'
         ORDER BY created_at`,
      )
      .bind(userId, workflowId)
      .all<ApprovalRow>();
    return rows.results.map(toApproval);
  }

  async resolve(
    userId: string,
    approvalId: string,
    status: "approved" | "rejected",
    projectId: string | null,
    now = nowIso(),
  ): Promise<boolean> {
    const result = await this.db
      .prepare(
        `UPDATE approvals
         SET status = ?, project_id = COALESCE(?, project_id), resolved_at = ?
         WHERE id = ? AND user_id = ? AND status = 'pending'`,
      )
      .bind(status, projectId, now, approvalId, userId)
      .run();
    return (result.meta.changes ?? 0) > 0;
  }
}
