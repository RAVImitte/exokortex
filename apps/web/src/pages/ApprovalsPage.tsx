import { ArrowUpRight, Circle, LoaderCircle, RefreshCw, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, messageOf } from "../api/client.js";
import type { ApprovalRow, ProjectText } from "../api/types.js";
import { useDashboard } from "../hooks/useDashboard.js";
import { fullDate, relativeTime } from "../time.js";
import { Badge } from "../ui/Badge.js";
import { Button, ButtonAnchor, ButtonLink } from "../ui/Button.js";
import { EmptyState } from "../ui/EmptyState.js";
import { Frame } from "../ui/Film.js";
import { PageHeader } from "../ui/PageHeader.js";
import { Segmented } from "../ui/Segmented.js";
import { SkeletonRows } from "../ui/Skeleton.js";
import { useToast } from "../ui/Toast.js";

type Filter = "pending" | "decided";
type Decision = "approved" | "rejected";

interface Portfolio {
  name: string;
  branch: string;
}

const isOpening = (approval: ApprovalRow) =>
  approval.engineerStatus === "pending" || approval.engineerStatus === "locked";

export function ApprovalsPage() {
  const [approvals, setApprovals] = useState<ApprovalRow[] | null>(null);
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("pending");
  const [busy, setBusy] = useState<string | null>(null);
  // Decisions made in this visit stay in place, so the mark is seen and the list does not jump.
  const [decidedNow, setDecidedNow] = useState<ReadonlySet<string>>(new Set());
  const timer = useRef<number | null>(null);
  const toast = useToast();
  const { refresh } = useDashboard();

  const load = useCallback(async () => {
    const body = await api<{ approvals: ApprovalRow[]; portfolio: Portfolio | null }>(
      "/api/approvals",
    );
    setApprovals(body.approvals);
    setPortfolio(body.portfolio);
    setError("");
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = body.approvals.some((item) => isOpening(item) && !item.engineerError)
      ? window.setTimeout(() => void load().catch(() => undefined), 3000)
      : null;
  }, []);

  const start = useCallback(() => {
    load().catch((err: unknown) => setError(messageOf(err, "Could not load approvals")));
  }, [load]);

  useEffect(() => {
    start();
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, [start]);

  async function resolve(id: string, decision: Decision) {
    setBusy(`${id}:${decision}`);
    try {
      await api(`/api/approvals/${id}/resolve`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      setDecidedNow((current) => new Set(current).add(id));
      await Promise.all([load(), refresh()]);
    } catch (err) {
      toast.error(messageOf(err, "Your decision was not saved. Try again."));
    } finally {
      setBusy(null);
    }
  }

  async function retry(id: string) {
    setBusy(`${id}:retry`);
    try {
      await api(`/api/approvals/${id}/retry`, { method: "POST" });
      await load();
    } catch (err) {
      toast.error(messageOf(err, "Could not try the pull request again"));
    } finally {
      setBusy(null);
    }
  }

  const waiting = approvals?.filter((item) => item.status === "pending") ?? [];
  const visible =
    approvals?.filter((item) =>
      filter === "pending"
        ? item.status === "pending" || decidedNow.has(item.id)
        : item.status !== "pending",
    ) ?? [];

  return (
    <>
      <PageHeader
        title="Approvals"
        description="Each change here could go on your portfolio. Approve the ones that belong there."
        actions={
          <Segmented
            label="Show"
            value={filter}
            onChange={(next) => {
              setFilter(next);
              setDecidedNow(new Set());
            }}
            options={[
              { value: "pending", label: `Waiting ${waiting.length}` },
              { value: "decided", label: "Decided" },
            ]}
          />
        }
      />
      {waiting.length > 0 && !portfolio ? (
        <div className="notice notice-warning">
          <p>
            Choose your portfolio repository before you approve. That is where the pull request
            goes.
          </p>
          <ButtonLink to="/repositories" size="sm">
            Choose a repository
          </ButtonLink>
        </div>
      ) : null}
      {error ? (
        <div className="notice notice-danger" role="alert">
          <p>{error}</p>
          <Button size="sm" onClick={start}>
            Try again
          </Button>
        </div>
      ) : approvals === null ? (
        <SkeletonRows count={2} height={280} />
      ) : visible.length === 0 ? (
        filter === "pending" ? (
          <EmptyState
            title="Nothing is waiting for you"
            action={<ButtonLink to="/activity">See recent activity</ButtonLink>}
          >
            When a scan finds a change worth showing, it appears here with the evidence and the text
            that would be published.
          </EmptyState>
        ) : (
          <EmptyState title="No decisions yet">
            Changes you approve or reject are kept here with their pull requests.
          </EmptyState>
        )
      ) : (
        <ul className="stack-lg">
          {visible.map((approval) => (
            <li key={approval.id}>
              <Approval
                approval={approval}
                portfolio={portfolio}
                othersWaiting={waiting.length}
                fresh={decidedNow.has(approval.id)}
                busy={busy}
                onResolve={(decision) => void resolve(approval.id, decision)}
                onRetry={() => void retry(approval.id)}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Approval({
  approval,
  portfolio,
  othersWaiting,
  fresh,
  busy,
  onResolve,
  onRetry,
}: {
  approval: ApprovalRow;
  portfolio: Portfolio | null;
  othersWaiting: number;
  fresh: boolean;
  busy: string | null;
  onResolve: (decision: Decision) => void;
  onRetry: () => void;
}) {
  const name = approval.repository?.name ?? approval.proposed.name;
  const isNew = approval.action === "NEW_PROJECT";
  const pending = approval.status === "pending";
  const mark =
    approval.status === "approved" ? "circle" : approval.status === "rejected" ? "cross" : null;
  const titleId = `approval-${approval.id}`;

  return (
    <article className="card approval" aria-labelledby={titleId}>
      <div className="approval-frame">
        <div className="strip-film">
          <Frame name={name} note={isNew ? "New project" : "Update"} mark={mark} draw={fresh} />
        </div>
      </div>
      <div className="approval-body">
        <header>
          <h2 id={titleId}>
            {isNew ? `Add ${approval.proposed.name}` : `Update ${approval.proposed.name}`}
          </h2>
          <p className="muted">
            {approval.repository ? (
              <>
                Found in{" "}
                <ExternalLink href={approval.repository.url}>
                  {approval.repository.name}
                </ExternalLink>{" "}
              </>
            ) : null}
            <time dateTime={approval.createdAt} title={fullDate(approval.createdAt)}>
              {relativeTime(approval.createdAt)}
            </time>
          </p>
        </header>

        <section>
          <h3>What changed</h3>
          <p>{approval.changeSummary ?? "No summary was recorded for this change."}</p>
          {approval.files.length > 0 ? (
            <details className="files">
              <summary>
                {approval.files.length === 1
                  ? "1 file looked at"
                  : `${approval.files.length} files looked at`}
              </summary>
              <ul>
                {approval.files.map((file) => (
                  <li key={file.path}>
                    <span className="mono">{file.path}</span>
                    <span className="muted">{file.note || file.status}</span>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
          {approval.compareUrl ? (
            <p>
              <ExternalLink href={approval.compareUrl}>Compare the commits on GitHub</ExternalLink>
            </p>
          ) : null}
        </section>

        {approval.reason ? (
          <section>
            <h3>Why it was suggested</h3>
            <p>{approval.reason}</p>
          </section>
        ) : null}

        <section>
          <h3>{pending ? "What your portfolio would say" : "Suggested text"}</h3>
          <Preview current={approval.current} proposed={approval.proposed} />
          {pending && portfolio ? (
            <p className="muted">
              The Engineer writes the final wording from this. You can check it in the pull request
              on <span className="nowrap">{portfolio.name}</span>, branch {portfolio.branch}, before
              you merge.
            </p>
          ) : null}
        </section>

        {pending ? (
          <div className="cluster">
            <Button
              variant="mark"
              icon={Circle}
              loading={busy === `${approval.id}:approved`}
              disabled={busy !== null || !portfolio}
              onClick={() => onResolve("approved")}
            >
              Approve
            </Button>
            <Button
              icon={X}
              loading={busy === `${approval.id}:rejected`}
              disabled={busy !== null}
              onClick={() => onResolve("rejected")}
            >
              Reject
            </Button>
          </div>
        ) : (
          <Result approval={approval} othersWaiting={othersWaiting} busy={busy} onRetry={onRetry} />
        )}
      </div>
    </article>
  );
}

function Preview({ current, proposed }: { current: ProjectText | null; proposed: ProjectText }) {
  const same =
    current !== null &&
    current.description === proposed.description &&
    current.technologies.join() === proposed.technologies.join();
  if (!current || same) return <ProjectCopy text={proposed} />;
  return (
    <div className="compare">
      <div>
        <h4>Saved now</h4>
        <ProjectCopy text={current} />
      </div>
      <div className="compare-new">
        <h4>After you approve</h4>
        <ProjectCopy text={proposed} />
      </div>
    </div>
  );
}

function ProjectCopy({ text }: { text: ProjectText }) {
  return (
    <div className="copy">
      <strong>{text.name}</strong>
      <p>{text.description ?? "No description yet."}</p>
      {text.technologies.length > 0 ? (
        <p className="muted">Built with {text.technologies.join(", ")}</p>
      ) : null}
    </div>
  );
}

function Result({
  approval,
  othersWaiting,
  busy,
  onRetry,
}: {
  approval: ApprovalRow;
  othersWaiting: number;
  busy: string | null;
  onRetry: () => void;
}) {
  const pullRequest = pullRequestHref(approval.pullRequestUrl);
  if (approval.status === "rejected") {
    return (
      <div className="result" role="status">
        <Badge>Rejected</Badge>
        <p>Your portfolio was not touched.</p>
      </div>
    );
  }
  if (pullRequest) {
    return (
      <div className="result" role="status">
        <Badge tone="success">Pull request opened</Badge>
        <p>Read it and merge it when you are happy.</p>
        <ButtonAnchor
          href={pullRequest}
          target="_blank"
          rel="noreferrer"
          variant="primary"
          icon={ArrowUpRight}
        >
          Open pull request
        </ButtonAnchor>
      </div>
    );
  }
  if (approval.engineerError) {
    return (
      <div className="notice notice-danger" role="alert">
        <p>
          <strong>The pull request was not opened.</strong> {approval.engineerError}
        </p>
        <Button
          size="sm"
          icon={RefreshCw}
          loading={busy === `${approval.id}:retry`}
          onClick={onRetry}
        >
          Try again
        </Button>
      </div>
    );
  }
  if (isOpening(approval)) {
    return (
      <div className="result" role="status">
        <LoaderCircle size={18} className="spinner" aria-hidden="true" />
        <p>Opening a pull request. This page updates by itself.</p>
      </div>
    );
  }
  return (
    <div className="result" role="status">
      <Badge tone="success">Approved</Badge>
      <p>
        {othersWaiting > 0 ? (
          "The pull request opens once you have decided on the other changes from this scan."
        ) : (
          <>
            No pull request has been recorded. Check{" "}
            <Link to="/activity?view=scans" className="link">
              recent scans
            </Link>
            .
          </>
        )}
      </p>
    </div>
  );
}

function ExternalLink({ href, children }: { href: string; children: string }) {
  if (!href.startsWith("https://")) return <>{children}</>;
  return (
    <a className="link" href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

function pullRequestHref(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || parsed.hostname !== "github.com") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}
