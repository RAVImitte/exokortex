import { Link } from "react-router-dom";
import { Brand } from "../layout/Brand.js";
import { ButtonLink } from "../ui/Button.js";

const steps = [
  {
    title: "Connect the work",
    body: "Install the GitHub App and mark one repository as the portfolio. Everything else can stay a source, or be left out.",
  },
  {
    title: "Notice a real change",
    body: "The first scan stores the current revision. A later commit is the only thing that becomes a change.",
  },
  {
    title: "Approve the portfolio edit",
    body: "A new or updated project waits on Approvals. Reject leaves the portfolio untouched.",
  },
  {
    title: "Merge the pull request",
    body: "ExoKortex opens one pull request on the branch your site already deploys. You merge it.",
  },
];

export function LandingPage({ signedIn }: { signedIn: boolean }) {
  return (
    <div className="landing">
      <header className="landing-bar">
        <Brand />
        <ButtonLink to={signedIn ? "/dashboard" : "/login"} variant="primary">
          {signedIn ? "Open dashboard" : "Sign in"}
        </ButtonLink>
      </header>

      <section className="landing-hero" data-enter>
        <div className="landing-copy">
          <h1>The portfolio stays as current as the code.</h1>
          <p>
            ExoKortex watches the repositories you choose. When the work changes, it asks you, then
            opens a pull request on your portfolio. Nothing merges itself.
          </p>
          <div className="landing-actions">
            <ButtonLink to={signedIn ? "/dashboard" : "/login"} variant="primary">
              {signedIn ? "Open dashboard" : "Sign in"}
            </ButtonLink>
            {signedIn ? (
              <Link className="landing-quiet" to="/repositories">
                Repositories
              </Link>
            ) : null}
          </div>
        </div>
        <div className="stage" aria-hidden="true">
          <div className="stage-top">
            <span>Approvals</span>
            <span className="stage-live">1 waiting</span>
          </div>
          <div className="stage-row">
            <div>
              <strong>Hangman</strong>
              <p>New project. A word game with a small command-line interface.</p>
            </div>
            <div className="stage-actions">
              <span className="stage-yes">Approve</span>
              <span className="stage-no">Reject</span>
            </div>
          </div>
          <div className="stage-row muted-row">
            <div>
              <strong>ExoKortex</strong>
              <p>Pull request opened on v2. Waiting for you to merge.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="landing-flow">
        <h2>From a commit to a pull request</h2>
        <ol>
          {steps.map((step, index) => (
            <li key={step.title}>
              <span>{index + 1}</span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
