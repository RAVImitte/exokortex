# Security

User credentials are never provided directly to LLM agents.

## Tenant isolation

**Implemented.** Queries take `userId` and bind it in SQL. A webhook only enqueues a scan when the installation’s connection and the repository row belong to the same user.

## Credential encryption

**Implemented.** `ENCRYPTION_KEY` is 32 bytes, base64, and lives in a Worker secret or local `.dev.vars`. AES-GCM ciphertext includes a version prefix. GitHub installation tokens and Google access tokens are minted per request and are not stored. Hugging Face tokens, Kaggle tokens, and the Google refresh token are encrypted on connect and omitted from the connections API.

## GitHub permissions

**Implemented** as the App you create. Metadata is Read. Contents and Pull requests are Write so the Engineer can open a pull request. Actions stays Read. Setup steps are in [github.md](../integrations/github.md).

Webhook bodies are checked with HMAC-SHA256 (`X-Hub-Signature-256`) before JSON is trusted. A missing or wrong signature is 401.

## LLM keys

**Implemented.** A user can save up to 10 keys, and one is active. Each key is encrypted on write. The API returns only a masked form: a short provider prefix and the last 4 characters, such as `sk-…a1b2`. Keys shorter than 16 characters show nothing. The test endpoint decrypts the key inside the Worker, calls the saved base URL, and returns `{ ok, model, message }`. Moving a saved key to a different host requires pasting the key again, so a stored key cannot be redirected to another server.

## Sessions

**Implemented.** Dev cookies are HttpOnly, `SameSite=Lax`, and HMAC-signed. The GitHub and Google connect `state` is the same seal, bound to the database user id and to the browser with an HttpOnly cookie, and expires in 15 minutes. Clerk verification is **Implemented** when `AUTH_MODE=clerk`: the browser sends the session token, and `APP_BASE_URL` is the authorized origin.

`SameSite=Lax` is the CSRF control for cookie-authenticated browser calls. There is no separate CSRF token. **Planned:** rate limiting. It is not in this slice.

## Audit, disconnect, deletion

**Implemented.** Workflow transitions write `audit_events`. Disconnect clears the connection ciphertext and marks it revoked. Its repositories are hidden, and they move to the new connection if the same account is connected again. Delete account removes the user row and, by foreign key, the rows that belong to that user.

## MCP and tools

**Not implemented.** When agents gain tools, those tools will not receive the encryption key, the GitHub private key, installation tokens, or the LLM key. The orchestrator will attach credentials itself for the calls it makes.
