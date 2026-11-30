---
description: Generate a skill's wizard (a TypeScript file) from its SKILL.md
argument-hint: <skill-name>
---

Generate the wizard for the skill `$ARGUMENTS`.

The skill is the source of truth. The wizard file is derived from it and is
never edited by hand: when the two disagree, the skill wins and the file is
generated again.

## Read first

1. `apps/server/skills/$ARGUMENTS/SKILL.md`: the process to turn into steps.
2. `apps/web/src/wizard/schema.ts`: the only vocabulary you may use. Every
   step, dial, and message must satisfy it.
3. `apps/web/src/wizard/fixtures/welcome-email.ts`: the shape of a generated
   file. Follow its structure.

## Write

Three files in `apps/web/src/wizard/fixtures/`, each with one job:

- `$ARGUMENTS.ts`, the **flow**: the steps, the component each uses, and the
  dials each carries. It holds no copy. It exports `generatedFrom`, the sha256
  of the SKILL.md you read
  (`shasum -a 256 apps/server/skills/$ARGUMENTS/SKILL.md`), and a
  `create…Agent(context)` function that returns an `Agent`.
- `$ARGUMENTS.content.ts`, the **content slots**: for each thing only a model
  can write, the input it needs, the shape that must come back (Zod), and the
  instruction that asks for it. The flow calls `context.generate(slot, input)`.
- `$ARGUMENTS.sample.ts`, the **sample content**: what the flow shows when no
  model is configured. Clearly fictional, and never imported by anything but
  the flow.

Then register the agent and its slots in `fixtures/index.ts` under the
skill's name, and add the skill to the list in `generated.test.ts`.

**Bake the shape, never the substance.** If a sentence would differ for
another product, it does not belong in the flow: it is a slot.

## How to turn the skill into steps

- **One outline entry per numbered section** of the skill, in order, with the
  section's name as its label. Set `dependsOn` to the earlier steps whose
  decisions the step is built from.
- **A section that decides and then acts is two entries.** A step is one
  component, so "choose where it lives, then create it" is a `choice` followed
  by a `checklist`, and "test it, then get approval" is a `checklist` followed
  by an `approval`.
- **Name the session after its steps** (as `welcome-email.ts` does), so a
  session saved under an older outline is not resumed into a new one.
- **Pick each step's component from what the section asks of the user:**
  - what the agent learned, to confirm or correct: `review`
  - one artifact to shape by feel: `preview`, with dials
  - one artifact whose words can be rewritten: `editor`
  - options that differ in kind and cannot be blended: `choice`
  - things to create, with progress: `checklist`
  - anything with an effect outside the wizard: `approval`
- **Choose or tune, never both.** A `choice` has no dials. Where the skill
  says "generate N options and recommend one" for something that varies by
  degree, make the options positions on a `radial` dial of a `preview`,
  starting on the recommended one.
- **Bind a dial to the theme** when it only changes the look, so it applies
  without a round trip. Leave it unbound when it changes meaning; answer its
  `tune` event with the step made again from the draft it carries.
- **Say little.** A step has a title. Add a description only to state a
  consequence the user must know before acting.
- **Never skip an approval** the skill asks for, and never claim something
  was created or sent: the file is a script, and its results say so.

## Sample content

Keep it plausible and clearly fictional (use `.example` domains). Do not copy
facts about a real company. It must satisfy the same schema a model's answer
has to: add a test that proves it.

## Finish

Run `bun run typecheck` and `bun test` in `apps/web`. Both must pass. Then
list anything in the SKILL.md that the wizard does not cover yet.

This is a Claude Code command: type `/generate-wizard <skill-name>` in the
chat, not in a terminal.
