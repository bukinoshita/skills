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

`apps/web/src/wizard/fixtures/$ARGUMENTS.ts`, exporting:

- `generatedFrom`: the sha256 of the SKILL.md you read
  (`shasum -a 256 apps/server/skills/$ARGUMENTS/SKILL.md`).
- a `create…Agent(context)` function that returns an `Agent`.

Then register it in `apps/web/src/wizard/fixtures/index.ts` under the skill's
name, and add it to the list in `generated.test.ts`.

## How to turn the skill into steps

- **One outline entry per numbered section** of the skill, in order, with the
  section's name as its label. Set `dependsOn` to the earlier steps whose
  decisions the step is built from.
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

Until a live agent supplies real content, the file carries sample content for
a made-up product. Keep it plausible and clearly fictional (use `.example`
domains). Do not copy facts about a real company.

## Finish

Run `bun run typecheck` and `bun test` in `apps/web`. Both must pass. Then
list anything in the SKILL.md that the wizard does not cover yet.
