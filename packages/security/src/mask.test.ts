import { describe, expect, it } from "vitest";
import { maskSecret } from "./mask.js";

describe("maskSecret", () => {
  it("keeps the provider prefix and the last four characters", () => {
    expect(maskSecret("sk-proj-abcdefghijklmnop1234")).toBe("sk-…1234");
    expect(maskSecret(" gsk_abcdefghijklmnopWXYZ ")).toBe("gsk_…WXYZ");
    expect(maskSecret("0123456789abcdef0123")).toBe("…0123");
  });

  it("reveals nothing about a short secret", () => {
    expect(maskSecret("sk-short1234")).toBe("••••");
    expect(maskSecret("")).toBe("••••");
  });
});
