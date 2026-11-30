import { createGateway, type LanguageModel } from "ai";

const defaultModel = "anthropic/claude-sonnet-5.5";

const isRefusal = ({ name, message }: Error): boolean =>
  name === "GatewayAuthenticationError" ||
  (name === "GatewayError" && /unauthenticated/i.test(message));

export const getAgentModel = (): LanguageModel => {
  const { AI_GATEWAY_MODEL: model, AI_GATEWAY_URL: baseURL } = process.env;

  return baseURL
    ? createGateway({ baseURL })(model || defaultModel)
    : model || defaultModel;
};

export const isMissingModelAccess = (error: unknown): boolean =>
  error instanceof Error &&
  (isRefusal(error) ||
    isMissingModelAccess(error.cause) ||
    ("lastError" in error && isMissingModelAccess(error.lastError)));
