"use client";

import { type FormEvent, useActionState, useId, useState } from "react";
import type { ResendCreation } from "./create-resend-entities";
import type { Connections } from "./get-connections";
import type { SetupLoad } from "./load-setup";
import type { PullRequestOpening } from "./open-pull-request";
import styles from "./setup.module.css";
import { SetupWizard } from "./setup-wizard";

type OneClickSetupProps = {
  readonly skill: string;
  readonly loadSetupAction: () => Promise<SetupLoad>;
  readonly getConnectionsAction: () => Promise<Connections>;
  readonly createResendEntitiesAction: (
    answers: Readonly<Record<string, string>>,
  ) => Promise<ResendCreation>;
  readonly openPullRequestAction: (
    repository: string,
  ) => Promise<PullRequestOpening>;
};

const failedRequest = (error: unknown): SetupLoad => {
  console.error("[one-click-setup] failed to request setup", {
    error: error instanceof Error ? error.message : error,
  });

  return { status: "failed", error: "the skill couldn't be read. try again." };
};

export const OneClickSetup = ({
  skill,
  loadSetupAction,
  getConnectionsAction,
  createResendEntitiesAction,
  openPullRequestAction,
}: OneClickSetupProps) => {
  const failureId = useId();
  const [load, read, isReading] = useActionState<SetupLoad | undefined>(
    () => loadSetupAction().catch(failedRequest),
    undefined,
  );
  const [closedLoad, setClosedLoad] = useState<SetupLoad>();
  const failure =
    !isReading && load?.status === "failed" ? load.error : undefined;
  const loaded =
    load?.status === "loaded" && load !== closedLoad ? load : undefined;

  const ignoreWhileReading = (event: FormEvent<HTMLFormElement>) => {
    if (isReading) {
      event.preventDefault();
    }
  };

  return (
    <>
      <form
        action={read}
        onSubmit={ignoreWhileReading}
        className={styles.trigger}
      >
        <button
          type="submit"
          aria-disabled={isReading}
          aria-describedby={failure ? failureId : undefined}
          className={styles.button}
        >
          {isReading ? "reading skill\u2026" : "one click setup"}
        </button>

        {failure ? (
          <p id={failureId} role="alert" className={styles.failure}>
            {failure}
          </p>
        ) : null}
      </form>

      {loaded ? (
        <SetupWizard
          skill={skill}
          setup={loaded.setup}
          connections={loaded.connections}
          getConnectionsAction={getConnectionsAction}
          createResendEntitiesAction={createResendEntitiesAction}
          openPullRequestAction={openPullRequestAction}
          onClose={() => setClosedLoad(load)}
        />
      ) : null}
    </>
  );
};
