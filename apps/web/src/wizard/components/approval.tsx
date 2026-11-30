import type { StepOf } from "../schema";
import styles from "../wizard.module.css";

type ApprovalProps = {
  readonly step: StepOf<"approval">;
  // undefined until the user decides.
  readonly approved: boolean | undefined;
  readonly onDecide: (approved: boolean) => void;
};

export const Approval = ({ step, approved, onDecide }: ApprovalProps) => (
  <div className={styles.approval}>
    <dl className={styles.summary}>
      {step.summary.map(({ label, value }) => (
        <div key={label} className={styles.fact}>
          <dt className={styles.factLabel}>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>

    {step.result ? (
      <p
        role="status"
        data-status={step.result.status}
        className={styles.result}
      >
        {step.result.detail}
      </p>
    ) : null}

    {!step.result && approved ? (
      <p role="status" className={styles.loading}>
        approved. waiting for the result.
      </p>
    ) : null}

    {!step.result && !approved ? (
      <div className={styles.decision}>
        <button
          type="button"
          onClick={() => onDecide(true)}
          className={styles.primary}
        >
          {step.actions?.submit ?? "approve"}
        </button>

        <button
          type="button"
          onClick={() => onDecide(false)}
          className={styles.link}
        >
          not yet
        </button>

        {approved === false ? (
          <p role="status" className={styles.itemDetail}>
            not approved. nothing was changed.
          </p>
        ) : null}
      </div>
    ) : null}
  </div>
);
