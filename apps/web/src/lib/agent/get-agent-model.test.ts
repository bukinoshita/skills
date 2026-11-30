import { describe, expect, it } from "bun:test";
import { isMissingModelAccess } from "./get-agent-model";

const named = (name: string, message: string, cause?: unknown): Error =>
  Object.assign(new Error(message, { cause }), { name });

describe("isMissingModelAccess", () => {
  it.each([
    [
      "the gateway refusing the request",
      named("GatewayAuthenticationError", "No authentication provided"),
    ],
    [
      "the message the sdk shows in development",
      named(
        "GatewayAuthenticationError",
        "\u001b[1m\u001b[31mUnauthenticated request to AI Gateway.\u001b[0m",
      ),
    ],
    [
      "the message the sdk shows in production",
      named(
        "GatewayError",
        "Unauthenticated. Configure AI_GATEWAY_API_KEY or use a provider module.",
      ),
    ],
    [
      "a refusal that caused another error",
      named(
        "Error",
        "the step failed",
        named("GatewayAuthenticationError", "Invalid API key"),
      ),
    ],
    [
      "a refusal that ended the retries",
      Object.assign(named("AI_RetryError", "failed after 3 attempts"), {
        lastError: named("GatewayAuthenticationError", "Invalid API key"),
      }),
    ],
  ])("finds %s", (_, error) => {
    expect(isMissingModelAccess(error)).toBe(true);
  });

  it.each([
    ["another gateway error", named("GatewayError", "Model not found")],
    ["a rate limit", named("GatewayRateLimitError", "Too many requests")],
    ["a plain error", new Error("Unauthenticated")],
    ["a value that is not an error", "GatewayAuthenticationError"],
    ["nothing", undefined],
  ])("ignores %s", (_, error) => {
    expect(isMissingModelAccess(error)).toBe(false);
  });
});
