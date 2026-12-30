import { useEffect, useState, type FormEvent } from "react";
import { api, messageOf } from "../api/client.js";
import type { ConnectionRow } from "../api/types.js";
import { Badge } from "../ui/Badge.js";
import { Button } from "../ui/Button.js";
import { ConfirmDialog } from "../ui/ConfirmDialog.js";
import { Field, SecretInput } from "../ui/Field.js";
import { PageHeader } from "../ui/PageHeader.js";
import { SkeletonRows } from "../ui/Skeleton.js";
import { useToast } from "../ui/Toast.js";
import { providers, useConnectedToast } from "../ui/providers.js";

type TokenProvider = "huggingface" | "kaggle";

const tokenForms: Record<TokenProvider, { label: string; placeholder: string; hint: string }> = {
  huggingface: {
    label: "Read token",
    placeholder: "hf_...",
    hint: "Create a read token in your Hugging Face settings. It is encrypted and never shown again.",
  },
  kaggle: {
    label: "API token",
    placeholder: "KGAT_...",
    hint: "Create an API token in your Kaggle settings. It is encrypted and never shown again.",
  },
};

const order = ["github", "google", "huggingface", "kaggle"] as const;

export function ConnectionsPage() {
  const [rows, setRows] = useState<ConnectionRow[] | null>(null);
  const [disconnecting, setDisconnecting] = useState<ConnectionRow | null>(null);
  const toast = useToast();
  useConnectedToast();

  async function load() {
    const body = await api<{ connections: ConnectionRow[] }>("/api/connections");
    setRows(body.connections);
  }

  useEffect(() => {
    load().catch((err: unknown) => {
      setRows([]);
      toast.error(messageOf(err, "Failed to load connections"));
    });
  }, [toast]);

  async function disconnect(row: ConnectionRow) {
    try {
      await api(`/api/connections/${row.id}`, { method: "DELETE" });
      setRows(
        (current) =>
          current?.map((item) => (item.id === row.id ? { ...item, status: "revoked" } : item)) ??
          null,
      );
      toast.success(`${providers[row.provider]?.label ?? row.provider} disconnected.`);
    } catch (err) {
      toast.error(messageOf(err, "Could not disconnect"));
    }
  }

  return (
    <section>
      <PageHeader
        title="Connections"
        description="The places ExoKortex looks for your work. It reads only what you allow."
      />
      {rows === null ? (
        <SkeletonRows count={4} height={104} />
      ) : (
        <ul className="card rows">
          {order.map((key) => (
            <Provider
              key={key}
              provider={key}
              accounts={rows.filter((row) => row.provider === key && row.status === "active")}
              onConnected={load}
              onDisconnect={setDisconnecting}
            />
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={disconnecting !== null}
        title={`Disconnect ${disconnecting ? (providers[disconnecting.provider]?.label ?? disconnecting.provider) : ""}?`}
        confirmLabel="Disconnect"
        onClose={() => setDisconnecting(null)}
        onConfirm={() => (disconnecting ? disconnect(disconnecting) : undefined)}
      >
        ExoKortex deletes the saved sign-in and stops scanning these repositories. Your past changes
        and projects stay.
      </ConfirmDialog>
    </section>
  );
}

function Provider({
  provider,
  accounts,
  onConnected,
  onDisconnect,
}: {
  provider: (typeof order)[number];
  accounts: ConnectionRow[];
  onConnected: () => Promise<void>;
  onDisconnect: (row: ConnectionRow) => void;
}) {
  const meta = providers[provider]!;
  const Icon = meta.icon;
  const connected = accounts.length > 0;
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const toast = useToast();

  async function startInstall() {
    setLeaving(true);
    try {
      const body = await api<{ url: string }>(`/api/${provider}/install`, {
        headers: { Accept: "application/json" },
      });
      window.location.assign(body.url);
    } catch (err) {
      toast.error(messageOf(err, "Could not start the connection"));
      setLeaving(false);
    }
  }

  const redirects = provider === "github" || provider === "google";

  return (
    <li className="provider">
      <div className="provider-head">
        <Icon size={24} aria-hidden="true" />
        <div className="row-main">
          <div className="cluster">
            <h2 className="row-title">{meta.label}</h2>
            {connected ? <Badge tone="success">Connected</Badge> : null}
          </div>
          <p className="muted">{meta.description}</p>
        </div>
        <Button
          variant={connected || open ? "secondary" : "primary"}
          loading={leaving}
          aria-expanded={redirects ? undefined : open}
          onClick={() => (redirects ? void startInstall() : setOpen((current) => !current))}
        >
          {open ? "Cancel" : connected ? "Add another" : "Connect"}
          <span className="sr-only"> {meta.label}</span>
        </Button>
      </div>
      {connected ? (
        <ul className="accounts">
          {accounts.map((row) => {
            const name =
              row.externalUserId ??
              (row.externalInstallationId
                ? `Installation ${row.externalInstallationId}`
                : "Account");
            return (
              <li key={row.id}>
                <span>{name}</span>
                <Button size="sm" variant="danger-ghost" onClick={() => onDisconnect(row)}>
                  Disconnect<span className="sr-only"> {name}</span>
                </Button>
              </li>
            );
          })}
        </ul>
      ) : null}
      {open && !redirects ? (
        <TokenForm
          provider={provider}
          onDone={async () => {
            setOpen(false);
            await onConnected();
          }}
        />
      ) : null}
    </li>
  );
}

function TokenForm({ provider, onDone }: { provider: TokenProvider; onDone: () => Promise<void> }) {
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();
  const form = tokenForms[provider];

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = await api<{ username: string; repositories: number }>(
        `/api/${provider}/connect`,
        { method: "POST", body: JSON.stringify({ token }) },
      );
      setToken("");
      toast.success(`Connected ${body.username}. ${body.repositories} repositories stored.`);
      await onDone();
    } catch (err) {
      setError(messageOf(err, "Connection failed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="stack form" onSubmit={(event) => void submit(event)}>
      <Field label={form.label} hint={form.hint} error={error || undefined}>
        {(id) => (
          <SecretInput
            id={id}
            value={token}
            onChange={(event) => setToken(event.target.value)}
            placeholder={form.placeholder}
            autoFocus
          />
        )}
      </Field>
      <div>
        <Button type="submit" variant="primary" loading={busy} disabled={!token.trim()}>
          Connect
        </Button>
      </div>
    </form>
  );
}
