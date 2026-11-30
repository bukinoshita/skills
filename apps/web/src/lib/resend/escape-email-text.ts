export const emailEntities: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
  "{": "&#123;",
  "}": "&#125;",
};

export const escapeEmailText = (text: string): string =>
  text.replace(
    /[&<>"'{}]/g,
    (character) => emailEntities[character] ?? character,
  );
