import type { AgentMessage, Response, Session, Step } from "../schema";
import type { Agent } from "../transport";

// A second, tiny skill, written by hand. It has no SKILL.md behind it: it
// exists to show that the wizard route and the renderer are not tied to
// welcome emails. Different steps, same components.

const session: Session = {
  id: "fixture-demo",
  skill: { name: "demo", title: "demo skill" },
  outline: [
    { id: "kind", label: "kind" },
    { id: "confirm", label: "confirm", dependsOn: ["kind"] },
  ],
};

const kinds = [
  {
    id: "feature",
    title: "New feature",
    preview: "You asked for exports. They're here.",
    metadata: { Audience: "Active customers", Action: "Try it" },
  },
  {
    id: "pricing",
    title: "Price change",
    preview: "On March 1, the Team plan moves to $12 a seat.",
    metadata: { Audience: "Paying customers", Action: "Review plan" },
  },
  {
    id: "event",
    title: "Event",
    preview: "We're hosting a live walkthrough on Thursday.",
    metadata: { Audience: "Everyone", Action: "Save a seat" },
  },
];

const buildStep = (
  stepId: string,
  decisions: Readonly<Record<string, Response>>,
): Step | undefined => {
  switch (stepId) {
    case "kind":
      return {
        id: "kind",
        type: "choice",
        title: "What are you announcing?",
        recommended: "feature",
        options: kinds,
      };

    case "confirm": {
      const decision = decisions.kind;
      const picked =
        decision?.type === "selection"
          ? kinds.find(({ id }) => id === decision.selected[0])
          : undefined;

      return {
        id: "confirm",
        type: "approval",
        title: "Finish the demo?",
        actions: { submit: "finish" },
        summary: [
          { label: "Announcement", value: picked?.title ?? "Not chosen" },
          { label: "Audience", value: picked?.metadata.Audience ?? "Unknown" },
        ],
      };
    }
  }
};

export const createDemoAgent = (): Agent => {
  const decisions: Record<string, Response> = {};

  return (event, emit) => {
    const later = (message: AgentMessage) =>
      setTimeout(() => emit(message), 400);

    switch (event.type) {
      case "ready":
        Object.assign(decisions, event.completed);
        later({ type: "session", session });
        return;

      case "navigate": {
        const step = event.needsStep
          ? buildStep(event.stepId, decisions)
          : undefined;

        if (step) {
          later({ type: "step", step });
        }
        return;
      }

      case "submit": {
        decisions[event.stepId] = event.response;

        const step = buildStep(event.stepId, decisions);

        if (
          step?.type === "approval" &&
          event.response.type === "approval" &&
          event.response.approved
        ) {
          later({
            type: "step",
            step: {
              ...step,
              result: { status: "completed", detail: "Demo finished." },
            },
          });
        }
        return;
      }

      // nothing in this skill refines, tunes, or runs.
      default:
        return;
    }
  };
};
