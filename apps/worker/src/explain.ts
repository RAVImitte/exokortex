/** Turns a stored job or model error into one sentence a person can act on. */
export function explainFailure(raw: string): string {
  const llm = raw.match(/LLM request failed with status (\d+)(?:: (.+))?/);
  if (llm) return explainModelStatus(Number(llm[1]), llm[2] ?? "");
  if (/timed? ?out|TimeoutError|aborted/i.test(raw)) {
    return "The service took too long to reply. Try again in a minute.";
  }
  if (raw.includes("Save an LLM config")) {
    return "A change was found, but no AI key is saved. Add one under AI keys.";
  }
  if (raw.includes("agent output failed validation")) {
    return "The AI model did not reply in the expected format. Try again, or use a stronger model.";
  }
  if (raw.includes("connection is missing") || raw.includes("token is missing")) {
    return "The source is no longer connected. Connect it again under Connections.";
  }
  if (raw.includes("is not configured")) {
    return "This source is not set up on the server.";
  }
  const source = raw.match(/^(GitHub|Google|Hugging Face|Kaggle)\b.*returned (\d+)/);
  if (source) return explainSourceStatus(source[1]!, Number(source[2]), raw);
  if (/subrequests|API requests by single Worker/i.test(raw)) {
    return "There are too many repositories to read in one scan. Ignore some under Repositories, then scan again.";
  }
  if (raw.includes("lock expired")) return "The scan ran for too long and was stopped.";
  return "Something unexpected stopped this scan. Try again.";
}

export function explainModelStatus(status: number, reason = ""): string {
  if (/credit balance|insufficient.{0,10}(?:credit|quota|balance)/i.test(reason)) {
    return "This AI account has no credit left. Add credit with the provider, then test the key again.";
  }
  if (/workspace/i.test(reason)) {
    return "This key is not tied to one workspace. Create a key for a single workspace and paste it here.";
  }
  if (status === 401 && /sk-ant-.*platform\.openai\.com/.test(reason)) {
    return "This is a Claude key, but it was sent to OpenAI. Edit it under AI keys, choose Claude, and paste the key again.";
  }
  if (status === 401 || status === 403) return "The AI provider rejected this key.";
  if (status === 402) return "The AI provider says this account has no credit.";
  if (status === 404) return "The AI provider does not know this model or base URL.";
  if (status === 429) return "The AI provider is rate limiting this key, or it is out of credit.";
  if (status >= 500) return "The AI provider is having problems. Try again later.";
  return reason
    ? `The AI provider refused the request: ${reason}`
    : `The AI provider refused the request (status ${status}).`;
}

function explainSourceStatus(source: string, status: number, raw: string): string {
  const repository = raw.match(/\/repos\/([^/\s]+\/[^/\s]+)\//)?.[1];
  const where = repository ? ` ${repository}` : "";
  if (status === 401 || status === 403) {
    return `${source} refused access${where ? ` to${where}` : ""}. Connect it again under Connections.`;
  }
  if (status === 404) {
    return `${source} could not find${where || " a repository"}. It may have been renamed, removed, or had its history rewritten. Ignore it under Repositories to continue.`;
  }
  if (status === 409) {
    return `${where.trim() || "A repository"} has no commits yet. Ignore it under Repositories to continue.`;
  }
  if (status === 429) return `${source} is rate limiting requests. The scan will try again.`;
  return `${source} could not be reached. The scan will try again.`;
}
