import { useState, type FormEvent, type ReactNode } from "react";
import { api, messageOf } from "../api/client.js";
import type { Me } from "../api/types.js";
import { Brand } from "../layout/Brand.js";
import { Button } from "../ui/Button.js";
import { Field, Input } from "../ui/Field.js";
import { Strip } from "../ui/Film.js";
import { ExampleFrame } from "./LandingPage.js";

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth">
      <header>
        <Brand />
      </header>
      <main>{children}</main>
      <div aria-hidden="true" inert>
        <Strip label="Example changes">
          <ExampleFrame name="trail-mapper" />
          <ExampleFrame name="tide-tables" mark="circle" />
          <ExampleFrame name="bird-call-model" />
          <ExampleFrame name="chess-clock" />
          <ExampleFrame name="dotfiles" mark="cross" />
          <ExampleFrame name="rainfall-notebook" />
          <ExampleFrame name="pocket-ledger" />
        </Strip>
      </div>
    </div>
  );
}

export function LoginPage({ onDone }: { onDone: (me: Me) => void }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      onDone(await api<Me>("/api/dev/login", { method: "POST", body: JSON.stringify({ email }) }));
    } catch (err) {
      setError(messageOf(err, "Could not sign in"));
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <form className="card stack auth-form" onSubmit={(event) => void submit(event)}>
        <h1>Sign in</h1>
        <Field
          label="Email"
          error={error || undefined}
          hint="Any email works here. This sign-in exists only in local development."
        >
          {(id) => (
            <Input
              id={id}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              type="email"
              autoComplete="email"
              autoFocus
              required
            />
          )}
        </Field>
        <Button type="submit" variant="primary" block loading={busy}>
          Continue
        </Button>
      </form>
    </AuthLayout>
  );
}
