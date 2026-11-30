import { describe, expect, it } from "bun:test";
import { buildAgentPrompt } from "./build-agent-prompt";

const build = (origin = "https://skills.example.com"): string =>
  buildAgentPrompt({ skill: "welcome-emails", origin });

describe("buildAgentPrompt", () => {
  it("ends with the link to the setup of the skill, on its own line", () => {
    expect(build().split("\n\n").at(-1)).toBe(
      "https://skills.example.com/agent/welcome-emails",
    );
  });

  it("links to where the page was opened", () => {
    expect(build("http://localhost:3001")).toEndWith(
      "\n\nhttp://localhost:3001/agent/welcome-emails",
    );
  });

  it("names the skill to set up", () => {
    expect(build()).toStartWith("Set up welcome-emails for this project.");
  });

  it("keeps the last steps for the person who sends it", () => {
    expect(build()).toContain(
      "Leave every automation turned off, send nothing and merge nothing: those are mine to do.",
    );
  });

  it("asks for no secret in the chat", () => {
    expect(build()).toContain("Never ask me to paste an API key in the chat.");
  });
});
