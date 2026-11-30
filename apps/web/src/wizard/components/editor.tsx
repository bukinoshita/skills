import type { Draft } from "../dials";
import type { Email, EmailBlock, StepOf } from "../schema";
import styles from "../wizard.module.css";
import { Preview } from "./preview";

type EditorProps = {
  readonly step: StepOf<"editor">;
  readonly draft: Draft;
  readonly onChange: (draft: Draft, regenerate: boolean) => void;
};

type FieldProps = {
  readonly label: string;
  readonly value: string;
  readonly long?: boolean;
  // the label is announced but not shown: the value speaks for itself.
  readonly unlabelled?: boolean;
  readonly onChange: (value: string) => void;
};

type BlockFieldsProps = {
  readonly block: EmailBlock;
  readonly onChange: (block: EmailBlock) => void;
};

const Field = ({ label, value, long, unlabelled, onChange }: FieldProps) => (
  <label data-wide={unlabelled} className={styles.row}>
    <span className={unlabelled ? styles.visuallyHidden : styles.rowLabel}>
      {label}
    </span>

    <span className={styles.rowValue}>
      {long ? (
        <textarea
          value={value}
          rows={1}
          onChange={(event) => onChange(event.target.value)}
          className={styles.rowInput}
        />
      ) : (
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={styles.rowInput}
        />
      )}
    </span>
  </label>
);

const BlockFields = ({ block, onChange }: BlockFieldsProps) => {
  switch (block.type) {
    case "heading":
      return (
        <Field
          label="heading"
          value={block.text}
          onChange={(text) => onChange({ ...block, text })}
        />
      );
    case "text":
      return (
        <Field
          label="paragraph"
          value={block.text}
          long
          unlabelled
          onChange={(text) => onChange({ ...block, text })}
        />
      );
    case "button":
      return (
        <>
          <Field
            label="button"
            value={block.label}
            onChange={(label) => onChange({ ...block, label })}
          />
          <Field
            label="link"
            value={block.url}
            onChange={(url) => onChange({ ...block, url })}
          />
        </>
      );
    case "list":
      return block.items.map((item, index) => {
        const edit = (next: typeof item) =>
          onChange({
            ...block,
            items: block.items.map((other, position) =>
              position === index ? next : other,
            ),
          });

        return (
          // items have no identity beyond their position.
          <div key={index} className={styles.rows}>
            <Field
              label={`item ${index + 1}`}
              value={item.text}
              onChange={(text) => edit({ ...item, text })}
            />
            {item.url === undefined ? null : (
              <Field
                label="link"
                value={item.url}
                onChange={(url) => edit({ ...item, url })}
              />
            )}
          </div>
        );
      });
    case "divider":
      return null;
  }
};

// A preview whose words can be rewritten by hand.
export const Editor = ({ step, draft, onChange }: EditorProps) => {
  const { email } = draft;
  const edit = (changes: Partial<Email>) =>
    onChange({ ...draft, email: { ...email, ...changes } }, false);

  return (
    <Preview step={step} draft={draft} onChange={onChange}>
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>envelope</h2>

        <div className={styles.rows}>
          <Field
            label="from"
            value={email.from.name}
            onChange={(name) => edit({ from: { ...email.from, name } })}
          />
          <Field
            label="address"
            value={email.from.email}
            onChange={(address) =>
              edit({ from: { ...email.from, email: address } })
            }
          />
          <Field
            label="reply to"
            value={email.replyTo ?? ""}
            onChange={(replyTo) => edit({ replyTo: replyTo || undefined })}
          />
          <Field
            label="subject"
            value={email.subject}
            onChange={(subject) => edit({ subject })}
          />
          <Field
            label="preview"
            value={email.previewText}
            long
            onChange={(previewText) => edit({ previewText })}
          />
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>content</h2>

        <div className={styles.rows}>
          {email.blocks.map((block, index) => (
            <BlockFields
              // blocks have no identity beyond their position.
              key={index}
              block={block}
              onChange={(next) =>
                edit({
                  blocks: email.blocks.map((other, position) =>
                    position === index ? next : other,
                  ),
                })
              }
            />
          ))}
          <Field
            label="footer"
            value={email.footer}
            long
            onChange={(footer) => edit({ footer })}
          />
        </div>
      </section>
    </Preview>
  );
};
