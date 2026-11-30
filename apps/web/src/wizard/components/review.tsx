import type { StepOf } from "../schema";
import styles from "../wizard.module.css";

type ReviewProps = {
  readonly step: StepOf<"review">;
  // only the fields the user corrected.
  readonly values: Readonly<Record<string, string>>;
  readonly onChange: (values: Record<string, string>) => void;
};

export const Review = ({ step, values, onChange }: ReviewProps) => (
  <div className={styles.groups}>
    {step.groups.map((group) => (
      <section key={group.title} className={styles.group}>
        <h2 className={styles.sectionTitle}>{group.title}</h2>

        <div className={styles.rows}>
          {group.fields.map((field) => {
            const value = values[field.id] ?? field.value;

            const edit = (next: string) => {
              const { [field.id]: _, ...rest } = values;

              onChange(
                next === field.value ? rest : { ...rest, [field.id]: next },
              );
            };

            return (
              <label key={field.id} className={styles.row}>
                <span className={styles.rowLabel}>{field.label}</span>

                <span className={styles.rowValue}>
                  {field.kind === "color" ? (
                    <span
                      className={styles.swatch}
                      style={{ background: value }}
                    />
                  ) : null}

                  {field.kind === "color" ? (
                    <input
                      value={value}
                      spellCheck={false}
                      data-mono
                      onChange={(event) => edit(event.target.value)}
                      className={styles.rowInput}
                    />
                  ) : (
                    // a textarea, so a long value wraps instead of being cut off.
                    <textarea
                      value={value}
                      rows={1}
                      onChange={(event) => edit(event.target.value)}
                      className={styles.rowInput}
                    />
                  )}
                </span>
              </label>
            );
          })}
        </div>
      </section>
    ))}
  </div>
);
