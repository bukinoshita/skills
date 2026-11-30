import type { ItemStatus, StepOf } from "../schema";
import styles from "../wizard.module.css";

type ChecklistProps = {
  readonly step: StepOf<"checklist">;
  readonly values: Readonly<Record<string, string>>;
  readonly onChange: (values: Record<string, string>) => void;
};

const labels: Record<ItemStatus, string> = {
  pending: "pending",
  in_progress: "in progress",
  completed: "done",
  failed: "failed",
  requires_input: "needs input",
};

export const Checklist = ({ step, values, onChange }: ChecklistProps) => (
  <ul aria-live="polite" className={styles.items}>
    {step.items.map((item) => (
      <li key={item.id} className={styles.item}>
        {/* the status is a word in the label column, not an icon to decode. */}
        <span data-status={item.status} className={styles.status}>
          {labels[item.status]}
        </span>

        <div className={styles.itemBody}>
          <p className={styles.itemTitle}>{item.title}</p>

          {item.detail ? (
            <p className={styles.itemDetail}>{item.detail}</p>
          ) : null}

          {item.input && item.status !== "completed" ? (
            <label className={styles.itemInput}>
              <span className={styles.itemDetail}>{item.input.label}</span>
              <input
                value={values[item.id] ?? ""}
                placeholder={item.input.placeholder}
                disabled={item.status === "in_progress"}
                autoComplete="off"
                spellCheck={false}
                onChange={(event) =>
                  onChange({ ...values, [item.id]: event.target.value })
                }
                className={styles.field}
              />
            </label>
          ) : null}
        </div>
      </li>
    ))}
  </ul>
);
