import type { ReactNode } from "react";
import { type Draft, turn } from "../dials";
import type { StepOf } from "../schema";
import styles from "../wizard.module.css";
import { Dials } from "./dials";
import { EmailFrame } from "./email-frame";

type PreviewProps = {
  readonly step: StepOf<"preview"> | StepOf<"editor">;
  readonly draft: Draft;
  // `regenerate` is true when the agent has to make the artifact again.
  readonly onChange: (draft: Draft, regenerate: boolean) => void;
  // more controls, shown under the dials.
  readonly children?: ReactNode;
};

// One email and the dials that tune it. Nothing to pick between: the agent
// made its choice, and every control acts on the email in front of the user.
export const Preview = ({ step, draft, onChange, children }: PreviewProps) => (
  <div className={styles.workbench}>
    <div className={styles.artifact}>
      <p className={styles.inbox}>
        <span className={styles.inboxSender}>{draft.email.from.name}</span>
        <span className={styles.inboxSubject}>{draft.email.subject}</span>
        <span className={styles.inboxPreview}>{draft.email.previewText}</span>
      </p>

      <div className={styles.canvas}>
        <EmailFrame email={draft.email} theme={draft.theme} title={step.title} />
      </div>
    </div>

    <div className={styles.controls}>
      {step.dials?.length ? (
        <Dials
          dials={step.dials}
          values={draft.dials}
          theme={draft.theme}
          onChange={(dial, value) =>
            onChange(turn(draft, dial, value), !dial.bind)
          }
        />
      ) : null}

      {children}
    </div>
  </div>
);
