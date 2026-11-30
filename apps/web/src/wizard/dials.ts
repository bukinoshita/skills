import {
  type Dial,
  type DialValue,
  type DialValues,
  type Email,
  type EmailTheme,
  emailThemeSchema,
} from "./schema";

// The artifact as the user has it: the words, the look, and the values of
// the dials that only the agent can interpret.
export type Draft = {
  readonly email: Email;
  readonly theme: EmailTheme;
  readonly dials: DialValues;
};

// What a dial shows: the user's value, else the theme property it is bound
// to, else the agent's default.
export const readDial = (
  dial: Dial,
  values: DialValues,
  theme?: EmailTheme,
): DialValue | undefined =>
  values[dial.id] ?? (dial.bind ? theme?.[dial.bind] : undefined) ?? dial.value;

// The theme with every bound dial applied. A dial whose value does not fit
// the property it is bound to is ignored, along with the rest: the theme
// stays valid or stays as it was.
export const tune = (
  theme: EmailTheme,
  dials: readonly Dial[],
  values: DialValues,
): EmailTheme => {
  const bound = Object.fromEntries(
    dials.flatMap((dial) =>
      dial.bind && values[dial.id] !== undefined
        ? [[dial.bind, values[dial.id]]]
        : [],
    ),
  );
  const tuned = emailThemeSchema.safeParse({ ...theme, ...bound });

  return tuned.success ? tuned.data : theme;
};

// One dial moved. Bound, it changes the look right here. Unbound, its value
// is kept for the agent, which has to regenerate the artifact.
export const turn = (draft: Draft, dial: Dial, value: DialValue): Draft =>
  dial.bind
    ? { ...draft, theme: tune(draft.theme, [dial], { [dial.id]: value }) }
    : { ...draft, dials: { ...draft.dials, [dial.id]: value } };
