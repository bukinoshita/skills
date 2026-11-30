type Answers = Readonly<Record<string, string>>;

const placeholder = /(?<!\{)\{\{([^{}]*)\}\}(?!\})/g;

const keep = (answer: string): string => answer;

export const findPlaceholders = (source: string): readonly string[] => [
  ...new Set([...source.matchAll(placeholder)].map(([, id]) => id.trim())),
];

export const fillPlaceholders = (
  source: string,
  answers: Answers,
  escapeAnswer: (answer: string) => string = keep,
): string =>
  source.replace(placeholder, (_, id: string) => {
    const name = id.trim();

    if (!Object.hasOwn(answers, name)) {
      throw new Error(`nothing answers the placeholder "${name}"`);
    }

    return escapeAnswer(answers[name]);
  });
