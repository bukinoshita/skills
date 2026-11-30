import type { AgentMessage, WizardEvent } from "./schema";

// The only thing the renderer knows about where an agent lives. Messages
// arrive as `unknown` because the renderer validates everything it receives.
export type Transport = {
  readonly send: (event: WizardEvent) => void;
  readonly subscribe: (listener: (message: unknown) => void) => () => void;
};

export type Agent = (
  event: WizardEvent,
  emit: (message: AgentMessage) => void,
) => void;

// Runs an agent in the page. Fixtures use it today; a transport that talks to
// a local agent or an MCP Apps host implements the same two functions.
export const createLocalTransport = (agent: Agent): Transport => {
  const listeners = new Set<(message: unknown) => void>();

  const emit = (message: AgentMessage) => {
    for (const listener of listeners) {
      listener(message);
    }
  };

  return {
    send: (event) => agent(event, emit),
    subscribe: (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };
};
