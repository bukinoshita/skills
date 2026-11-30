"use client";

import type { Question, ResendEntity, Setup } from "@skills/setup/parse-setup";
import { validateAnswer } from "@skills/setup/validate-answer";
import { type FormEvent, useId, useRef, useState } from "react";
import { ConnectStep } from "./connect-step";
import type { ResendCreation } from "./create-resend-entities";
import type { Connections } from "./get-connections";
import type { PullRequestOpening } from "./open-pull-request";
import styles from "./setup.module.css";
import { SetupResult, type SetupRun } from "./setup-result";

type Answers = Readonly<Record<string, string>>;

type Creation = Readonly<{ name: string; detail?: string }>;

type SetupWizardProps = {
  readonly skill: string;
  readonly setup: Setup;
  readonly connections: Connections;
  readonly getConnectionsAction: () => Promise<Connections>;
  readonly createResendEntitiesAction: (
    answers: Answers,
  ) => Promise<ResendCreation>;
  readonly openPullRequestAction: (
    repository: string,
  ) => Promise<PullRequestOpening>;
  readonly onClose: () => void;
};

type QuestionStepProps = {
  readonly question: Question;
  readonly answer: string;
  readonly nextLabel: string;
  readonly onAnswer: (answer: string) => void;
  readonly onBack: () => void;
  readonly onNext: () => void;
};

type ReviewProps = {
  readonly setup: Setup;
  readonly answers: Answers;
  readonly repository: string | undefined;
  readonly problem: string | undefined;
  readonly isCreating: boolean;
  readonly onBack: () => void;
  readonly onCreate: () => void;
};

const unsent = "the request didn't go through.";

const failedCreation = (error: unknown): ResendCreation => {
  console.error("[setup-wizard] failed to request the creation", {
    error: error instanceof Error ? error.message : error,
  });

  return { status: "failed", error: `${unsent} try again.` };
};

const failedOpening = (error: unknown): PullRequestOpening => {
  console.error("[setup-wizard] failed to request the pull request", {
    error: error instanceof Error ? error.message : error,
  });

  return { status: "failed", error: unsent };
};

const showModal = (dialog: HTMLDialogElement | null) => {
  if (dialog && !dialog.open) {
    dialog.showModal();
  }
};

const focusOnceShown = (element: HTMLElement | null) => {
  element?.focus();
};

const describeTiming = (delay: string | undefined): string =>
  delay ? `${delay} after` : "when";

const describeEntity = (entity: ResendEntity): Creation =>
  entity.kind === "template"
    ? { name: entity.template }
    : {
        name: entity.automation,
        detail: `sends ${entity.send} ${describeTiming(entity.delay)} ${entity.trigger} fires. starts turned off.`,
      };

const QuestionStep = ({
  question,
  answer,
  nextLabel,
  onAnswer,
  onBack,
  onNext,
}: QuestionStepProps) => {
  const fieldId = useId();
  const hintId = useId();
  const refusalId = useId();
  const [refusal, setRefusal] = useState<string>();
  const descriptions = [
    question.hint ? hintId : undefined,
    refusal ? refusalId : undefined,
  ].filter(Boolean);

  const next = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const field = event.currentTarget.elements.namedItem("answer");
    const problem = validateAnswer(question, answer);

    if (!problem) {
      onAnswer(answer.trim());
      onNext();

      return;
    }

    setRefusal(problem);

    if (field instanceof HTMLInputElement) {
      field.focus();
    }
  };

  return (
    <form onSubmit={next} noValidate>
      <label htmlFor={fieldId} className={styles.label}>
        {question.label}
      </label>

      <input
        id={fieldId}
        name="answer"
        type={question.type}
        value={answer}
        placeholder={question.placeholder}
        autoComplete="off"
        spellCheck={false}
        aria-invalid={Boolean(refusal)}
        aria-describedby={descriptions.join(" ") || undefined}
        ref={focusOnceShown}
        onChange={(event) => {
          setRefusal(undefined);
          onAnswer(event.target.value);
        }}
        className={styles.field}
      />

      {question.hint ? (
        <p id={hintId} className={styles.hint}>
          {question.hint}
        </p>
      ) : null}

      {refusal ? (
        <p id={refusalId} role="alert" className={styles.refusal}>
          {refusal}
        </p>
      ) : null}

      <footer className={styles.footer}>
        <button type="button" onClick={onBack} className={styles.back}>
          back
        </button>

        <button type="submit" className={styles.button}>
          {nextLabel}
        </button>
      </footer>
    </form>
  );
};

const Review = ({
  setup,
  answers,
  repository,
  problem,
  isCreating,
  onBack,
  onCreate,
}: ReviewProps) => (
  <>
    <section className={styles.section}>
      <h3 tabIndex={-1} ref={focusOnceShown} className={styles.heading}>
        this will create
      </h3>

      <ul className={styles.creations}>
        {setup.resend.map((entity) => {
          const { name, detail } = describeEntity(entity);

          return (
            <li key={`${entity.kind}/${name}`} className={styles.creation}>
              <span className={styles.kind}>{entity.kind}</span>
              <span>
                {name}
                {detail ? (
                  <span className={styles.detail}>{detail}</span>
                ) : null}
              </span>
            </li>
          );
        })}

        {setup.pr ? (
          <li className={styles.creation}>
            <span className={styles.kind}>pull request</span>
            <span>
              {setup.pr}
              {repository ? (
                <span className={styles.detail}>in {repository}</span>
              ) : null}
            </span>
          </li>
        ) : null}
      </ul>
    </section>

    {setup.questions.length > 0 ? (
      <section className={styles.section}>
        <h3 className={styles.heading}>with your answers</h3>

        <dl className={styles.answers}>
          {setup.questions.map(({ id, label }) => (
            <div key={id}>
              <dt>{label}</dt>
              <dd>{answers[id]}</dd>
            </div>
          ))}
        </dl>
      </section>
    ) : null}

    {problem ? (
      <p role="alert" className={styles.problem}>
        {problem}
      </p>
    ) : null}

    <footer className={styles.footer}>
      <button
        type="button"
        aria-disabled={isCreating}
        onClick={isCreating ? undefined : onBack}
        className={styles.back}
      >
        back
      </button>

      <button
        type="button"
        aria-disabled={isCreating}
        onClick={onCreate}
        className={styles.button}
      >
        {isCreating ? "creating\u2026" : "create"}
      </button>
    </footer>
  </>
);

export const SetupWizard = ({
  skill,
  setup,
  connections: loadedConnections,
  getConnectionsAction,
  createResendEntitiesAction,
  openPullRequestAction,
  onClose,
}: SetupWizardProps) => {
  const titleId = useId();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [connections, setConnections] = useState(loadedConnections);
  const [repository, setRepository] = useState<string>();
  const [run, setRun] = useState<SetupRun>();
  const [problem, setProblem] = useState<string>();
  const [isCreating, setIsCreating] = useState(false);
  const isBusy = useRef(false);
  const { questions } = setup;
  const question: Question | undefined = questions[step - 1];
  const isReview = step > questions.length;
  const next = () => setStep(step + 1);

  const back = () => {
    setProblem(undefined);
    setStep(step - 1);
  };

  const reconnect = async () => {
    const fresh = await getConnectionsAction().catch(() => undefined);

    if (fresh) {
      setConnections(fresh);
    }

    setRun(undefined);
    setStep(0);
  };

  const openPullRequest = async (entities: SetupRun["entities"]) => {
    if (!setup.pr || !repository) {
      setRun({ entities });

      return;
    }

    setRun({ entities, pullRequest: { status: "opening" } });

    const opening =
      await openPullRequestAction(repository).catch(failedOpening);

    if (opening.status === "disconnected") {
      await reconnect();

      return;
    }

    setRun({ entities, pullRequest: opening });
  };

  const create = async () => {
    if (isBusy.current) {
      return;
    }

    isBusy.current = true;
    setProblem(undefined);
    setIsCreating(true);

    const creation: ResendCreation =
      setup.resend.length > 0
        ? await createResendEntitiesAction(answers).catch(failedCreation)
        : { status: "created", entities: [] };

    if (creation.status === "created") {
      setIsCreating(false);
      await openPullRequest(creation.entities);
    } else if (creation.status === "disconnected") {
      await reconnect();
      setIsCreating(false);
    } else {
      setProblem(
        creation.status === "refused" ? creation.problem : creation.error,
      );
      setIsCreating(false);
    }

    isBusy.current = false;
  };

  const retry = async () => {
    if (isBusy.current || !run) {
      return;
    }

    isBusy.current = true;
    await openPullRequest(run.entities);
    isBusy.current = false;
  };

  return (
    <dialog
      ref={showModal}
      aria-labelledby={titleId}
      onClose={onClose}
      className={styles.dialog}
    >
      <header className={styles.header}>
        <h2 id={titleId} className={styles.title}>
          {skill}
        </h2>

        <p className={styles.step}>
          {step === 0 ? "connect" : null}
          {question ? `${step} of ${questions.length}` : null}
          {isReview && !run ? "review" : null}
          {run?.pullRequest?.status === "opening" ? "creating" : null}
          {run && run.pullRequest?.status !== "opening" ? "done" : null}
        </p>
      </header>

      {step === 0 ? (
        <ConnectStep
          needs={{ resend: setup.resend.length > 0, github: Boolean(setup.pr) }}
          connections={connections}
          repository={repository}
          nextLabel="next"
          getConnectionsAction={getConnectionsAction}
          onConnections={setConnections}
          onRepository={setRepository}
          onNext={next}
        />
      ) : null}

      {question ? (
        <QuestionStep
          key={question.id}
          question={question}
          answer={answers[question.id] ?? ""}
          nextLabel={step === questions.length ? "review" : "next"}
          onAnswer={(answer) =>
            setAnswers({ ...answers, [question.id]: answer })
          }
          onBack={back}
          onNext={next}
        />
      ) : null}

      {isReview && !run ? (
        <Review
          setup={setup}
          answers={answers}
          repository={repository}
          problem={problem}
          isCreating={isCreating}
          onBack={back}
          onCreate={create}
        />
      ) : null}

      {isReview && run ? (
        <SetupResult
          setup={setup}
          run={run}
          repository={repository}
          onRetry={retry}
        />
      ) : null}

      <form method="dialog" className={styles.close}>
        <button type="submit" aria-label="close" className={styles.closeButton}>
          {"\u00d7"}
        </button>
      </form>
    </dialog>
  );
};
