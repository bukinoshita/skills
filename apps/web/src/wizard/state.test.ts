import { describe, expect, it } from "bun:test";
import type { AgentMessage, Response, Step, WizardState } from "./schema";
import { emptyState, reduce } from "./state";

const outline = [
  { id: "understand", label: "understand" },
  { id: "content", label: "content", dependsOn: ["understand"] },
  { id: "visual", label: "visual", dependsOn: ["content"] },
  { id: "compose", label: "compose", dependsOn: ["content", "visual"] },
];

const choice = (id: string): Step => ({
  id,
  type: "choice",
  title: id,
  options: [
    { id: "a", title: "a" },
    { id: "b", title: "b" },
  ],
});

const select = (id: string): Response => ({ type: "selection", selected: [id] });

const receive = (state: WizardState, message: AgentMessage) =>
  reduce(state, { type: "message", message });

const submit = (state: WizardState, stepId: string, response: Response) =>
  reduce(state, { type: "submit", stepId, response });

const completeEveryStep = () => {
  const session = { id: "s1", skill: { name: "test", title: "test" }, outline };

  return outline.reduce(
    (state, { id }) =>
      submit(receive(state, { type: "step", step: choice(id) }), id, select("a")),
    receive(emptyState, { type: "session", session }),
  );
};

describe("reduce", () => {
  it("starts a session on its first step", () => {
    expect(completeEveryStep().session?.id).toBe("s1");
    expect(
      receive(emptyState, {
        type: "session",
        session: { id: "s1", skill: { name: "t", title: "t" }, outline },
      }).current,
    ).toBe("understand");
  });

  it("moves to the next step on submit and stays on the last one", () => {
    expect(completeEveryStep().current).toBe("compose");
  });

  it("drops only what depends on a decision that changed", () => {
    const state = submit(completeEveryStep(), "content", select("b"));

    expect(Object.keys(state.steps)).toEqual(["understand", "content"]);
    expect(Object.keys(state.completed)).toEqual(["understand", "content"]);
    expect(state.completed.content).toEqual(select("b"));
    expect(state.current).toBe("visual");
  });

  it("keeps everything when a decision is submitted unchanged", () => {
    const state = submit(completeEveryStep(), "content", select("a"));

    expect(Object.keys(state.steps)).toEqual(outline.map(({ id }) => id));
    expect(Object.keys(state.completed)).toEqual(outline.map(({ id }) => id));
  });

  it("records a rejection without completing the step", () => {
    const state = submit(completeEveryStep(), "visual", {
      type: "approval",
      approved: false,
    });

    expect(state.completed.visual).toEqual(select("a"));
    expect(state.responses.visual).toEqual({ type: "approval", approved: false });
    expect(state.current).toBe("compose");
  });

  it("replaces work in progress when a step it was waiting on arrives", () => {
    const working = reduce(completeEveryStep(), {
      type: "respond",
      stepId: "visual",
      response: select("b"),
    });
    const waiting = reduce(working, {
      type: "wait",
      stepId: "visual",
      reason: "run",
    });
    const revised = receive(waiting, { type: "step", step: choice("visual") });

    expect(revised.responses.visual).toBeUndefined();
    expect(revised.waiting.visual).toBeUndefined();
  });

  it("keeps the user's dials when a tuned step arrives", () => {
    const theme = {
      brand: "Acme",
      font: "sans",
      headingFont: "sans",
      background: "#ffffff",
      surface: "#ffffff",
      text: "#111111",
      muted: "#777777",
      accent: "#c8451f",
      onAccent: "#ffffff",
      align: "left",
      header: "none",
      button: "solid",
      radius: 6,
      spacing: 36,
      fontSize: 16,
    } as const;
    const email = (subject: string) => ({
      from: { name: "Ana", email: "ana@acme.com" },
      subject,
      previewText: "",
      blocks: [],
      footer: "",
    });
    const preview = (subject: string): Step => ({
      id: "visual",
      type: "preview",
      title: "visual",
      email: email(subject),
      theme,
    });
    const drafted = reduce(
      receive(completeEveryStep(), { type: "step", step: preview("old") }),
      {
        type: "respond",
        stepId: "visual",
        response: {
          type: "artifact",
          email: email("old"),
          theme,
          dials: { voice: { x: 0.1, y: 0.9 } },
        },
      },
    );
    const tuned = receive(
      reduce(drafted, { type: "wait", stepId: "visual", reason: "tune" }),
      { type: "step", step: preview("new") },
    );

    expect(tuned.responses.visual).toEqual({
      type: "artifact",
      email: email("new"),
      theme,
      dials: { voice: { x: 0.1, y: 0.9 } },
    });
    expect(tuned.waiting.visual).toBeUndefined();
  });

  it("refuses a step that is not in the outline", () => {
    const state = receive(completeEveryStep(), {
      type: "step",
      step: choice("surprise"),
    });

    expect(state.steps.surprise).toBeUndefined();
    expect(state.error?.message).toContain("surprise");
  });

  it("updates one checklist item from a progress message", () => {
    const checklist: Step = {
      id: "compose",
      type: "checklist",
      title: "deploy",
      items: [
        { id: "template", title: "template", status: "pending" },
        { id: "topic", title: "topic", status: "pending" },
      ],
    };
    const state = receive(
      receive(completeEveryStep(), { type: "step", step: checklist }),
      {
        type: "progress",
        stepId: "compose",
        itemId: "topic",
        status: "failed",
        detail: "no access",
      },
    );
    const step = state.steps.compose;

    expect(step?.type === "checklist" && step.items).toEqual([
      { id: "template", title: "template", status: "pending" },
      { id: "topic", title: "topic", status: "failed", detail: "no access" },
    ]);
  });
});

describe("restore", () => {
  it("does not resume a run that was interrupted by a reload", () => {
    const state = reduce(emptyState, {
      type: "restore",
      state: {
        ...emptyState,
        waiting: { deploy: "run" },
        steps: {
          deploy: {
            id: "deploy",
            type: "checklist",
            title: "deploy",
            items: [
              { id: "template", title: "template", status: "completed" },
              { id: "topic", title: "topic", status: "in_progress" },
            ],
          },
        },
      },
    });
    const step = state.steps.deploy;

    expect(state.waiting).toEqual({});
    expect(
      step?.type === "checklist" && step.items.map(({ status }) => status),
    ).toEqual(["completed", "pending"]);
  });
});
