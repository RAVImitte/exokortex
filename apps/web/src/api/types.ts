export interface Me {
  id: string;
  email: string;
  timezone: string;
  scanFrequency: string;
  nextScanAt: string | null;
}

export interface DashboardActivity {
  id: string;
  repositoryName: string;
  fromRevision: string;
  toRevision: string;
  summary: string | null;
  significance: string | null;
  status: string;
  classification: string | null;
  approvalStatus: string | null;
  createdAt: string;
}

export interface DashboardSnapshot {
  repositoryCount: number;
  portfolioProjectCount: number;
  pendingApprovals: number;
  lastScan: string | null;
  nextScan: string | null;
  sourceConnected: boolean;
  portfolioName: string | null;
  llmConfigured: boolean;
  recentActivity: DashboardActivity[];
}

export interface RepositoryRow {
  id: string;
  name: string;
  url: string;
  defaultBranch: string | null;
  role: string;
  lastRevision: string | null;
  provider?: string;
}

export interface ConnectionRow {
  id: string;
  provider: string;
  status: string;
  externalUserId: string | null;
  externalInstallationId: string | null;
}

export interface ProjectRow {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  technologies: string[];
  status: string;
}

export interface ProjectText {
  name: string;
  description: string | null;
  technologies: string[];
}

export interface ApprovalRow {
  id: string;
  action: string;
  status: string;
  reason: string | null;
  pullRequestUrl: string | null;
  engineerStatus: string | null;
  engineerError: string | null;
  createdAt: string;
  resolvedAt: string | null;
  repository: { name: string; url: string; provider: string } | null;
  compareUrl: string | null;
  changeSummary: string | null;
  files: { path: string; status: string; note: string }[];
  current: ProjectText | null;
  proposed: ProjectText;
}

export interface ChangeRow {
  id: string;
  repositoryName: string;
  fromRevision: string;
  toRevision: string;
  summary: string | null;
  significance: string | null;
  status: string;
  classification: string | null;
  reason: string | null;
  approvalStatus: string | null;
  createdAt: string;
}

export interface ScanRow {
  id: string;
  kind: string;
  trigger: "manual" | "scheduled" | "push" | "recheck" | "connected";
  provider: string | null;
  status: string;
  state: string | null;
  failedFrom: string | null;
  attempts: number;
  maxAttempts: number;
  retryAt: string | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LlmKeyRow {
  id: string;
  provider: string;
  baseUrl: string;
  model: string;
  keyHint: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}
