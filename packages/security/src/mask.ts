const PREFIX = /^[A-Za-z]{2,5}[-_]/;

/** A recognisable form of a secret that cannot be used: sk-…a1b2. Short secrets show nothing. */
export function maskSecret(secret: string): string {
  const value = secret.trim();
  if (value.length < 16) return "••••";
  return `${value.match(PREFIX)?.[0] ?? ""}…${value.slice(-4)}`;
}
