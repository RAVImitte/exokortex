import { ArrowUpRight, Circle, X } from "lucide-react";
import { useState, type ComponentProps, type ReactNode } from "react";
import { Brand } from "../layout/Brand.js";
import { Button, ButtonLink } from "../ui/Button.js";
import { BlankFrame, Frame, Strip, type Look, type Mark } from "../ui/Film.js";
import { providers } from "../ui/providers.js";

const REPOSITORY = "https://github.com/RAVImitte/exokortex";

const looks: Record<string, Look> = {
  "trail-mapper": [0, 0],
  "tide-tables": [1, 1],
  "bird-call-model": [2, 2],
  "chess-clock": [3, 3],
  dotfiles: [8, 5],
  "rainfall-notebook": [4, 4],
  "pocket-ledger": [5, 7],
};

export function ExampleFrame(props: Omit<ComponentProps<typeof Frame>, "look">) {
  return <Frame {...props} look={looks[props.name]} />;
}

const examples = [
  {
    name: "tide-tables",
    kind: "New project",
    change: "A command-line tool that prints tide times for a harbour. First working version.",
    text: "Tide times for any harbour, in your terminal.",
    stack: "Rust",
  },
  {
    name: "trail-mapper",
    kind: "Update",
    change: "Maps are now stored on the phone, so routes work without a signal.",
    text: "Plan a hike and follow it offline.",
    stack: "TypeScript, SQLite",
  },
  {
    name: "bird-call-model",
    kind: "Update",
    change: "Retrained with recordings of 40 more species.",
    text: "Names a bird from a short recording of its call.",
    stack: "Python, PyTorch",
  },
];

export function LandingPage({ signedIn }: { signedIn: boolean }) {
  const start = (
    <ButtonLink to={signedIn ? "/dashboard" : "/login"} variant="mark" className="btn-lg">
      {signedIn ? "Open dashboard" : "Get started"}
    </ButtonLink>
  );

  return (
    <div className="landing">
      <header className="landing-bar">
        <Brand />
        <nav aria-label="Main">
          <a href="#how">How it works</a>
          <a href="#sources">Sources</a>
          <a href={REPOSITORY}>GitHub</a>
          <ButtonLink to={signedIn ? "/dashboard" : "/login"}>
            {signedIn ? "Dashboard" : "Sign in"}
          </ButtonLink>
        </nav>
      </header>

      <main>
        <section className="hero">
          <Strip label="Example changes, with one approved and one rejected">
            <ExampleFrame name="trail-mapper" note="Works offline now" />
            <ExampleFrame name="tide-tables" note="New project" mark="circle" draw />
            <ExampleFrame name="bird-call-model" note="40 more species" />
            <ExampleFrame name="chess-clock" note="New time controls" />
            <ExampleFrame name="dotfiles" note="Moved some aliases" mark="cross" draw />
            <ExampleFrame name="rainfall-notebook" note="Charts for 2026" />
            <ExampleFrame name="pocket-ledger" note="Bank import" />
          </Strip>
          <div className="hero-copy">
            <h1>
              <span>You pick the changes.</span> <span>It updates your portfolio.</span>
            </h1>
            <div>
              <p>
                ExoKortex is a tool that watches your repositories and shows you what changed.
                Approve a change, and it opens a pull request on the portfolio site you already
                have.
                <span className="muted">The projects above are examples.</span>
              </p>
              {start}
            </div>
          </div>
        </section>

        <Demo />

        <section id="how" className="how">
          <h2>What happens after you push</h2>
          <ol>
            <li>
              <h3>It notices</h3>
              <p>
                A scan runs every week, every two weeks or every month. A push to GitHub can start
                one sooner.
              </p>
            </li>
            <li>
              <h3>It reads</h3>
              <p>
                Agents drop the noise, read what is left, and compare it with the projects you have
                already approved.
              </p>
            </li>
            <li>
              <h3>It asks</h3>
              <p>
                You see the repository, the files, and the text it suggests. Then you approve or
                reject.
              </p>
            </li>
            <li>
              <h3>It opens a pull request</h3>
              <p>One small edit to your portfolio repository. You read it, and you merge it.</p>
            </li>
          </ol>
        </section>

        <section className="skips">
          <div>
            <h2>Most commits never reach you</h2>
            <p>
              A formatting pass or a version bump says nothing about your work. ExoKortex skips
              those, and you can still open Activity and ask it to read one anyway.
            </p>
          </div>
          <ul aria-label="Example commits">
            <li>
              <span>Format all files</span> <span>Skipped</span>
            </li>
            <li>
              <span>Update lockfile</span> <span>Skipped</span>
            </li>
            <li className="kept">
              <span>Store map tiles on the device</span> <strong>Needs you</strong>
            </li>
            <li>
              <span>Fix a typo in the README</span> <span>Skipped</span>
            </li>
            <li>
              <span>Rename a test helper</span> <span>Skipped</span>
            </li>
          </ul>
        </section>

        <section id="sources" className="sources">
          <h2>It looks where your work is</h2>
          <dl>
            {["github", "huggingface", "kaggle", "google"].map((key) => {
              const { label, description, icon: Icon } = providers[key]!;
              return (
                <div key={key}>
                  <dt>
                    <Icon size={26} aria-hidden="true" />
                    {label}
                  </dt>
                  <dd>{description}</dd>
                </div>
              );
            })}
          </dl>
        </section>

        <section className="promise">
          <h2>It can’t publish without you</h2>
          <ul>
            <li>
              <strong>It never merges.</strong> Every edit is a pull request that waits for you.
            </li>
            <li>
              <strong>It never deploys.</strong> Your site goes live the way it does today.
            </li>
            <li>
              <strong>A no is a no.</strong> Reject a change and your portfolio is not touched.
            </li>
          </ul>
        </section>

        <section className="keys">
          <div>
            <h2>Bring your own AI key</h2>
            <p>
              The agents run on your account with OpenAI, Claude, OpenRouter, Groq, or any provider
              that follows the OpenAI format. You pay that provider directly, and you can save
              several keys and switch between them.
            </p>
          </div>
          <figure>
            <div className="card key-sample">
              <span>
                <strong>OpenAI</strong> gpt-4o-mini
              </span>
              <span className="mono">sk-…a1b2</span>
            </div>
            <figcaption className="muted">
              Keys are encrypted. Once saved, this is all anyone sees, including you.
            </figcaption>
          </figure>
        </section>

        <section className="answers">
          <h2>Before you connect</h2>
          <div>
            <Answer question="Does it build my portfolio for me?">
              Its main job is keeping a portfolio you already have up to date. If you don't have
              one, it can create a starter repository on your GitHub for you to make your own.
            </Answer>
            <Answer question="Will it flood me with my old projects?">
              No. The first scan only notes where each repository is today. Only commits after that
              count as changes.
            </Answer>
            <Answer question="Does my portfolio have to be on GitHub?">
              Yes. The pull request is opened there. Your other work can come from Hugging Face,
              Kaggle or Google Colab as well.
            </Answer>
            <Answer question="Does the AI see my API key?">
              No. The server uses the key to call your provider. The agents only see the content of
              your projects.
            </Answer>
            <Answer question="Can I read the code?">
              Yes. ExoKortex is open source under the MIT licence.{" "}
              <a className="link" href={REPOSITORY}>
                Read it on GitHub
              </a>
              .
            </Answer>
          </div>
        </section>

        <section className="closing">
          <div>
            <h2>Your next commit could be the first frame.</h2>
            {start}
          </div>
          <Strip label="Empty frames">
            {Array.from({ length: 8 }, (_, index) => (
              <BlankFrame key={index} />
            ))}
          </Strip>
        </section>
      </main>

      <footer className="landing-foot">
        <Brand />
        <a className="link" href={REPOSITORY}>
          Source code on GitHub
        </a>
      </footer>
    </div>
  );
}

function Demo() {
  const [at, setAt] = useState(0);
  const [marks, setMarks] = useState<Record<string, Mark>>({});
  const example = examples[at]!;
  const mark = marks[example.name] ?? null;
  const decide = (next: Mark) => setMarks((current) => ({ ...current, [example.name]: next }));

  return (
    <section className="demo" aria-labelledby="demo-title">
      <h2 id="demo-title">Try it on three example changes</h2>
      <div className="demo-table">
        <div className="demo-film">
          <div className="strip-film">
            {examples.map((item, index) => (
              <ExampleFrame
                key={item.name}
                name={item.name}
                note={item.kind}
                mark={marks[item.name] ?? null}
                draw
                selected={index === at}
                onSelect={() => setAt(index)}
              />
            ))}
          </div>
        </div>
        <div className="demo-detail">
          <h3>{example.name}</h3>
          <p>{example.change}</p>
          <div className="cluster">
            <Button
              variant="mark"
              icon={Circle}
              aria-pressed={mark === "circle"}
              onClick={() => decide("circle")}
            >
              Approve
            </Button>
            <Button icon={X} aria-pressed={mark === "cross"} onClick={() => decide("cross")}>
              Reject
            </Button>
          </div>
          <div className="demo-result" aria-live="polite">
            {mark === "circle" ? (
              <div className="pull">
                <p className="pull-title">
                  <ArrowUpRight size={18} aria-hidden="true" />
                  Pull request on your portfolio
                </p>
                <p className="diff">
                  <span className="sr-only">Added: </span>
                  {example.name}. {example.text}
                </p>
                <p className="diff">
                  <span className="sr-only">Added: </span>
                  Built with {example.stack}
                </p>
              </div>
            ) : mark === "cross" ? (
              <p>Nothing is published. The next change to {example.name} is judged on its own.</p>
            ) : (
              <p className="muted">Approve or reject it to see what ExoKortex does next.</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function Answer({ question, children }: { question: string; children: ReactNode }) {
  return (
    <details>
      <summary>{question}</summary>
      <p>{children}</p>
    </details>
  );
}
