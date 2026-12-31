# Changelog

## Unreleased

- Public site: https://exokortex.exokortex.workers.dev/
- CI checks `main` and `dev`. A push to `main` applies D1 migrations and deploys the Worker. Improvement work stays on `dev`.
- Scout, Analyst, and Curator run in the scan job. The last approval runs Portfolio Engineer and opens a pull request.
- Hugging Face, Kaggle, and Google Colab are source connections. The portfolio stays one GitHub repository.
- Approval-waiting and pull-request-opened mail when Resend is configured.
- Clerk sign-in sends the session token and stores the primary email when `AUTH_MODE=clerk`.
- Reworked dashboard: grouped sidebar with an approvals badge, mobile drawer, light and dark themes, a setup checklist on Home, provider cards on Connections, AI model presets, and Motion animations that respect reduced motion.
- AI keys: save up to 10 keys, choose which one is in use, and test, edit, or delete each one. The page shows only a hint such as `sk-…a1b2`. Migration `0005` keeps the key you already saved and marks it in use. `/api/llm-config` is replaced by `/api/llm-keys`.
- Claude is a preset under AI keys.
- Approvals show the repository, what changed, the files, and the current and proposed portfolio text.
- Scans report how far they got and give a plain reason when they fail (`GET /api/scans`).
- Repositories of a disconnected account are no longer listed or counted. Reconnecting keeps their roles and history instead of adding them twice.
- Fill portfolio from sources: the starter shows your public GitHub profile instead of a sample person, uses the language GitHub detects instead of assuming TypeScript, and reads descriptions as plain text. Only public GitHub repositories are added, private pages added earlier are removed, and a hand-built site or a page you edited is left alone.
- A failed scan retries after 30 seconds, then after a minute, instead of waiting for the hourly run. A repository that was deleted, is empty, or had its history rewritten no longer stops the rest of the scan.
- AI keys: a key from one known provider cannot be saved with another's address.
- The Google connection link only works in the browser that started it.
- Case studies no longer claim a "Solo" role or a 2026 timeframe.
- New contact sheet design for the landing page, sign-in, and dashboard. The colour editor is gone. Light, dark, and system themes stay.
- User guide, release readiness list, and feature ideas in `docs/`.

## 0.1.0

First vertical slice.

- Local Worker, D1, queue, and cron.
- Dev login, dashboard, repository roles, connections, activity, LLM key storage, and account deletion.
- GitHub App install, discovery, signed webhooks, and idempotent scans. The first scan is a baseline.
- Agent prompts and Curator JSON validation. Agents do not run.
