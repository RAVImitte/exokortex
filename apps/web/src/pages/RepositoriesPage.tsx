import { Check, RefreshCw, Search } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { api, messageOf } from "../api/client.js";
import type { RepositoryRow } from "../api/types.js";
import { useDashboard } from "../hooks/useDashboard.js";
import { Button, ButtonLink, IconButton } from "../ui/Button.js";
import { EmptyState } from "../ui/EmptyState.js";
import { Input } from "../ui/Field.js";
import { Frame } from "../ui/Film.js";
import { BuildPortfolioButton } from "../ui/BuildPortfolioButton.js";
import { PageHeader } from "../ui/PageHeader.js";
import { Segmented, type SegmentOption } from "../ui/Segmented.js";
import { SkeletonRows } from "../ui/Skeleton.js";
import { useToast } from "../ui/Toast.js";
import { providerMeta, useConnectedToast } from "../ui/providers.js";

type Role = "SOURCE" | "PORTFOLIO" | "EXCLUDED";
type Filter = "ALL" | Role;

export function RepositoriesPage() {
  const [repos, setRepos] = useState<RepositoryRow[] | null>(null);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [query, setQuery] = useState("");
  const { running, startScan, starting, refresh } = useDashboard();
  const toast = useToast();
  useConnectedToast();

  async function load() {
    const body = await api<{ repositories: RepositoryRow[] }>("/api/repositories");
    setRepos(body.repositories);
  }

  useEffect(() => {
    load().catch((err: unknown) => {
      setRepos([]);
      toast.error(messageOf(err, "Failed to load repositories"));
    });
  }, [toast]);

  async function setRole(repo: RepositoryRow, role: Role) {
    if (repo.role === role) return;
    const before = repos;
    setRepos(
      (current) =>
        current?.map((item) => {
          if (item.id === repo.id) return { ...item, role };
          if (role === "PORTFOLIO" && item.role === "PORTFOLIO") return { ...item, role: "SOURCE" };
          return item;
        }) ?? null,
    );
    try {
      await api(`/api/repositories/${repo.id}`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      });
      if (role === "PORTFOLIO") toast.success(`${repo.name} is now your portfolio.`);
      await Promise.all([load(), refresh()]);
    } catch (err) {
      setRepos(before);
      toast.error(messageOf(err, "Could not change the role"));
    }
  }

  const count = (role: Role) => repos?.filter((repo) => repo.role === role).length ?? 0;
  const needle = query.trim().toLowerCase();
  const visible =
    repos?.filter(
      (repo) =>
        (filter === "ALL" || repo.role === filter) &&
        (!needle || repo.name.toLowerCase().includes(needle)),
    ) ?? [];

  return (
    <section>
      <PageHeader
        title="Repositories"
        description="Choose what to watch. One GitHub repository is your portfolio, where pull requests go."
        actions={
          <>
            {repos && repos.length > 0 ? (
              <BuildPortfolioButton label="Fill portfolio from sources" />
            ) : null}
            <Button
              variant="primary"
              icon={RefreshCw}
              loading={starting || running !== null}
              disabled={!repos || repos.length === 0}
              onClick={() => void startScan()}
            >
              {running ? "Scanning" : "Scan now"}
            </Button>
          </>
        }
      />
      {repos === null ? (
        <SkeletonRows count={4} height={72} />
      ) : repos.length === 0 ? (
        <EmptyState
          title="No repositories yet"
          action={
            <ButtonLink to="/connections" variant="primary">
              Connect a source
            </ButtonLink>
          }
        >
          Connect GitHub, Hugging Face, Kaggle, or Google and your repositories appear here.
        </EmptyState>
      ) : (
        <>
          <div className="toolbar">
            <Segmented
              label="Filter by role"
              value={filter}
              onChange={setFilter}
              options={[
                { value: "ALL", label: `All ${repos.length}` },
                { value: "SOURCE", label: `Watched ${count("SOURCE")}` },
                { value: "PORTFOLIO", label: `Portfolio ${count("PORTFOLIO")}` },
                { value: "EXCLUDED", label: `Ignored ${count("EXCLUDED")}` },
              ]}
            />
            <label className="search">
              <Search size={15} />
              <span className="sr-only">Search repositories</span>
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search repositories"
              />
            </label>
          </div>
          {visible.length === 0 ? (
            <EmptyState title="No matches">
              No repositories match. Clear the search or choose another filter.
            </EmptyState>
          ) : (
            <ul className="card rows">
              {visible.map((repo) => (
                <RepoRow
                  key={repo.id}
                  repo={repo}
                  onRole={(role) => void setRole(repo, role)}
                  onSaved={load}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

function RepoRow({
  repo,
  onRole,
  onSaved,
}: {
  repo: RepositoryRow;
  onRole: (role: Role) => void;
  onSaved: () => Promise<void>;
}) {
  const github = !repo.provider || repo.provider === "github";
  const options: SegmentOption<Role>[] = [
    { value: "SOURCE", label: "Watch" },
    ...(github ? [{ value: "PORTFOLIO" as const, label: "Portfolio" }] : []),
    { value: "EXCLUDED", label: "Ignore" },
  ];

  return (
    <li className={`row repo${repo.role === "EXCLUDED" ? " repo-off" : ""}`}>
      <Frame name={repo.name} size="sm" />
      <div className="row-main">
        <a className="row-title link-quiet" href={repo.url} target="_blank" rel="noreferrer">
          {repo.name}
        </a>
        <p className="muted">
          {providerMeta(repo.provider).label}.{" "}
          {repo.lastRevision ? (
            <>
              Last seen at <span className="mono">{repo.lastRevision.slice(0, 7)}</span>
            </>
          ) : (
            "Not scanned yet"
          )}
        </p>
        {repo.role === "PORTFOLIO" ? <BranchForm repo={repo} onSaved={onSaved} /> : null}
      </div>
      <Segmented
        label={`What to do with ${repo.name}`}
        value={repo.role as Role}
        onChange={onRole}
        options={options}
      />
    </li>
  );
}

function BranchForm({ repo, onSaved }: { repo: RepositoryRow; onSaved: () => Promise<void> }) {
  const [branch, setBranch] = useState(repo.defaultBranch ?? "");
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const dirty = branch.trim() !== (repo.defaultBranch ?? "");

  async function save(event: FormEvent) {
    event.preventDefault();
    const defaultBranch = branch.trim();
    setSaving(true);
    try {
      await api(`/api/repositories/${repo.id}`, {
        method: "PATCH",
        body: JSON.stringify({ defaultBranch }),
      });
      toast.success(`Portfolio pull requests target ${defaultBranch}.`);
      await onSaved();
    } catch (err) {
      toast.error(messageOf(err, "Could not save the branch"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="branch-form" onSubmit={(event) => void save(event)}>
      <label htmlFor={`branch-${repo.id}`}>Pull requests go to branch</label>
      <Input
        id={`branch-${repo.id}`}
        value={branch}
        onChange={(event) => setBranch(event.target.value)}
      />
      {dirty ? (
        <IconButton
          type="submit"
          icon={Check}
          label="Save branch"
          size="sm"
          variant="primary"
          disabled={saving || !branch.trim()}
        />
      ) : null}
    </form>
  );
}
