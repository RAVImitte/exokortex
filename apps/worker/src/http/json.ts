/** Stored agent output is untrusted text. Unreadable output counts as missing. */
export function parseJson(value: string | null): unknown {
  if (!value) return null;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
}
