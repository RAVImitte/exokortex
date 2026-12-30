import { describe, expect, it } from "vitest";
import { LLM_TEST_PROMPT, OpenAICompatibleProvider, llmTestPassed } from "./index.js";

describe("OpenAICompatibleProvider", () => {
  it("calls a chat-completions endpoint and reads the message", async () => {
    const seen: { url: string; authorization: string | null }[] = [];
    const fetchMock: typeof fetch = async (input, init) => {
      const headers = new Headers(init?.headers);
      seen.push({ url: String(input), authorization: headers.get("authorization") });
      return new Response(
        JSON.stringify({ model: "grok-test", choices: [{ message: { content: "pong" } }] }),
        { status: 200 },
      );
    };
    const provider = new OpenAICompatibleProvider({
      baseUrl: "https://api.example.test/v1/",
      apiKey: "sk-test",
      model: "grok-test",
      fetch: fetchMock,
    });
    const result = await provider.generate({ user: LLM_TEST_PROMPT });
    expect(result).toEqual({ text: "pong", model: "grok-test" });
    expect(llmTestPassed(result.text)).toBe(true);
    expect(seen[0]?.url).toBe("https://api.example.test/v1/chat/completions");
    expect(seen[0]?.authorization).toBe("Bearer sk-test");
  });

  it("asks for JSON mode except on Claude, which rejects it", async () => {
    const bodies: Record<string, unknown>[] = [];
    for (const baseUrl of ["https://api.openai.com/v1", "https://api.anthropic.com/v1/"]) {
      await new OpenAICompatibleProvider({
        baseUrl,
        apiKey: "sk-test",
        model: "m",
        fetch: async (_input, init) => {
          bodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
          return new Response(JSON.stringify({ choices: [{ message: { content: "{}" } }] }));
        },
      }).generate({ user: "Reply with JSON", json: true });
    }
    expect(bodies[0]).toMatchObject({ response_format: { type: "json_object" } });
    expect(bodies[1]).not.toHaveProperty("response_format");
  });

  it("passes on the provider's reason without any key in it", async () => {
    const provider = new OpenAICompatibleProvider({
      baseUrl: "https://api.example.test/v1",
      apiKey: "sk-test",
      model: "m",
      fetch: async () =>
        new Response(
          JSON.stringify({ error: { message: "Bad key sk-abc123456789 for\n model m" } }),
          {
            status: 400,
          },
        ),
    });
    await expect(provider.generate({ user: "hi" })).rejects.toThrow(
      "LLM request failed with status 400: Bad key [key] for model m",
    );
  });

  it("fails when the endpoint rejects the call", async () => {
    const provider = new OpenAICompatibleProvider({
      baseUrl: "https://api.example.test/v1",
      apiKey: "sk-test",
      model: "m",
      fetch: async () => new Response("no", { status: 401 }),
    });
    await expect(provider.generate({ user: "hi" })).rejects.toThrow(/401/);
  });
});
