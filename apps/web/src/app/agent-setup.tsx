"use client";

import { useEffect, useId, useRef, useState } from "react";
import { buildAgentPrompt } from "@/lib/agent-setup/build-agent-prompt";
import styles from "./setup.module.css";

type AgentSetupProps = {
  readonly skill: string;
};

const shownAsCopied = 2_000;

const showModal = (dialog: HTMLDialogElement | null) => {
  if (dialog && !dialog.open) {
    dialog.showModal();
  }
};

export const AgentSetup = ({ skill }: AgentSetupProps) => {
  const titleId = useId();
  const promptId = useId();
  const hintId = useId();
  const [isCopied, setIsCopied] = useState(false);
  const [uncopied, setUncopied] = useState<string>();
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    const prompt = buildAgentPrompt({ skill, origin: window.location.origin });

    try {
      await navigator.clipboard.writeText(prompt);
    } catch (error) {
      console.warn("[agent-setup] the prompt couldn't be copied", {
        error: error instanceof Error ? error.message : error,
      });

      setUncopied(prompt);

      return;
    }

    window.clearTimeout(timer.current);
    setIsCopied(true);

    timer.current = window.setTimeout(() => setIsCopied(false), shownAsCopied);
  };

  return (
    <>
      <button type="button" onClick={copy} className={styles.copy}>
        <span aria-hidden={isCopied}>copy for your agent</span>
        <span aria-hidden={!isCopied}>copied</span>
      </button>

      <p role="status" className={styles.announcement}>
        {isCopied ? "copied. paste it to your coding agent." : null}
      </p>

      {uncopied ? (
        <dialog
          ref={showModal}
          aria-labelledby={titleId}
          onClose={() => setUncopied(undefined)}
          className={styles.dialog}
        >
          <header className={styles.header}>
            <h2 id={titleId} className={styles.title}>
              {skill}
            </h2>

            <p className={styles.step}>agent</p>
          </header>

          <label htmlFor={promptId} className={styles.label}>
            send this to your agent
          </label>

          <textarea
            id={promptId}
            value={uncopied}
            rows={14}
            readOnly
            aria-describedby={hintId}
            onFocus={(event) => event.currentTarget.select()}
            className={styles.prompt}
          />

          <p id={hintId} className={styles.hint}>
            it couldn't be copied for you. select the text and copy it.
          </p>

          <form method="dialog" className={styles.footer}>
            <button type="submit" className={styles.button}>
              done
            </button>
          </form>

          <form method="dialog" className={styles.close}>
            <button
              type="submit"
              aria-label="close"
              className={styles.closeButton}
            >
              {"\u00d7"}
            </button>
          </form>
        </dialog>
      ) : null}
    </>
  );
};
