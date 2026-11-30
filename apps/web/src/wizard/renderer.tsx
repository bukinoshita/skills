"use client";

import {
  type FormEvent,
  useEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import { z } from "zod";
import { Approval } from "./components/approval";
import { Checklist } from "./components/checklist";
import { Choice } from "./components/choice";
import { Editor } from "./components/editor";
import { Preview } from "./components/preview";
import { Review } from "./components/review";
import {
  agentMessageSchema,
  type Response,
  type Step,
  type WizardState,
  wizardStateSchema,
} from "./schema";
import type { Draft } from "./dials";
import { emptyState, initialResponse, reduce } from "./state";
import type { Transport } from "./transport";
import styles from "./wizard.module.css";

type WizardProps = {
  readonly transport: Transport;
  // where this wizard's session is saved in the browser. two wizards with
  // the same name would resume each other's work.
  readonly name: string;
};

type StepBodyProps = {
  readonly step: Step;
  readonly response: Response;
  readonly decided: boolean;
  readonly onRespond: (response: Response) => void;
  readonly onTune: (response: Response) => void;
  readonly onSubmit: (response: Response) => void;
};

type Primary = {
  readonly label: string;
  readonly disabled: boolean;
  readonly onClick: () => void;
};

const load = (key: string): WizardState | undefined => {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null");
    const parsed = wizardStateSchema.safeParse(saved);

    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
};

const save = (key: string, state: WizardState | undefined) => {
  try {
    if (state) {
      localStorage.setItem(key, JSON.stringify(state));
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // storage is full or blocked: the session still works, it just won't resume.
  }
};

const focusOnceShown = (element: HTMLElement | null) => {
  element?.focus();
};

// The one place a step type meets its component. A response of the wrong
// shape for the step falls back to that component's empty state.
const StepBody = ({
  step,
  response,
  decided,
  onRespond,
  onTune,
  onSubmit,
}: StepBodyProps) => {
  const values = response.type === "values" ? response.values : {};
  const selected = response.type === "selection" ? response.selected : [];
  const respondValues = (next: Record<string, string>) =>
    onRespond({ type: "values", values: next });

  // A dial only the agent can interpret asks for the artifact again.
  const redraft = (draft: Draft, regenerate: boolean) => {
    const next: Response = {
      type: "artifact",
      email: draft.email,
      theme: draft.theme,
      // untouched dials are left out, so a response only changes when the
      // user changes something.
      dials: Object.keys(draft.dials).length > 0 ? draft.dials : undefined,
    };

    (regenerate ? onTune : onRespond)(next);
  };

  switch (step.type) {
    case "review":
      return <Review step={step} values={values} onChange={respondValues} />;
    case "choice":
      return (
        <Choice
          step={step}
          selected={selected}
          onChange={(next) => onRespond({ type: "selection", selected: next })}
        />
      );
    case "preview":
    case "editor": {
      const draft: Draft =
        response.type === "artifact"
          ? { ...response, dials: response.dials ?? {} }
          : { email: step.email, theme: step.theme, dials: {} };

      return step.type === "preview" ? (
        <Preview step={step} draft={draft} onChange={redraft} />
      ) : (
        <Editor step={step} draft={draft} onChange={redraft} />
      );
    }
    case "checklist":
      return <Checklist step={step} values={values} onChange={respondValues} />;
    case "approval":
      return (
        <Approval
          step={step}
          approved={
            decided && response.type === "approval"
              ? response.approved
              : undefined
          }
          onDecide={(approved) => onSubmit({ type: "approval", approved })}
        />
      );
  }
};

export const Wizard = ({ transport, name }: WizardProps) => {
  const storageKey = `skills.wizard/${name}`;
  const [state, dispatch] = useReducer(reduce, emptyState);
  const [restored, setRestored] = useState(false);
  const { session, current } = state;
  const step = current ? state.steps[current] : undefined;
  const reason = current ? state.waiting[current] : undefined;
  // a tune keeps the controls live; anything else holds the step.
  const waiting = reason === "revise";
  const tuning = reason === "tune";
  const tuneTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const saved = load(storageKey);

    if (saved) {
      dispatch({ type: "restore", state: saved });
    }

    setRestored(true);

    const unsubscribe = transport.subscribe((received) => {
      const parsed = agentMessageSchema.safeParse(received);

      dispatch({
        type: "message",
        message: parsed.success
          ? parsed.data
          : {
              type: "error",
              message: `the agent sent something the wizard could not read.\n${z.prettifyError(parsed.error)}`,
            },
      });
    });

    transport.send({
      type: "ready",
      sessionId: saved?.session?.id,
      completed: saved?.completed ?? {},
    });

    return unsubscribe;
  }, [transport, storageKey]);

  useEffect(() => {
    if (restored && state.session) {
      save(storageKey, state);
    }
  }, [restored, state, storageKey]);

  // Tells the agent where the user is, and asks for the step when it is
  // missing: on first arrival, or after an earlier decision invalidated it.
  const sessionId = session?.id;
  const needsStep = !step;

  useEffect(() => {
    if (sessionId && current) {
      transport.send({ type: "navigate", stepId: current, needsStep });
    }
  }, [transport, sessionId, current, needsStep]);

  if (!session || !current) {
    return (
      <div className={styles.wizard}>
        <main className={styles.main}>
          <p role="status" className={styles.loading}>
            waiting for an agent to start a session.
          </p>
        </main>
      </div>
    );
  }

  const index = session.outline.findIndex(({ id }) => id === current);
  const entry = session.outline[index];
  const previous = session.outline[index - 1];
  const stored = state.responses[current];
  const response = stored ?? (step ? initialResponse(step) : undefined);
  const error =
    state.error && (state.error.stepId ?? current) === current
      ? state.error
      : undefined;

  const navigate = (stepId: string) => dispatch({ type: "navigate", stepId });

  const submit = (submitted: Response) => {
    dispatch({ type: "submit", stepId: current, response: submitted });
    transport.send({ type: "submit", stepId: current, response: submitted });
  };

  // Dials move many times a second; the agent hears about it once they rest.
  const tune = (draft: Response) => {
    dispatch({ type: "respond", stepId: current, response: draft });
    clearTimeout(tuneTimer.current);
    tuneTimer.current = setTimeout(() => {
      dispatch({ type: "wait", stepId: current, reason: "tune" });
      transport.send({ type: "tune", stepId: current, response: draft });
    }, 200);
  };

  const refine = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const field = event.currentTarget.elements.namedItem("instructions");
    const instructions = field instanceof HTMLInputElement ? field.value : "";

    if (!instructions.trim()) {
      return;
    }

    dispatch({ type: "wait", stepId: current, reason: "revise" });
    transport.send({ type: "refine", stepId: current, instructions });
    event.currentTarget.reset();
  };

  const startOver = () => {
    save(storageKey, undefined);
    dispatch({ type: "reset" });
    transport.send({ type: "ready", completed: {} });
  };

  const primary = ((): Primary | undefined => {
    if (!step || !response || step.type === "approval") {
      return undefined;
    }

    const label = step.actions?.submit ?? "continue";

    if (step.type === "checklist") {
      const done = step.items.every(({ status }) => status === "completed");
      const running =
        waiting || step.items.some(({ status }) => status === "in_progress");
      const values = response.type === "values" ? response.values : {};

      if (done) {
        return {
          label: "continue",
          disabled: false,
          onClick: () => submit(response),
        };
      }

      return {
        label: running ? "running" : label,
        disabled: running,
        onClick: () => {
          dispatch({ type: "wait", stepId: current, reason: "revise" });
          transport.send({ type: "run", stepId: current, values });
        },
      };
    }

    return {
      label,
      disabled:
        waiting ||
        tuning ||
        (response.type === "selection" && response.selected.length === 0),
      onClick: () => submit(response),
    };
  })();

  return (
    <div className={styles.wizard}>
      <header className={styles.header}>
        <p className={styles.skill}>{session.skill.title}</p>

        <nav aria-label="steps" className={styles.nav}>
          <ol className={styles.steps}>
            {session.outline.map(({ id, label }) => (
              <li key={id}>
                <button
                  type="button"
                  aria-current={id === current ? "step" : undefined}
                  data-completed={id in state.completed}
                  disabled={!(id in state.steps) && id !== current}
                  onClick={() => navigate(id)}
                  className={styles.stepLink}
                >
                  {label}
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <button type="button" onClick={startOver} className={styles.link}>
          start over
        </button>
      </header>

      <main key={current} className={styles.main}>
        {step && response ? (
          <>
            <h1 tabIndex={-1} ref={focusOnceShown} className={styles.title}>
              {step.title}
            </h1>

            {step.description ? (
              <p className={styles.description}>{step.description}</p>
            ) : null}

            <div
              aria-busy={waiting}
              data-tuning={tuning}
              className={styles.body}
            >
              <StepBody
                step={step}
                response={response}
                decided={Boolean(stored)}
                onRespond={(next) =>
                  dispatch({ type: "respond", stepId: current, response: next })
                }
                onTune={tune}
                onSubmit={submit}
              />
            </div>
          </>
        ) : (
          <p role="status" className={styles.loading}>
            working on {entry?.label ?? "the next step"}
          </p>
        )}
      </main>

      <footer className={styles.footer}>
        {error ? (
          <p role="alert" className={styles.error}>
            {error.message}
            <button
              type="button"
              onClick={() => dispatch({ type: "dismiss" })}
              className={styles.link}
            >
              dismiss
            </button>
          </p>
        ) : null}

        {previous ? (
          <button
            type="button"
            onClick={() => navigate(previous.id)}
            className={styles.link}
          >
            back
          </button>
        ) : null}

        {step?.actions?.refine ? (
          <form onSubmit={refine} className={styles.refine}>
            <input
              name="instructions"
              aria-label="ask for a change"
              placeholder={waiting ? "revising" : "ask for a change"}
              disabled={waiting}
              autoComplete="off"
              className={styles.field}
            />
          </form>
        ) : null}

        {primary ? (
          <button
            type="button"
            disabled={primary.disabled}
            onClick={primary.onClick}
            className={styles.primary}
          >
            {primary.label}
          </button>
        ) : null}
      </footer>
    </div>
  );
};
