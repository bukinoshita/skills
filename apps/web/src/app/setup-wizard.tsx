"use client";

import type { Setup } from "@skills/setup/parse-setup";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { ConnectStep } from "./connect-step";
import type { Connections } from "./get-connections";
import styles from "./setup.module.css";

type SetupWizardProps = {
  readonly skill: string;
  readonly setup: Setup;
  readonly connections: Connections;
  readonly getConnectionsAction: () => Promise<Connections>;
  readonly onClose: () => void;
};

const showModal = (dialog: HTMLDialogElement | null) => {
  if (dialog && !dialog.open) {
    dialog.showModal();
  }
};

// Connects the accounts the skill needs, then hands over to that skill's
// wizard, which takes it from there: what to say, how it looks, and what
// gets created.
export const SetupWizard = ({
  skill,
  setup,
  connections: loadedConnections,
  getConnectionsAction,
  onClose,
}: SetupWizardProps) => {
  const titleId = useId();
  const router = useRouter();
  const [connections, setConnections] = useState(loadedConnections);
  const [repository, setRepository] = useState<string>();

  const openWizard = (chosen: string | undefined) => {
    const query = chosen ? `?${new URLSearchParams({ repository: chosen })}` : "";

    router.push(`/wizard/${encodeURIComponent(skill)}${query}`);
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

        <p className={styles.step}>connect</p>
      </header>

      <ConnectStep
        needs={{ resend: setup.resend.length > 0, github: Boolean(setup.pr) }}
        connections={connections}
        repository={repository}
        getConnectionsAction={getConnectionsAction}
        onConnections={setConnections}
        onRepository={setRepository}
        onNext={openWizard}
      />

      <form method="dialog" className={styles.close}>
        <button type="submit" aria-label="close" className={styles.closeButton}>
          {"×"}
        </button>
      </form>
    </dialog>
  );
};
