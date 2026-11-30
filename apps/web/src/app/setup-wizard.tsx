"use client";

import type { Question, ResendEntity, Setup } from "@skills/setup/parse-setup";
import { validateAnswer } from "@skills/setup/validate-answer";
import { type FormEvent, useId, useState } from "react";
import { ConnectStep } from "./connect-step";
import type { Connections } from "./get-connections";
import styles from "./setup.module.css";

type Answers = Readonly<Record<string, string>>;

type Creation = Readonly<{ name: string; detail?: string }>;

type SetupWizardProps = {
  readonly skill: string;
  readonly setup: Setup;
  readonly connections: Connections;
  readonly getConnectionsAction: () => Promise<Connections>;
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
  readonly onBack: () => void;
};

const showModal = (dialog: HTMLDialogElement | null) => {
  if (dialog && !dialog.open) {
    dialog.showModal();
  }
};

const focusOnceShown = (element: HTMLElement | null) => {
  element?.focus();
};

const describeEntity = (entity: ResendEntity): Creation =>
  entity.kind === "template"
    ? { name: entity.template }
    : {
        name: entity.automation,
        detail: `sends ${entity.send} when ${entity.trigger} fires`,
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

const Review = ({ setup, answers, repository, onBack }: ReviewProps) => (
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

    <footer className={styles.footer}>
      <button type="button" onClick={onBack} className={styles.back}>
        back
      </button>
    </footer>
  </>
);

export const SetupWizard = ({
  skill,
  setup,
  connections: loadedConnections,
  getConnectionsAction,
  onClose,
}: SetupWizardProps) => {
  const titleId = useId();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [connections, setConnections] = useState(loadedConnections);
  const [repository, setRepository] = useState<string>();
  const { questions } = setup;
  const question: Question | undefined = questions[step - 1];
  const back = () => setStep(step - 1);
  const next = () => setStep(step + 1);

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
          {step > questions.length ? "review" : null}
        </p>
      </header>

      {step === 0 ? (
        <ConnectStep
          needs={{ resend: setup.resend.length > 0, github: Boolean(setup.pr) }}
          connections={connections}
          repository={repository}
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

      {step > questions.length ? (
        <Review
          setup={setup}
          answers={answers}
          repository={repository}
          onBack={back}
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
