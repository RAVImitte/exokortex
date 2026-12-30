# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two confirmed audiences:

- Developers who are job hunting. They have many repositories and a portfolio that is out of date when a recruiter opens it.
- Any developer or ML builder with work on GitHub, Hugging Face, Kaggle, or Google Colab who wants a portfolio that keeps itself current.

Their job in the app is short and occasional: check what changed, decide whether it belongs on the portfolio, and merge the pull request.

## Product Purpose

ExoKortex watches the places a person's work lives, explains what changed in plain words, and asks before anything new goes on their portfolio. On approval it opens a pull request on their portfolio repository. Success is a portfolio that matches the work, with little effort and no surprises.

## Positioning

It works on the portfolio repository the person already owns, through a normal pull request on the branch their site deploys from. It never merges and never deploys. The person brings their own AI key and pays the provider directly.

## Operating Context

- Setup: connect a source, save an AI key, mark a portfolio repository, run the first scan.
- The first scan only records a baseline. Later scans find changes.
- Scheduled scans run weekly, every 2 weeks, or monthly. A GitHub push can trigger one sooner.
- Four agents run in order: Scout, Analyst, Curator, Engineer.
- Approvals wait for the person. Approving the last waiting item in a scan opens the pull request.

## Capabilities and Constraints

- Sources: GitHub repositories, Hugging Face models, datasets and spaces, Kaggle datasets and notebooks, Google Colab notebooks.
- The portfolio repository must be on GitHub.
- Any OpenAI-compatible API works, with presets for OpenAI, Claude, OpenRouter, and Groq.
- Saved keys are encrypted. The full key is never shown again; only a masked form may be displayed.
- Limits: 100 repositories and 200 portfolio projects per user.
- Email is sent only when the server has mail configured.
- Terms used in the product: source, portfolio, excluded, change, approval, scan, Scout, Analyst, Curator, Engineer.

## Brand Commitments

- Name: ExoKortex.
- Light, dark, and system themes stay. The user-editable colour palette is removed by decision of the owner.

## Evidence on Hand

- No testimonials, user counts, press, or benchmarks exist. Do not invent any.
- The code is open source under the MIT licence at https://github.com/RAVImitte/exokortex.
- Any project shown on the landing page is an example and must be labelled as one.

## Product Principles

1. Always show the next step.
2. Show enough evidence to decide: which repository, what changed, and what will be published.
3. Make background work visible, including when it fails, with a plain reason and a way forward.
4. Nothing is published without the person.

## Accessibility & Inclusion

Keyboard access throughout, visible focus, reduced motion respected, and text contrast of at least 4.5:1 in both themes.
