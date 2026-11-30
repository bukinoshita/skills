"use client";

import type { Setup } from "@skills/setup/parse-setup";
import type { CreatedEntity } from "@/lib/resend/run-resend-setup";
import type { PullRequestOpening } from "./open-pull-request";
import styles from "./setup.module.css";

type PullRequestProgress = PullRequestOpening | Readonly<{ status: "opening" }>;

export type SetupRun = Readonly<{
  entities: readonly CreatedEntity[];
  pullRequest?: PullRequestProgress;
}>;

type SetupResultProps = {
  readonly setup: Setup;
  readonly run: SetupRun;
  readonly repository: string | undefined;
  readonly onRetry: () => void;
};

type PullRequestDetailProps = {
  readonly pullRequest: PullRequestProgress;
  readonly repository: string | undefined;
  readonly onRetry: () => void;
};

const focusOnceShown = (element: HTMLElement | null) => {
  element?.focus();
};

const isOpen = (pullRequest: PullRequestProgress | undefined): boolean =>
  pullRequest?.status === "opened" || pullRequest?.status === "exists";

const listWhatIsLeft = (
  { resend, pr }: Setup,
  { pullRequest }: SetupRun,
): readonly string[] => {
  const hasAutomation = resend.some(({ kind }) => kind === "automation");
  const change = isOpen(pullRequest) ? "merge the pull request." : pr;

  return [
    ...(change ? [change] : []),
    ...(hasAutomation ? ["turn the automation on in resend."] : []),
    ...(change && hasAutomation
      ? ["try it once to check that the email arrives."]
      : []),
  ];
};

const PullRequestDetail = ({
  pullRequest,
  repository,
  onRetry,
}: PullRequestDetailProps) => (
  <span role="status" className={styles.detail}>
    {pullRequest.status === "opening"
      ? `opening in ${repository}\u2026 this can take a few minutes.`
      : null}

    {pullRequest.status === "opened" || pullRequest.status === "exists" ? (
      <>
        {pullRequest.status === "opened" ? "opened. " : "already open. "}
        <a
          href={pullRequest.url}
          target="_blank"
          rel="noreferrer"
          className={styles.link}
        >
          #{pullRequest.number} in {repository}
        </a>
      </>
    ) : null}

    {pullRequest.status === "skipped"
      ? `not opened. ${pullRequest.reason}`
      : null}

    {pullRequest.status === "unconfigured"
      ? `not opened. the agent that writes it isn't set up.${
          process.env.NODE_ENV === "development"
            ? " add AI_GATEWAY_API_KEY to apps/web/.env.local."
            : ""
        } `
      : null}

    {pullRequest.status === "failed" ? `${pullRequest.error} ` : null}

    {pullRequest.status === "unconfigured" ||
    pullRequest.status === "failed" ? (
      <button type="button" onClick={onRetry} className={styles.link}>
        try again
      </button>
    ) : null}
  </span>
);

export const SetupResult = ({
  setup,
  run,
  repository,
  onRetry,
}: SetupResultProps) => {
  const isOpening = run.pullRequest?.status === "opening";
  const left = isOpening ? [] : listWhatIsLeft(setup, run);

  return (
    <>
      <section className={styles.section}>
        <h3 tabIndex={-1} ref={focusOnceShown} className={styles.heading}>
          what's done
        </h3>

        <ul className={styles.creations}>
          {run.entities.map(({ kind, name, url, isNew }) => (
            <li key={`${kind}/${name}`} className={styles.creation}>
              <span className={styles.kind}>{kind}</span>
              <span>
                {name}
                <span className={styles.detail}>
                  {isNew ? "created. " : "already there. "}
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className={styles.link}
                  >
                    open in resend
                  </a>
                </span>
              </span>
            </li>
          ))}

          {setup.pr && run.pullRequest ? (
            <li className={styles.creation}>
              <span className={styles.kind}>pull request</span>
              <span>
                {setup.pr}
                <PullRequestDetail
                  pullRequest={run.pullRequest}
                  repository={repository}
                  onRetry={onRetry}
                />
              </span>
            </li>
          ) : null}
        </ul>
      </section>

      {left.length > 0 ? (
        <section className={styles.section}>
          <h3 className={styles.heading}>what's left</h3>

          <ol className={styles.steps}>
            {left.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>
      ) : null}

      {isOpening ? null : (
        <form method="dialog" className={styles.footer}>
          <button type="submit" className={styles.button}>
            done
          </button>
        </form>
      )}
    </>
  );
};
