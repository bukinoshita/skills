// The name is written into a page that an agent follows, and into the link to
// that page. It must not be able to hold anything but a name.
const repositoryName =
  /^[A-Za-z0-9][A-Za-z0-9_-]{0,38}\/(?!\.{1,2}$)[A-Za-z0-9._-]{1,100}$/;

export const isRepositoryName = (name: unknown): name is string =>
  typeof name === "string" && repositoryName.test(name);
