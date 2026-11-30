import { anthropic } from "@ai-sdk/anthropic";
import { APICallError, type LanguageModel, LoadAPIKeyError } from "ai";

const defaultModel = "claude-sonnet-5-5";

const unauthorized = 401;

const forbidden = 403;

const isRefusal = (error: Error): boolean =>
  LoadAPIKeyError.isInstance(error) ||
  (APICallError.isInstance(error) &&
    (error.statusCode === unauthorized || error.statusCode === forbidden));

export const getAgentModel = (): LanguageModel =>
  anthropic(process.env.ANTHROPIC_MODEL || defaultModel);

export const isMissingModelAccess = (error: unknown): boolean =>
  error instanceof Error &&
  (isRefusal(error) ||
    isMissingModelAccess(error.cause) ||
    ("lastError" in error && isMissingModelAccess(error.lastError)));
