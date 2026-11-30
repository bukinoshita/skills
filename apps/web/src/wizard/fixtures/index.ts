import type { Agent } from "../transport";
import { createDemoAgent } from "./demo";
import { createWelcomeEmailAgent } from "./welcome-email";

export type AgentContext = {
  // the repository connected before the wizard opened, as owner/name.
  readonly repository: string | undefined;
};

// The scripted agent for each skill that has one, by skill name. A skill
// missing from here has no wizard yet.
export const fixtureAgents: Readonly<
  Record<string, (context: AgentContext) => Agent>
> = {
  "welcome-emails": createWelcomeEmailAgent,
  demo: createDemoAgent,
};
