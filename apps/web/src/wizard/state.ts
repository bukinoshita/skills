import type {
  AgentMessage,
  Response,
  Session,
  Step,
  WizardState,
} from "./schema";

export type WizardAction =
  | { readonly type: "restore"; readonly state: WizardState }
  | { readonly type: "reset" }
  | { readonly type: "message"; readonly message: AgentMessage }
  | {
      readonly type: "respond";
      readonly stepId: string;
      readonly response: Response;
    }
  | {
      readonly type: "submit";
      readonly stepId: string;
      readonly response: Response;
    }
  | {
      readonly type: "wait";
      readonly stepId: string;
      readonly reason: WizardState["waiting"][string];
    }
  | { readonly type: "navigate"; readonly stepId: string }
  | { readonly type: "dismiss" };

export const emptyState: WizardState = {
  steps: {},
  responses: {},
  completed: {},
  waiting: {},
};

const without = <Value>(
  record: Readonly<Record<string, Value>>,
  ids: Iterable<string>,
): Record<string, Value> => {
  const rest = { ...record };

  for (const id of ids) {
    delete rest[id];
  }

  return rest;
};

// Responses are plain data written by the same code paths, so key order is
// stable and comparing their JSON is enough.
const same = (a: Response, b: Response) =>
  JSON.stringify(a) === JSON.stringify(b);

// Every step generated, directly or not, from the given step's decision.
// One pass is enough because `dependsOn` only names earlier steps.
export const dependents = (
  outline: Session["outline"],
  stepId: string,
): string[] => {
  const stale = new Set([stepId]);

  for (const entry of outline) {
    if (entry.dependsOn?.some((dependency) => stale.has(dependency))) {
      stale.add(entry.id);
    }
  }

  stale.delete(stepId);

  return [...stale];
};

export const initialResponse = (step: Step): Response => {
  switch (step.type) {
    case "choice":
      return {
        type: "selection",
        selected: step.options.some(({ id }) => id === step.recommended)
          ? [step.recommended as string]
          : [],
      };
    case "preview":
    case "editor":
      return { type: "artifact", email: step.email, theme: step.theme };
    case "approval":
      return { type: "approval", approved: false };
    default:
      return { type: "values", values: {} };
  }
};

const receive = (state: WizardState, message: AgentMessage): WizardState => {
  switch (message.type) {
    case "session":
      return state.session?.id === message.session.id
        ? { ...state, session: message.session }
        : {
            ...emptyState,
            session: message.session,
            current: message.session.outline[0]?.id,
          };

    case "step": {
      const { step } = message;

      if (!state.session?.outline.some(({ id }) => id === step.id)) {
        return {
          ...state,
          error: { message: `"${step.id}" is not a step of this session.` },
        };
      }

      const draft = state.responses[step.id];
      const reason = state.waiting[step.id];
      const retuned =
        reason === "tune" &&
        draft?.type === "artifact" &&
        (step.type === "preview" || step.type === "editor");

      return {
        ...state,
        steps: { ...state.steps, [step.id]: step },
        responses: retuned
          ? {
              // the agent's artifact, under the dials as the user has them
              // now: they may have kept turning while it was being made.
              ...state.responses,
              [step.id]: {
                type: "artifact",
                email: step.email,
                theme: step.theme,
                dials: draft.dials,
              },
            }
          : reason
            ? // a step the agent makes again replaces what was typed into it.
              without(state.responses, [step.id])
            : state.responses,
        waiting: without(state.waiting, [step.id]),
        error: undefined,
      };
    }

    case "progress": {
      const step = state.steps[message.stepId];

      if (step?.type !== "checklist") {
        return state;
      }

      return {
        ...state,
        steps: {
          ...state.steps,
          [step.id]: {
            ...step,
            items: step.items.map((item) =>
              item.id === message.itemId
                ? {
                    ...item,
                    status: message.status,
                    detail: message.detail ?? item.detail,
                  }
                : item,
            ),
          },
        },
        waiting: without(state.waiting, [step.id]),
      };
    }

    case "error":
      return {
        ...state,
        waiting: message.stepId
          ? without(state.waiting, [message.stepId])
          : state.waiting,
        error: { stepId: message.stepId, message: message.message },
      };
  }
};

export const reduce = (
  state: WizardState,
  action: WizardAction,
): WizardState => {
  switch (action.type) {
    case "restore":
      // nothing is in flight after a reload, so nothing may claim to be.
      return {
        ...action.state,
        steps: Object.fromEntries(
          Object.entries(action.state.steps).map(([id, step]) => [
            id,
            step.type === "checklist"
              ? {
                  ...step,
                  items: step.items.map((item) =>
                    item.status === "in_progress"
                      ? { ...item, status: "pending" as const }
                      : item,
                  ),
                }
              : step,
          ]),
        ),
        waiting: {},
        error: undefined,
      };

    case "reset":
      return emptyState;

    case "message":
      return receive(state, action.message);

    case "respond":
      return {
        ...state,
        responses: { ...state.responses, [action.stepId]: action.response },
      };

    case "submit": {
      const { stepId, response } = action;
      const outline = state.session?.outline ?? [];
      const responses = { ...state.responses, [stepId]: response };

      // a rejection is recorded, but the step is not done.
      if (response.type === "approval" && !response.approved) {
        return { ...state, responses };
      }

      const previous = state.completed[stepId];
      const stale =
        previous && !same(previous, response)
          ? dependents(outline, stepId)
          : [];
      const index = outline.findIndex(({ id }) => id === stepId);

      return {
        ...state,
        current: outline[index + 1]?.id ?? stepId,
        steps: without(state.steps, stale),
        responses: without(responses, stale),
        completed: { ...without(state.completed, stale), [stepId]: response },
        waiting: without(state.waiting, stale),
        error: undefined,
      };
    }

    case "wait":
      return {
        ...state,
        waiting: { ...state.waiting, [action.stepId]: action.reason },
        error: undefined,
      };

    case "navigate":
      return { ...state, current: action.stepId, error: undefined };

    case "dismiss":
      return { ...state, error: undefined };
  }
};
