"use client";

import { useState } from "react";
import type { StepOf } from "../schema";
import styles from "../wizard.module.css";
import { EmailFrame } from "./email-frame";

type ChoiceProps = {
  readonly step: StepOf<"choice">;
  readonly selected: readonly string[];
  readonly onChange: (selected: string[]) => void;
};

// One option replaces the selection, unless the step lets options combine.
export const toggle = (
  selected: readonly string[],
  id: string,
  combine: boolean | undefined,
): string[] => {
  if (!combine) {
    return [id];
  }

  return selected.includes(id)
    ? selected.filter((other) => other !== id)
    : [...selected, id];
};

const showModal = (dialog: HTMLDialogElement | null) => {
  if (dialog && !dialog.open) {
    dialog.showModal();
  }
};

// Options side by side, to compare and pick. No dials here: tuning happens
// on a step that shows one artifact.
export const Choice = ({ step, selected, onChange }: ChoiceProps) => {
  const [expandedId, setExpandedId] = useState<string>();
  const combine = step.actions?.combine;
  const expanded = step.options.find(({ id }) => id === expandedId);

  return (
    <>
      {/* not a fieldset: browsers don't let one take part in the page's grid. */}
      <div
        role={combine ? "group" : "radiogroup"}
        aria-label={step.title}
        className={styles.options}
      >
        {step.options.map((option) => (
          <div
            key={option.id}
            className={option.artifact ? styles.treatment : styles.option}
          >
            <label className={styles.optionLabel}>
              <input
                type={combine ? "checkbox" : "radio"}
                name={step.id}
                checked={selected.includes(option.id)}
                onChange={() => onChange(toggle(selected, option.id, combine))}
                className={styles.visuallyHidden}
              />

              <span className={styles.optionTitle}>
                {option.title}
                {option.id === step.recommended ? (
                  <span className={styles.note}>recommended</span>
                ) : null}
                <span className={styles.mark} />
              </span>

              {option.artifact ? (
                <span className={styles.canvas}>
                  <EmailFrame
                    email={option.artifact.email}
                    theme={option.artifact.theme}
                    title={option.title}
                    inert
                  />
                </span>
              ) : (
                // an option leads with its copy; a description only stands in
                // when there is none.
                <span className={styles.copy}>
                  {option.preview ?? option.description}
                </span>
              )}

              {option.metadata ? (
                <span className={styles.facts}>
                  {Object.entries(option.metadata).map(([key, value]) => (
                    <span key={key} className={styles.fact}>
                      <span className={styles.factLabel}>{key}</span>
                      <span>{value}</span>
                    </span>
                  ))}
                </span>
              ) : null}
            </label>

            {option.artifact ? (
              <button
                type="button"
                onClick={() => setExpandedId(option.id)}
                className={styles.link}
              >
                expand
                <span className={styles.visuallyHidden}> {option.title}</span>
              </button>
            ) : null}
          </div>
        ))}
      </div>

      {expanded?.artifact ? (
        <dialog
          ref={showModal}
          aria-label={expanded.title}
          onClose={() => setExpandedId(undefined)}
          className={styles.dialog}
        >
          <header className={styles.dialogHeader}>
            <h2 className={styles.sectionTitle}>{expanded.title}</h2>

            <form method="dialog" className={styles.dialogActions}>
              <button type="submit" className={styles.link}>
                close
              </button>

              {selected.includes(expanded.id) ? null : (
                <button
                  type="submit"
                  onClick={() =>
                    onChange(toggle(selected, expanded.id, combine))
                  }
                  className={styles.primary}
                >
                  use this one
                </button>
              )}
            </form>
          </header>

          <EmailFrame
            email={expanded.artifact.email}
            theme={expanded.artifact.theme}
            title={expanded.title}
          />
        </dialog>
      ) : null}
    </>
  );
};
