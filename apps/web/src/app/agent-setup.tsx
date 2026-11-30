"use client";

import type { Setup } from "@skills/setup/parse-setup";
import { type FormEvent, useActionState, useId, useState } from "react";
import { buildAgentPrompt } from "@/lib/agent-setup/build-agent-prompt";
import { needsRepository } from "@/lib/agent-setup/needs-repository";
import { ConnectStep } from "./connect-step";
import type { Connections } from "./get-connections";
import type { SetupLoad } from "./load-setup";
import styles from "./setup.module.css";

type AgentSetupProps = {
  readonly skill: string;
  readonly loadSetupAction: () => Promise<SetupLoad>;
  readonly getConnectionsAction: () => Promise<Connections>;
};

type AgentDialogProps = {
  readonly skill: string;
  readonly setup: Setup;
  readonly connections: Connections;
  readonly getConnectionsAction: () => Promise<Connections>;
  readonly onClose: () => void;
};

type Copy = Readonly<{ prompt: string; isCopied: boolean }>;

const failedRequest = (error: unknown): SetupLoad => {
  console.error("[agent-setup] failed to request setup", {
    error: error instanceof Error ? error.message : error,
  });

  return { status: "failed", error: "the skill couldn't be read. try again." };
};

const showModal = (dialog: HTMLDialogElement | null) => {
  if (dialog && !dialog.open) {
    dialog.showModal();
  }
};

const focusOnceShown = (element: HTMLElement | null) => {
  element?.focus();
};

const AgentDialog = ({
  skill,
  setup,
  connections: loadedConnections,
  getConnectionsAction,
  onClose,
}: AgentDialogProps) => {
  const titleId = useId();
  const promptId = useId();
  const hintId = useId();
  const [connections, setConnections] = useState(loadedConnections);
  const [repository, setRepository] = useState<string>();
  const [copy, setCopy] = useState<Copy>();

  const copyPrompt = async (chosen: string | undefined) => {
    const prompt = buildAgentPrompt({
      skill,
      origin: window.location.origin,
      repository: chosen,
    });

    try {
      await navigator.clipboard.writeText(prompt);

      setCopy({ prompt, isCopied: true });
    } catch (error) {
      console.warn("[agent-setup] the prompt couldn't be copied", {
        error: error instanceof Error ? error.message : error,
      });

      setCopy({ prompt, isCopied: false });
    }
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

        <p className={styles.step}>{copy ? "agent" : "connect"}</p>
      </header>

      {copy ? (
        <>
          <label htmlFor={promptId} className={styles.label}>
            send this to your agent
          </label>

          <textarea
            id={promptId}
            value={copy.prompt}
            rows={14}
            readOnly
            aria-describedby={hintId}
            ref={focusOnceShown}
            onFocus={(event) => event.currentTarget.select()}
            className={styles.prompt}
          />

          <p id={hintId} className={styles.hint}>
            {copy.isCopied
              ? "copied. paste it to your coding agent."
              : "it couldn't be copied for you. select the text and copy it."}
          </p>

          <form method="dialog" className={styles.footer}>
            <button
              type="button"
              onClick={() => setCopy(undefined)}
              className={styles.back}
            >
              back
            </button>

            <button type="submit" className={styles.button}>
              done
            </button>
          </form>
        </>
      ) : (
        <ConnectStep
          needs={{
            resend: setup.resend.length > 0,
            github: needsRepository(setup),
          }}
          connections={connections}
          repository={repository}
          nextLabel="copy"
          getConnectionsAction={getConnectionsAction}
          onConnections={setConnections}
          onRepository={setRepository}
          onNext={copyPrompt}
        />
      )}

      <form method="dialog" className={styles.close}>
        <button type="submit" aria-label="close" className={styles.closeButton}>
          {"\u00d7"}
        </button>
      </form>
    </dialog>
  );
};

export const AgentSetup = ({
  skill,
  loadSetupAction,
  getConnectionsAction,
}: AgentSetupProps) => {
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
          className={styles.copy}
        >
          <span aria-hidden={isReading}>copy for your agent</span>
          <span aria-hidden={!isReading}>reading skill{"\u2026"}</span>
        </button>

        {failure ? (
          <p id={failureId} role="alert" className={styles.failure}>
            {failure}
          </p>
        ) : null}
      </form>

      {loaded ? (
        <AgentDialog
          skill={skill}
          setup={loaded.setup}
          connections={loaded.connections}
          getConnectionsAction={getConnectionsAction}
          onClose={() => setClosedLoad(load)}
        />
      ) : null}
    </>
  );
};
