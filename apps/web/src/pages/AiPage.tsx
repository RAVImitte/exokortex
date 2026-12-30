import { CircleCheck, Plus, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, messageOf } from "../api/client.js";
import type { LlmKeyRow } from "../api/types.js";
import { useDashboard } from "../hooks/useDashboard.js";
import { fullDate, relativeTime } from "../time.js";
import { Badge } from "../ui/Badge.js";
import { Button } from "../ui/Button.js";
import { ConfirmDialog } from "../ui/ConfirmDialog.js";
import { Field, Input, SecretInput } from "../ui/Field.js";
import { PageHeader } from "../ui/PageHeader.js";
import { Segmented } from "../ui/Segmented.js";
import { SkeletonRows } from "../ui/Skeleton.js";
import { useToast } from "../ui/Toast.js";

type Preset = "openai" | "claude" | "openrouter" | "groq" | "custom";

const presets: Record<Preset, { label: string; baseUrl: string; model: string }> = {
  openai: { label: "OpenAI", baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" },
  claude: {
    label: "Claude",
    baseUrl: "https://api.anthropic.com/v1",
    model: "claude-opus-5-6",
  },
  openrouter: {
    label: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    model: "openai/gpt-4o-mini",
  },
  groq: {
    label: "Groq",
    baseUrl: "https://api.groq.com/openai/v1",
    model: "openai/gpt-oss-120b",
  },
  custom: { label: "Other", baseUrl: "", model: "" },
};

function presetFor(provider: string): Preset {
  return provider in presets ? (provider as Preset) : "custom";
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

function originOf(url: string): string | null {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

function titleOf(key: LlmKeyRow): string {
  const preset = presetFor(key.provider);
  return preset === "custom" ? hostOf(key.baseUrl) : presets[preset].label;
}

interface TestResult {
  ok: boolean;
  message: string;
}

export function AiPage() {
  const [keys, setKeys] = useState<LlmKeyRow[] | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<LlmKeyRow | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [results, setResults] = useState<Record<string, TestResult>>({});
  const { refresh } = useDashboard();
  const toast = useToast();

  const load = useCallback(async () => {
    try {
      setKeys((await api<{ keys: LlmKeyRow[] }>("/api/llm-keys")).keys);
      setError("");
    } catch (err) {
      setError(messageOf(err, "Could not load your keys"));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function test(id: string) {
    setBusy(`${id}:test`);
    setResults(({ [id]: _old, ...rest }) => rest);
    let result: TestResult;
    try {
      result = await api<TestResult>(`/api/llm-keys/${id}/test`, { method: "POST" });
    } catch (err) {
      result = { ok: false, message: messageOf(err, "The test could not run") };
    }
    setResults((current) => ({ ...current, [id]: result }));
    setBusy(null);
  }

  async function use(key: LlmKeyRow) {
    setBusy(`${key.id}:use`);
    try {
      await api(`/api/llm-keys/${key.id}/activate`, { method: "POST" });
      await load();
      toast.success(`The agents now use ${titleOf(key)}, ${key.model}.`);
    } catch (err) {
      toast.error(messageOf(err, "Could not switch keys"));
    } finally {
      setBusy(null);
    }
  }

  async function remove(key: LlmKeyRow) {
    try {
      await api(`/api/llm-keys/${key.id}`, { method: "DELETE" });
      await Promise.all([load(), refresh()]);
      toast.success("Key deleted.");
    } catch (err) {
      toast.error(messageOf(err, "Could not delete the key"));
    }
  }

  async function saved(id: string) {
    setEditing(null);
    await Promise.all([load(), refresh()]);
    await test(id);
  }

  const adding = editing === "new" || keys?.length === 0;

  return (
    <>
      <PageHeader
        title="AI keys"
        description="The agents read your changes with the key marked in use. You pay the provider directly."
        actions={
          keys && !adding ? (
            <Button variant="primary" icon={Plus} onClick={() => setEditing("new")}>
              Add a key
            </Button>
          ) : null
        }
      />
      {error ? (
        <div className="notice notice-danger" role="alert">
          <p>{error}</p>
          <Button size="sm" onClick={() => void load()}>
            Try again
          </Button>
        </div>
      ) : null}
      {keys === null && !error ? <SkeletonRows count={2} height={120} /> : null}
      {keys && adding ? (
        <section className="card key-new">
          <h2>{keys.length === 0 ? "Add your first key" : "Add a key"}</h2>
          <KeyForm
            onSaved={saved}
            onCancel={keys.length === 0 ? undefined : () => setEditing(null)}
            offerActivate={keys.length > 0}
          />
        </section>
      ) : null}
      {keys && keys.length > 0 ? (
        <ul className="card rows">
          {keys.map((key) => {
            const result = results[key.id];
            return (
              <li key={key.id} className="key">
                <div className="key-head">
                  <div className="row-main">
                    <div className="cluster">
                      <h2 className="row-title">{titleOf(key)}</h2>
                      {key.active ? <Badge tone="success">In use</Badge> : null}
                    </div>
                    <p>
                      <span className="mono key-hint">{key.keyHint}</span>
                      <span className="muted">{key.model}</span>
                    </p>
                    <p className="muted">
                      Added{" "}
                      <time dateTime={key.createdAt} title={fullDate(key.createdAt)}>
                        {relativeTime(key.createdAt)}
                      </time>
                    </p>
                  </div>
                  {editing === key.id ? null : (
                    <div className="cluster">
                      {key.active ? null : (
                        <Button
                          size="sm"
                          variant="primary"
                          loading={busy === `${key.id}:use`}
                          disabled={busy !== null}
                          onClick={() => void use(key)}
                        >
                          Use this key
                        </Button>
                      )}
                      <Button
                        size="sm"
                        loading={busy === `${key.id}:test`}
                        disabled={busy !== null}
                        onClick={() => void test(key.id)}
                      >
                        Test
                      </Button>
                      <Button size="sm" onClick={() => setEditing(key.id)}>
                        Edit
                      </Button>
                      <Button size="sm" variant="danger-ghost" onClick={() => setDeleting(key)}>
                        Delete
                      </Button>
                    </div>
                  )}
                </div>
                <div role="status">
                  {result ? (
                    <p className={`test test-${result.ok ? "ok" : "bad"}`}>
                      {result.ok ? (
                        <CircleCheck size={17} aria-hidden="true" />
                      ) : (
                        <TriangleAlert size={17} aria-hidden="true" />
                      )}
                      {result.message}
                    </p>
                  ) : null}
                </div>
                {editing === key.id ? (
                  <KeyForm current={key} onSaved={saved} onCancel={() => setEditing(null)} />
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      <p className="muted footnote">
        Keys are encrypted. After you save one, only its last four characters are ever shown, and
        the agents never see it.
      </p>
      <ConfirmDialog
        open={deleting !== null}
        title="Delete this key?"
        confirmLabel="Delete key"
        onClose={() => setDeleting(null)}
        onConfirm={() => (deleting ? remove(deleting) : undefined)}
      >
        {deleting?.active
          ? keys && keys.length > 1
            ? "This key is in use. The newest key you have left takes over."
            : "This is your only key. Scans will still find changes, but the agents can't read them until you add another."
          : "You can add it again later if you still have it."}
      </ConfirmDialog>
    </>
  );
}

function KeyForm({
  current,
  offerActivate = false,
  onSaved,
  onCancel,
}: {
  current?: LlmKeyRow;
  offerActivate?: boolean;
  onSaved: (id: string) => Promise<void>;
  onCancel?: () => void;
}) {
  const [preset, setPreset] = useState<Preset>(current ? presetFor(current.provider) : "openai");
  const [baseUrl, setBaseUrl] = useState(current?.baseUrl ?? presets.openai.baseUrl);
  const [model, setModel] = useState(current?.model ?? presets.openai.model);
  const [apiKey, setApiKey] = useState("");
  const [activate, setActivate] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const moved = current !== undefined && originOf(baseUrl) !== originOf(current.baseUrl);

  function choose(next: Preset) {
    setPreset(next);
    setBaseUrl(presets[next].baseUrl);
    setModel(presets[next].model);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const body = await api<{ key: LlmKeyRow }>(
        current ? `/api/llm-keys/${current.id}` : "/api/llm-keys",
        {
          method: current ? "PATCH" : "POST",
          body: JSON.stringify({
            provider: preset,
            baseUrl,
            model,
            apiKey,
            ...(offerActivate ? { activate } : {}),
          }),
        },
      );
      await onSaved(body.key.id);
    } catch (err) {
      setError(messageOf(err, "The key was not saved"));
      setSaving(false);
    }
  }

  return (
    <form className="stack form" onSubmit={(event) => void submit(event)}>
      <Segmented
        label="Provider"
        value={preset}
        onChange={choose}
        options={(Object.keys(presets) as Preset[]).map((value) => ({
          value,
          label: presets[value].label,
        }))}
      />
      <Field
        label="API key"
        hint={
          current && !moved
            ? `Leave this blank to keep ${current.keyHint}.`
            : moved
              ? "This is a different provider address, so paste the key for it."
              : undefined
        }
      >
        {(id) => (
          <SecretInput
            id={id}
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            required={!current || moved}
          />
        )}
      </Field>
      <div className="form-row">
        <Field label="Model" hint="The model name your provider uses.">
          {(id) => (
            <Input
              id={id}
              value={model}
              onChange={(event) => setModel(event.target.value)}
              required
            />
          )}
        </Field>
        <Field label="Base URL" hint="Any API that follows the OpenAI chat format.">
          {(id) => (
            <Input
              id={id}
              type="url"
              value={baseUrl}
              onChange={(event) => {
                setBaseUrl(event.target.value);
                setPreset("custom");
              }}
              placeholder="https://"
              required
            />
          )}
        </Field>
      </div>
      {offerActivate ? (
        <label className="check">
          <input
            type="checkbox"
            checked={activate}
            onChange={(event) => setActivate(event.target.checked)}
          />
          Use this key from now on
        </label>
      ) : null}
      {error ? (
        <p className="error-text" role="alert">
          {error}
        </p>
      ) : null}
      <div className="cluster">
        <Button type="submit" variant="primary" loading={saving}>
          Save and test
        </Button>
        {onCancel ? (
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}
