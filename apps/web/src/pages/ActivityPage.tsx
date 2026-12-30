import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, messageOf } from "../api/client.js";
import type { ChangeRow, ScanRow } from "../api/types.js";
import { useDashboard } from "../hooks/useDashboard.js";
import { changeOutcome, scanView, triggerLabel } from "../status.js";
import { fullDate, relativeTime } from "../time.js";
import { Badge } from "../ui/Badge.js";
import { Button, ButtonLink } from "../ui/Button.js";
import { EmptyState } from "../ui/EmptyState.js";
import { Frame } from "../ui/Film.js";
import { PageHeader } from "../ui/PageHeader.js";
import { providerMeta } from "../ui/providers.js";
import { ScanSteps } from "../ui/ScanSteps.js";
import { Segmented } from "../ui/Segmented.js";
import { SkeletonRows } from "../ui/Skeleton.js";
import { useToast } from "../ui/Toast.js";

type View = "changes" | "scans";

export function ActivityPage() {
  const [params, setParams] = useSearchParams();
  const view: View = params.get("view") === "scans" ? "scans" : "changes";
  const { data, running, startScan, starting } = useDashboard();

  return (
    <>
      <PageHeader
        title="Activity"
        description="Everything ExoKortex has found, and every time it looked."
        actions={
          <>
            <Segmented
              label="Show"
              value={view}
              onChange={(next) => setParams(next === "scans" ? { view: "scans" } : {})}
              options={[
                { value: "changes", label: "Changes" },
                { value: "scans", label: "Scans" },
              ]}
            />
            <Button
              icon={RefreshCw}
              loading={starting || running !== null}
              disabled={!data?.sourceConnected}
              onClick={() => void startScan()}
            >
              {running ? "Scanning" : "Scan now"}
            </Button>
          </>
        }
      />
      {view === "scans" ? <Scans /> : <Changes />}
    </>
  );
}

function Changes() {
  const [changes, setChanges] = useState<ChangeRow[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const { running, refresh } = useDashboard();
  const toast = useToast();

  const load = useCallback(() => {
    api<{ changes: ChangeRow[] }>("/api/changes")
      .then((body) => {
        setChanges(body.changes);
        setError("");
      })
      .catch((err: unknown) => setError(messageOf(err, "Could not load the changes")));
  }, []);

  // Reload when a scan finishes, so its results appear without a refresh.
  useEffect(load, [load, running?.id]);

  async function run(change: ChangeRow, step: "analyze" | "curate") {
    setBusy(change.id);
    try {
      await api(`/api/changes/${change.id}/${step}`, { method: "POST" });
      toast.info(`Taking another look at ${change.repositoryName}.`);
      await refresh();
    } catch (err) {
      toast.error(messageOf(err, "Could not start. Try again."));
    } finally {
      setBusy(null);
    }
  }

  if (error) {
    return (
      <div className="notice notice-danger" role="alert">
        <p>{error}</p>
        <Button size="sm" onClick={load}>
          Try again
        </Button>
      </div>
    );
  }
  if (!changes) return <SkeletonRows count={4} height={104} />;
  if (changes.length === 0) {
    return (
      <EmptyState
        title="No changes yet"
        action={<ButtonLink to="/repositories">See your repositories</ButtonLink>}
      >
        The first scan only notes where each repository is today. Push a commit to any repository
        you watch, and the next scan shows it here.
      </EmptyState>
    );
  }

  return (
    <ul className="card rows">
      {changes.map((change) => {
        const outcome = changeOutcome(change);
        const skipped =
          change.status === "ignored" ||
          (change.status === "open" && change.significance === "noise");
        const canCurate = change.status === "analyzed" && change.approvalStatus === null;
        return (
          <li key={change.id} className="row">
            <Frame name={change.repositoryName} size="sm" mark={outcome.mark} />
            <div className="row-main">
              <div className="cluster">
                <h2 className="row-title">{change.repositoryName}</h2>
                <Badge tone={outcome.tone}>{outcome.label}</Badge>
              </div>
              <p>{change.summary ?? "Found by a scan. The agents have not read it yet."}</p>
              {outcome.label === "Left out" && change.reason ? (
                <p className="muted">{change.reason}</p>
              ) : null}
              <p className="muted">
                <time dateTime={change.createdAt} title={fullDate(change.createdAt)}>
                  {relativeTime(change.createdAt)}
                </time>
                , commit <span className="mono">{change.toRevision.slice(0, 7)}</span>
              </p>
            </div>
            <div className="row-actions">
              {change.approvalStatus === "pending" ? (
                <ButtonLink to="/approvals" size="sm" variant="mark">
                  Review
                </ButtonLink>
              ) : change.approvalStatus ? (
                <Link to="/approvals" className="link">
                  See decision
                </Link>
              ) : skipped || canCurate ? (
                <Button
                  size="sm"
                  loading={busy === change.id}
                  disabled={busy !== null || running !== null}
                  onClick={() => void run(change, skipped ? "analyze" : "curate")}
                >
                  {skipped ? "Read it anyway" : "Look again"}
                </Button>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Scans() {
  const { scans } = useDashboard();
  if (!scans) return <SkeletonRows count={3} height={120} />;
  if (scans.length === 0) {
    return (
      <EmptyState title="No scans yet">
        Connect a source, then start a scan. Each one is listed here with how far it got.
      </EmptyState>
    );
  }
  return (
    <ul className="card rows">
      {scans.map((scan) => (
        <Scan key={scan.id} scan={scan} />
      ))}
    </ul>
  );
}

function Scan({ scan }: { scan: ScanRow }) {
  const view = scanView(scan);
  return (
    <li className="scan">
      <div className="scan-head">
        <h2 className="row-title">
          {scan.provider ? providerMeta(scan.provider).label : "One change"}
        </h2>
        <Badge tone={view.tone}>{view.text}</Badge>
        <p className="muted">
          {triggerLabel[scan.trigger]},{" "}
          <time dateTime={scan.createdAt} title={fullDate(scan.createdAt)}>
            {relativeTime(scan.createdAt)}
          </time>
        </p>
      </div>
      <ScanSteps scan={scan} />
      {scan.error ? <p className="scan-error">{scan.error}</p> : null}
    </li>
  );
}
