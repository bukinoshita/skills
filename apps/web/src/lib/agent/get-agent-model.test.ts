import { afterEach, describe, expect, it } from "bun:test";
import { APICallError, LoadAPIKeyError, RetryError } from "ai";
import { getAgentModel, isMissingModelAccess } from "./get-agent-model";

const model = process.env.ANTHROPIC_MODEL;

const missingKey = new LoadAPIKeyError({
  message: "Anthropic API key is missing.",
});

const answer = (statusCode: number | undefined, message: string) =>
  new APICallError({
    message,
    url: "https://api.anthropic.com/v1/messages",
    requestBodyValues: {},
    statusCode,
  });

const rejectedKey = answer(401, "invalid x-api-key");

describe("getAgentModel", () => {
  afterEach(() => {
    process.env.ANTHROPIC_MODEL = model ?? "";
  });

  it("asks anthropic for claude sonnet", () => {
    process.env.ANTHROPIC_MODEL = "";

    expect(getAgentModel()).toMatchObject({
      provider: "anthropic.messages",
      modelId: "claude-sonnet-5-5",
    });
  });

  it("asks for the model that is set", () => {
    process.env.ANTHROPIC_MODEL = "claude-haiku-5-5";

    expect(getAgentModel()).toMatchObject({ modelId: "claude-haiku-5-5" });
  });
});

describe("isMissingModelAccess", () => {
  it.each([
    ["a key that is not set", missingKey],
    ["a key that anthropic rejects", rejectedKey],
    [
      "a key that cannot use the model",
      answer(403, "Your API key does not have permission to use this model."),
    ],
    [
      "a refusal that caused another error",
      new Error("the step failed", { cause: rejectedKey }),
    ],
    [
      "a refusal that ended the retries",
      new RetryError({
        message: "failed after 3 attempts",
        reason: "maxRetriesExceeded",
        errors: [answer(529, "Overloaded"), rejectedKey],
      }),
    ],
  ])("finds %s", (_, error) => {
    expect(isMissingModelAccess(error)).toBe(true);
  });

  it.each([
    ["a model that does not exist", answer(404, "model: claude-sonnet")],
    ["a rate limit", answer(429, "Too many requests")],
    ["an api that is overloaded", answer(529, "Overloaded")],
    ["a request that got no answer", answer(undefined, "fetch failed")],
    ["a plain error", new Error("invalid x-api-key")],
    ["a value that is not an error", "AI_LoadAPIKeyError"],
    ["nothing", undefined],
  ])("ignores %s", (_, error) => {
    expect(isMissingModelAccess(error)).toBe(false);
  });
});
