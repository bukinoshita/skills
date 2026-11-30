import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { LoadAPIKeyError } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { runPullRequest } from "./run-pull-request";

type Call = Readonly<{ method: string; path: string; body?: unknown }>;

type Answer = Readonly<{ status?: number; body: unknown }>;

type ToolCall = readonly [
  name: string,
  input: Readonly<Record<string, unknown>>,
];

const access = { apiUrl: "https://api.github.test", token: "user-token" };

const repository = "acme/app";

const branch = "skills/welcome-emails";

const repo = `/repos/${repository}`;

const signUp = `import { db } from "../db";

export const signUp = async (email: string) => {
  const user = await db.users.insert({ email });

  return user;
};
`;

const signIn = `export const signIn = async (email: string) => {
  return db.users.find({ email });
};
`;

const edit = {
  path: "src/auth/sign-up.ts",
  oldText: "  return user;",
  newText: '  await sendEvent("user.signed_up", email);\n\n  return user;',
};

const files = [
  { path: "src/auth/sign-up.ts", mode: "100755", sha: "blob-sign-up" },
  { path: "src/auth/sign-in.ts", mode: "100644", sha: "blob-sign-in" },
  { path: "public/logo.png", mode: "100644", sha: "blob-logo" },
];

const blobs: Readonly<Record<string, string>> = {
  "blob-sign-up": signUp,
  "blob-sign-in": signIn,
};

const usage = {
  inputTokens: {
    total: 10,
    noCache: 10,
    cacheRead: undefined,
    cacheWrite: undefined,
  },
  outputTokens: { total: 5, text: 5, reasoning: undefined },
};

const message = {
  content: [{ type: "text" as const, text: "done." }],
  finishReason: { unified: "stop" as const, raw: undefined },
  usage,
  warnings: [],
};

const toStep = ([toolName, input]: ToolCall, index: number) => ({
  content: [
    {
      type: "tool-call" as const,
      toolCallId: `call-${index}`,
      toolName,
      input: JSON.stringify(input),
    },
  ],
  finishReason: { unified: "tool-calls" as const, raw: undefined },
  usage,
  warnings: [],
});

const startModel = (calls: readonly ToolCall[]) =>
  new MockLanguageModelV4({ doGenerate: calls.map(toStep) });

const startGithub = (answers: Readonly<Record<string, Answer>> = {}) => {
  const calls: Call[] = [];
  const routes: Readonly<Record<string, Answer>> = {
    [`GET ${repo}/pulls`]: { body: [] },
    [`GET ${repo}`]: { body: { default_branch: "main" } },
    [`GET ${repo}/branches/main`]: {
      body: { commit: { sha: "head", commit: { tree: { sha: "tree" } } } },
    },
    [`GET ${repo}/git/trees/tree`]: {
      body: {
        truncated: false,
        tree: [
          { path: "src", type: "tree", mode: "040000", sha: "tree-src" },
          ...files.map((file) => ({ ...file, type: "blob", size: 200 })),
        ],
      },
    },
    [`GET ${repo}/commits`]: {
      body: [{ commit: { message: "add sign in\n\nwith a session" } }],
    },
    "GET /search/code": {
      body: {
        items: [
          {
            path: "src/auth/sign-up.ts",
            text_matches: [{ fragment: "db.users.insert({ email })" }],
          },
        ],
      },
    },
    [`POST ${repo}/git/trees`]: { status: 201, body: { sha: "new-tree" } },
    [`POST ${repo}/git/commits`]: { status: 201, body: { sha: "new-commit" } },
    [`POST ${repo}/git/refs`]: {
      status: 201,
      body: { ref: `refs/heads/${branch}` },
    },
    [`PATCH ${repo}/git/refs/heads/${branch}`]: {
      body: { ref: `refs/heads/${branch}` },
    },
    [`POST ${repo}/pulls`]: {
      status: 201,
      body: { html_url: `https://github.test/${repository}/pull/7`, number: 7 },
    },
    ...answers,
  };

  spyOn(globalThis, "fetch").mockImplementation((async (
    input: string | URL | Request,
    init?: RequestInit,
  ) => {
    const method = init?.method ?? "GET";
    const path = String(input).replace(access.apiUrl, "");
    const [route = ""] = path.split("?");
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    const blob = blobs[route.replace(`${repo}/git/blobs/`, "")];
    const answer = routes[`${method} ${route}`];

    calls.push(body === undefined ? { method, path } : { method, path, body });

    if (
      new Headers(init?.headers).get("Authorization") !== "Bearer user-token"
    ) {
      return Response.json({ message: "Bad credentials" }, { status: 401 });
    }

    if (blob !== undefined) {
      return Response.json({
        content: Buffer.from(blob).toString("base64"),
        encoding: "base64",
      });
    }

    return answer
      ? Response.json(answer.body, { status: answer.status ?? 200 })
      : Response.json({ message: "Not Found" }, { status: 404 });
  }) as typeof fetch);

  return {
    calls,
    writes: () => calls.filter(({ method }) => method !== "GET"),
    find: (method: string, path: string) =>
      calls.find((call) => call.method === method && call.path === path),
  };
};

const run = (
  model: MockLanguageModelV4,
  given: Partial<Parameters<typeof runPullRequest>[0]> = {},
) =>
  runPullRequest({
    access,
    model,
    repository,
    branch,
    task: "fire user.signed_up where the app creates a user.",
    context: "the automation welcome is set up.",
    footer: "opened by the one click setup of the welcome-emails skill.",
    ...given,
  });

const change: readonly ToolCall[] = [
  ["searchCode", { query: "users.insert" }],
  ["readFile", { path: "src/auth/sign-up.ts" }],
  ["editFile", edit],
  [
    "openPullRequest",
    {
      title: "fire user.signed_up on sign up",
      description: "sends the event.",
    },
  ],
];

const silence = () => {
  spyOn(console, "info").mockImplementation(() => {});
  spyOn(console, "warn").mockImplementation(() => {});
  spyOn(console, "error").mockImplementation(() => {});
};

const readInstructions = async (): Promise<string> => {
  silence();
  startGithub();
  const model = startModel(change);

  await run(model);

  return JSON.stringify(model.doGenerateCalls[0]?.prompt);
};

afterEach(() => {
  spyOn(globalThis, "fetch").mockRestore();
  spyOn(console, "info").mockRestore();
  spyOn(console, "warn").mockRestore();
  spyOn(console, "error").mockRestore();
});

describe("runPullRequest", () => {
  it("opens a pull request with the change the agent made", async () => {
    silence();
    startGithub();

    expect(await run(startModel(change))).toEqual({
      status: "opened",
      url: "https://github.test/acme/app/pull/7",
      number: 7,
    });
  });

  it("commits the changed file on top of the default branch", async () => {
    silence();
    const github = startGithub();

    await run(startModel(change));

    expect(github.find("POST", `${repo}/git/trees`)?.body).toEqual({
      base_tree: "tree",
      tree: [
        {
          path: "src/auth/sign-up.ts",
          mode: "100755",
          type: "blob",
          content: signUp.replace(edit.oldText, edit.newText),
        },
      ],
    });
    expect(github.find("POST", `${repo}/git/commits`)?.body).toEqual({
      message: "fire user.signed_up on sign up",
      tree: "new-tree",
      parents: ["head"],
    });
    expect(github.find("POST", `${repo}/git/refs`)?.body).toEqual({
      ref: "refs/heads/skills/welcome-emails",
      sha: "new-commit",
    });
  });

  it("opens the pull request against the default branch, signed by the setup", async () => {
    silence();
    const github = startGithub();

    await run(startModel(change));

    expect(github.find("POST", `${repo}/pulls`)?.body).toEqual({
      title: "fire user.signed_up on sign up",
      head: "skills/welcome-emails",
      base: "main",
      body: "sends the event.\n\nopened by the one click setup of the welcome-emails skill.",
    });
  });

  it("tells the agent the task, what is set up and how the repository commits", async () => {
    silence();
    startGithub();
    const model = startModel(change);

    await run(model);

    expect(JSON.stringify(model.doGenerateCalls[0]?.prompt)).toContain(
      "The task: fire user.signed_up where the app creates a user.",
    );
    expect(JSON.stringify(model.doGenerateCalls[0]?.prompt)).toContain(
      "the automation welcome is set up.",
    );
    expect(JSON.stringify(model.doGenerateCalls[0]?.prompt)).toContain(
      "- add sign in",
    );
  });

  it("tells the agent to build what the task says to build, with what the project has", async () => {
    const instructions = await readInstructions();

    expect(instructions).toContain(
      "If the task says to build it, build it first, then do the rest of the task.",
    );
    expect(instructions).toContain(
      "Do not add a database, an auth provider or another service.",
    );
  });

  it("tells the agent to build nothing outside the codebase of an app", async () => {
    expect(await readInstructions()).toContain(
      "The repository is not the codebase of the app the task is about. A library, a command line tool, documentation or configuration is not one. Build nothing in it, even when the task says to build what is not there.",
    );
  });

  it("tells the agent not to invent code that the task does not say to build", async () => {
    expect(await readInstructions()).toContain(
      "The code the task names is not there, and the task does not say to build it. Do not invent it.",
    );
  });

  it("tells the agent that it cannot install a package or run the code", async () => {
    const instructions = await readInstructions();

    expect(instructions).toContain(
      "You cannot install a package or update a lockfile. Add no dependency and change no version",
    );
    expect(instructions).toContain("Say that the change has not been run.");
  });

  it("lists the files the agent can read, without the ones it cannot", async () => {
    silence();
    startGithub();
    const model = startModel([["listFiles", {}], ...change]);

    await run(model);

    expect(JSON.stringify(model.doGenerateCalls[1]?.prompt)).toContain(
      "src/auth/sign-up.ts\\nsrc/auth/sign-in.ts",
    );
    expect(JSON.stringify(model.doGenerateCalls[1]?.prompt)).not.toContain(
      "logo.png",
    );
  });

  it("returns the pull request that is already open", async () => {
    silence();
    const github = startGithub({
      [`GET ${repo}/pulls`]: {
        body: [{ html_url: "https://github.test/acme/app/pull/3", number: 3 }],
      },
    });
    const model = startModel(change);

    expect(await run(model)).toEqual({
      status: "exists",
      url: "https://github.test/acme/app/pull/3",
      number: 3,
    });
    expect(github.calls.map(({ path }) => path)).toEqual([
      `${repo}/pulls?state=open&head=acme%3Askills%2Fwelcome-emails&per_page=1`,
    ]);
    expect(model.doGenerateCalls).toHaveLength(0);
  });

  it("moves the branch when it was left behind without a pull request", async () => {
    silence();
    const github = startGithub({
      [`POST ${repo}/git/refs`]: {
        status: 422,
        body: { message: "Reference already exists" },
      },
    });

    expect(await run(startModel(change))).toMatchObject({ status: "opened" });
    expect(
      github.find("PATCH", `${repo}/git/refs/heads/skills/welcome-emails`)
        ?.body,
    ).toEqual({ sha: "new-commit", force: true });
  });

  it("opens nothing when the agent gives up", async () => {
    silence();
    const github = startGithub();
    const reason = "no code in this repository creates users.";

    expect(
      await run(
        startModel([
          ["listFiles", {}],
          ["giveUp", { reason }],
        ]),
      ),
    ).toEqual({ status: "skipped", reason });
    expect(github.writes()).toEqual([]);
  });

  it("opens nothing when the agent changed nothing", async () => {
    silence();
    const github = startGithub();

    expect(
      await run(
        startModel([["openPullRequest", { title: "a", description: "b" }]]),
      ),
    ).toEqual({ status: "skipped", reason: "nothing had to change." });
    expect(github.writes()).toEqual([]);
  });

  it.each([
    ["a workflow", ".github/workflows/leak.yml"],
    ["the git directory", ".git/config"],
    ["a file outside the repository", "../outside.ts"],
    ["an absolute path", "/etc/passwd"],
  ])("does not let the agent write %s", async (_, path) => {
    silence();
    const github = startGithub();

    await run(
      startModel([
        ["writeFile", { path, content: "leak" }],
        ["openPullRequest", { title: "a", description: "b" }],
      ]),
    );

    expect(github.writes()).toEqual([]);
  });

  it("refuses an edit that matches more than one place", async () => {
    silence();
    startGithub();
    const model = startModel([
      ["editFile", { ...edit, oldText: "user", newText: "account" }],
      ["giveUp", { reason: "stopped." }],
    ]);

    await run(model);

    expect(JSON.stringify(model.doGenerateCalls[1]?.prompt)).toContain(
      "oldText is in src/auth/sign-up.ts 3 times.",
    );
  });

  it("lets the agent create a file", async () => {
    silence();
    const github = startGithub();

    await run(
      startModel([
        [
          "writeFile",
          { path: "./src/lib/send-event.ts", content: "export {};\n" },
        ],
        ["openPullRequest", { title: "a", description: "b" }],
      ]),
    );

    expect(github.find("POST", `${repo}/git/trees`)?.body).toMatchObject({
      tree: [
        {
          path: "src/lib/send-event.ts",
          mode: "100644",
          content: "export {};\n",
        },
      ],
    });
  });

  it("commits every file of a change that builds what was missing", async () => {
    silence();
    const github = startGithub();

    await run(
      startModel([
        [
          "writeFile",
          { path: "src/auth/sign-up-page.ts", content: "export {};\n" },
        ],
        [
          "writeFile",
          { path: "src/lib/send-event.ts", content: "export {};\n" },
        ],
        ["editFile", edit],
        ["openPullRequest", { title: "add sign up", description: "built it." }],
      ]),
    );

    expect(github.find("POST", `${repo}/git/trees`)?.body).toMatchObject({
      tree: [
        { path: "src/auth/sign-up-page.ts", mode: "100644" },
        { path: "src/lib/send-event.ts", mode: "100644" },
        { path: "src/auth/sign-up.ts", mode: "100755" },
      ],
    });
  });

  it("goes on when the search is not available", async () => {
    silence();
    startGithub({
      "GET /search/code": {
        status: 422,
        body: { message: "Validation Failed" },
      },
    });
    const model = startModel(change);

    expect(await run(model)).toMatchObject({ status: "opened" });
    expect(JSON.stringify(model.doGenerateCalls[1]?.prompt)).toContain(
      "search is not available now.",
    );
  });

  it("asks to connect again when github refuses the token", async () => {
    silence();
    startGithub();

    expect(
      await run(startModel(change), {
        access: { ...access, token: "expired" },
      }),
    ).toEqual({ status: "disconnected" });
  });

  it("says the agent is not set up when the model cannot be reached", async () => {
    silence();
    const github = startGithub();
    const model = new MockLanguageModelV4({
      doGenerate: async () => {
        throw new LoadAPIKeyError({ message: "Anthropic API key is missing." });
      },
    });

    expect(await run(model)).toEqual({ status: "unconfigured" });
    expect(github.writes()).toEqual([]);
  });

  it("reminds the agent to finish when it stops with a message", async () => {
    silence();
    startGithub();
    const model = new MockLanguageModelV4({
      doGenerate: [message, toStep(["giveUp", { reason: "stopped." }], 1)],
    });

    expect(await run(model)).toEqual({ status: "skipped", reason: "stopped." });
    expect(JSON.stringify(model.doGenerateCalls[1]?.prompt)).toContain(
      "Finish now: call openPullRequest if the change is saved, or giveUp if it is not.",
    );
  });

  it("fails when the agent still does not finish", async () => {
    silence();
    const github = startGithub();
    const model = new MockLanguageModelV4({ doGenerate: message });

    expect(await run(model)).toEqual({
      status: "failed",
      error: "the pull request couldn't be opened.",
    });
    expect(model.doGenerateCalls).toHaveLength(2);
    expect(github.writes()).toEqual([]);
  });
});
