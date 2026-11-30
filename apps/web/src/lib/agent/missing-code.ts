export const libraryCode =
  "A library or a service that the project uses may run that code, such as an auth provider that creates the users. Then the code is there: the change goes where the project hears about it from the library, such as a hook, a callback or a webhook.";

export const buildRules = `- Build the smallest version that works: it does what the task needs from it, and nothing else. Build it the way the project builds the same kind of thing: its framework, its routes, its forms and styles, its data and its auth.
- Keep what it creates where the project already keeps its data. Do not add a database, an auth provider or another service. When the project has no place to keep data, build it without one and say so in the pull request.
- Check on the server what a person sends before you use it.`;
