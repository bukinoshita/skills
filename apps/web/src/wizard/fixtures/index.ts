import type { z } from "zod";
import type { Agent } from "../transport";
import { createDemoAgent } from "./demo";
import { createWelcomeEmailAgent } from "./welcome-email";
import { welcomeEmailSlots } from "./welcome-email.content";

// What the server read from the connected repository for a slot that asks.
export type Reading = {
  readonly paths: readonly string[];
  readonly files: ReadonlyArray<{
    readonly path: string;
    readonly text: string;
  }>;
};

// One piece of content a flow asks a model for.
export type ContentSlot = {
  readonly input: z.ZodType;
  readonly output: z.ZodType;
  // the slot needs the repository read first. its input names it, as
  // `repository`, and the server does the reading.
  readonly reads?: "repository";
  // the instruction for the model. it validates its own input.
  readonly prompt: (input: unknown, reading?: Reading) => string;
};

export type Generated =
  | { readonly status: "generated"; readonly content: unknown }
  // something the slot needs is not set up. `why` says what, and the flow
  // falls back to its sample content.
  | { readonly status: "unavailable"; readonly why: string }
  | { readonly status: "failed"; readonly error: string };

export type AgentContext = {
  // the repository connected before the wizard opened, as owner/name.
  readonly repository: string | undefined;
  // asks a model to fill one of the skill's content slots.
  readonly generate: (slot: string, input: unknown) => Promise<Generated>;
};

// The agent for each skill that has a wizard, by skill name.
export const fixtureAgents: Readonly<
  Record<string, (context: AgentContext) => Agent>
> = {
  "welcome-emails": createWelcomeEmailAgent,
  demo: createDemoAgent,
};

// The content each skill's flow may ask for, by skill name and slot.
export const contentSlots: Readonly<
  Record<string, Readonly<Record<string, ContentSlot>>>
> = {
  "welcome-emails": welcomeEmailSlots,
};
