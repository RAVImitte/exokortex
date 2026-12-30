import { Check, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { DashboardSnapshot } from "../api/types.js";
import { useDashboard } from "../hooks/useDashboard.js";
import { changeOutcome, scanView, triggerLabel } from "../status.js";
import { fullDate, relativeTime } from "../time.js";
import { Badge } from "../ui/Badge.js";
import { BuildPortfolioButton } from "../ui/BuildPortfolioButton.js";
import { Button, ButtonLink } from "../ui/Button.js";
import { BlankFrame, Frame, Strip } from "../ui/Film.js";
import { PageHeader } from "../ui/PageHeader.js";
import { providerMeta } from "../ui/providers.js";
import { ScanSteps } from "../ui/ScanSteps.js";
import { Skeleton, SkeletonRows } from "../ui/Skeleton.js";

export function DashboardPage() {
  const { data, scans, error, refresh } = useDashboard();

  if (!data || !scans) {
    return (
      <>
        <PageHeader title="Home" />
        {error ? (
          <div className="notice notice-danger" role="alert">
            <p>{error}</p>
            <Button size="sm" onClick={() => void refresh()}>
              Try again
            </Button>
          </div>
        ) : (
          <>
            <Skeleton height={148} />
            <div className="section">
              <SkeletonRows count={1} height={214} />
            </div>
          </>
        )}
      </>
    );
  }

  const recent = data.recentActivity;

  return (
    <>
      <PageHeader title="Home" />
      <NextStep data={data} />

      <section className="section">
        <div className="section-head">
          <h2>Latest changes</h2>
          {recent.length > 0 ? (
            <Link to="/activity" className="link">
              See all activity
            </Link>
          ) : null}
        </div>
        <Strip label="Latest changes" className="strip-inset">
          {recent.map((change) => {
            const outcome = changeOutcome(change);
            return (
              <Frame
                key={change.id}
                name={change.repositoryName}
                note={`${outcome.label}, ${relativeTime(change.createdAt)}`}
                mark={outcome.mark}
                to={change.approvalStatus ? "/approvals" : "/activity"}
              />
            );
          })}
          {Array.from({ length: Math.max(0, 4 - recent.length) }, (_, index) => (
            <BlankFrame key={index}>
              {index === 0 && recent.length === 0
                ? "The next change in your repositories lands here"
                : null}
            </BlankFrame>
          ))}
        </Strip>
      </section>

      <LatestScan />

      <dl className="facts">
        <Fact label="Repositories watched" to="/repositories">
          {data.repositoryCount}
        </Fact>
        <Fact label="Projects on your portfolio" to="/projects">
          {data.portfolioProjectCount}
        </Fact>
        <Fact label="Pull requests go to" to="/repositories">
          {data.portfolioName ?? "Not chosen"}
        </Fact>
      </dl>
    </>
  );
}

function Fact({ label, to, children }: { label: string; to: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <Link to={to} className="link">
          {children}
        </Link>
      </dd>
    </div>
  );
}

interface Step {
  title: string;
  body: string;
  action: ReactNode;
}

function NextStep({ data }: { data: DashboardSnapshot }) {
  const { running, startScan, starting } = useDashboard();
  const setup = [
    { label: "Connect a source", done: data.sourceConnected },
    { label: "Save an AI key", done: data.llmConfigured },
    { label: "Choose your portfolio", done: data.portfolioName !== null },
    { label: "Run the first scan", done: data.lastScan !== null },
  ];
  const settingUp = setup.some((item) => !item.done);
  const step = nextStep(data, running !== null, () => void startScan(), starting);

  return (
    <section className={`next${data.pendingApprovals > 0 ? " next-waiting" : ""}`}>
      <div className="next-main">
        <h2>{step.title}</h2>
        <p>{step.body}</p>
        <div className="cluster">{step.action}</div>
      </div>
      {settingUp ? (
        <ol className="setup" aria-label="Setup progress">
          {setup.map((item) => (
            <li key={item.label} className={item.done ? "done" : undefined}>
              <span className="setup-box">
                {item.done ? <Check size={14} strokeWidth={3} aria-hidden="true" /> : null}
              </span>
              {item.label}
              {item.done ? <span className="sr-only"> (done)</span> : null}
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}

function nextStep(
  data: DashboardSnapshot,
  running: boolean,
  startScan: () => void,
  starting: boolean,
): Step {
  if (!data.sourceConnected) {
    return {
      title: "Connect the place your code lives",
      body: "Start with GitHub. ExoKortex reads the repositories you allow and nothing else.",
      action: (
        <ButtonLink to="/connections" variant="primary">
          Connect a source
        </ButtonLink>
      ),
    };
  }
  if (data.pendingApprovals > 0) {
    const one = data.pendingApprovals === 1;
    return {
      title: one ? "One change needs you" : `${data.pendingApprovals} changes need you`,
      body: "Look at what changed and decide whether it belongs on your portfolio. Nothing is published until you do.",
      action: (
        <ButtonLink to="/approvals" variant="mark">
          {one ? "Review the change" : "Review the changes"}
        </ButtonLink>
      ),
    };
  }
  if (!data.llmConfigured) {
    return {
      title: "Add an AI key",
      body: "The agents use your own key to read changes. You pay the provider directly.",
      action: (
        <ButtonLink to="/ai" variant="primary">
          Add a key
        </ButtonLink>
      ),
    };
  }
  if (!data.portfolioName) {
    return {
      title: "Choose your portfolio repository",
      body: "This is where pull requests go. Pick the repository your site is built from. If you don't have one, ExoKortex can create a starter repository on your GitHub.",
      action: (
        <>
          <ButtonLink to="/repositories" variant="primary">
            Choose a repository
          </ButtonLink>
          <BuildPortfolioButton label="Create a starter portfolio" />
        </>
      ),
    };
  }
  if (running) {
    return {
      title: "A scan is running",
      body: "You can leave this page. Anything that needs a decision will wait for you.",
      action: (
        <ButtonLink to="/activity" variant="primary">
          Watch progress
        </ButtonLink>
      ),
    };
  }
  const scan = (
    <Button variant="primary" icon={RefreshCw} loading={starting} onClick={startScan}>
      Scan now
    </Button>
  );
  if (!data.lastScan) {
    return {
      title: "Run the first scan",
      body: "The first scan only notes where each repository is today. Commits you push after that show up as changes.",
      action: scan,
    };
  }
  return {
    title: "Nothing needs you right now",
    body: data.nextScan
      ? `The next scan is ${relativeTime(data.nextScan)}. Push some work, or scan now if you can't wait.`
      : "Push some work, then scan to see what changed.",
    action: scan,
  };
}

function LatestScan() {
  const { scans } = useDashboard();
  const scan = scans?.[0];
  if (!scan) return null;
  const view = scanView(scan);
  return (
    <section className="section">
      <div className="section-head">
        <h2>Latest scan</h2>
        <Link to="/activity?view=scans" className="link">
          See all scans
        </Link>
      </div>
      <div className="card scan">
        <div className="scan-head">
          <Badge tone={view.tone}>{view.text}</Badge>
          <p className="muted">
            {scan.provider ? `${providerMeta(scan.provider).label}. ` : ""}
            {triggerLabel[scan.trigger]}{" "}
            <time dateTime={scan.createdAt} title={fullDate(scan.createdAt)}>
              {relativeTime(scan.createdAt)}
            </time>
          </p>
        </div>
        <ScanSteps scan={scan} />
        {scan.error ? <p className="scan-error">{scan.error}</p> : null}
      </div>
    </section>
  );
}
