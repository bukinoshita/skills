import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { fetchGithubAppVisibility } from "./fetch-github-app-visibility";

type Call = Readonly<{ address: string; authorization: string | null }>;

const apiUrl = "https://api.github.test";

const startGithub = (answer: () => Response) => {
  const calls: Call[] = [];

  spyOn(globalThis, "fetch").mockImplementation((async (
    input: string | URL | Request,
    init?: RequestInit,
  ) => {
    calls.push({
      address: String(input),
      authorization: new Headers(init?.headers).get("Authorization"),
    });

    return answer();
  }) as typeof fetch);

  return calls;
};

const answerWith = (status: number) => () =>
  Response.json({ message: "an answer" }, { status });

afterEach(() => {
  spyOn(globalThis, "fetch").mockRestore();
  spyOn(console, "error").mockRestore();
});

describe("fetchGithubAppVisibility", () => {
  it("asks for the app without a token, the way an account that does not own it would", async () => {
    const calls = startGithub(answerWith(200));

    await fetchGithubAppVisibility(apiUrl, "skills-test");

    expect(calls).toEqual([
      {
        address: "https://api.github.test/apps/skills-test",
        authorization: null,
      },
    ]);
  });

  it("says public when github shows the app", async () => {
    startGithub(answerWith(200));

    expect(await fetchGithubAppVisibility(apiUrl, "skills-test")).toBe(
      "public",
    );
  });

  it("says private when github hides the app", async () => {
    startGithub(answerWith(404));

    expect(await fetchGithubAppVisibility(apiUrl, "skills-test")).toBe(
      "private",
    );
  });

  it.each([
    ["refuses for now", 403],
    ["asks to sign in", 401],
    ["limits the requests", 429],
    ["fails", 500],
  ])("does not guess when github %s", async (_, status) => {
    startGithub(answerWith(status));

    expect(await fetchGithubAppVisibility(apiUrl, "skills-test")).toBe(
      "unknown",
    );
  });

  it("does not guess when github cannot be reached", async () => {
    spyOn(console, "error").mockImplementation(() => {});
    startGithub(() => {
      throw new TypeError("fetch failed");
    });

    expect(await fetchGithubAppVisibility(apiUrl, "skills-test")).toBe(
      "unknown",
    );
  });
});
