export interface LLMRequest {
  system?: string;
  user: string;
  json?: boolean;
}

export interface LLMResponse {
  text: string;
  model: string;
}

export interface LLMProvider {
  generate(request: LLMRequest): Promise<LLMResponse>;
}

export interface OpenAICompatibleConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  timeoutMs?: number;
  fetch?: typeof fetch;
}

interface ChatCompletion {
  model?: string;
  choices?: { message?: { content?: string | null } }[];
}

export class OpenAICompatibleProvider implements LLMProvider {
  constructor(private readonly config: OpenAICompatibleConfig) {}

  async generate(request: LLMRequest): Promise<LLMResponse> {
    const base = this.config.baseUrl.replace(/\/+$/, "");
    const response = await (this.config.fetch ?? fetch)(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: this.config.model,
        messages: [
          ...(request.system ? [{ role: "system", content: request.system }] : []),
          { role: "user", content: request.user },
        ],
        ...(request.json && acceptsJsonMode(base)
          ? { response_format: { type: "json_object" } }
          : {}),
      }),
      ...(this.config.timeoutMs ? { signal: AbortSignal.timeout(this.config.timeoutMs) } : {}),
    });
    if (!response.ok) {
      const reason = await failureReason(response);
      throw new Error(
        `LLM request failed with status ${response.status}${reason ? `: ${reason}` : ""}`,
      );
    }
    const data = (await response.json()) as ChatCompletion;
    return {
      text: data.choices?.[0]?.message?.content ?? "",
      model: data.model ?? this.config.model,
    };
  }
}

/** The provider's own explanation, shortened, with anything that looks like a key removed. */
async function failureReason(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: { message?: unknown } | string };
    const message = typeof body.error === "string" ? body.error : body.error?.message;
    if (typeof message !== "string") return "";
    return message
      .replace(/\b(?:sk|gsk|key)[-_][\w-]{6,}/gi, "[key]")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 240);
  } catch {
    return "";
  }
}

/** Claude's OpenAI-compatible endpoint answers json_object with a 400. The prompts already ask for JSON. */
function acceptsJsonMode(baseUrl: string): boolean {
  return new URL(baseUrl).hostname !== "api.anthropic.com";
}

export const LLM_TEST_PROMPT = "Reply with the single word pong.";

export function llmTestPassed(text: string): boolean {
  return text.trim().toLowerCase().includes("pong");
}
