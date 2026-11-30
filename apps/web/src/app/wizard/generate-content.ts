"use server";

import { createHash } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { getGithubApp } from "@/lib/github/get-github-app";
import { readGithubConnection } from "@/lib/github/github-connection";
import { readGithubRepository } from "@/lib/github/read-github-repository";
import {
  type ContentSlot,
  contentSlots,
  type Generated,
  type Reading,
} from "@/wizard/fixtures";

const skillsUrl = process.env.SKILLS_URL ?? "http://localhost:3000";

const skillName = /^(?=.{1,64}$)[a-z0-9]+(?:-[a-z0-9]+)*$/;

const failed = (error: string): Generated => ({ status: "failed", error });

const readSkill = async (skill: string): Promise<string | undefined> => {
  try {
    const response = await fetch(new URL(`/${skill}/SKILL.md`, skillsUrl), {
      signal: AbortSignal.timeout(5_000),
    });

    return response.ok ? await response.text() : undefined;
  } catch (error) {
    console.error("[generate-content] failed to reach the skills server", {
      skill,
      skillsUrl,
      error: error instanceof Error ? error.message : error,
    });

    return undefined;
  }
};

const repositoryName = /^[\w.-]+\/[\w.-]+$/;

// Reads the repository a slot asked for, as the signed-in user. Github only
// answers for repositories that user gave this app access to.
const read = async (input: unknown): Promise<Reading | Generated> => {
  const repository =
    typeof input === "object" && input !== null && "repository" in input
      ? input.repository
      : undefined;
  const app = getGithubApp();
  const connection = await readGithubConnection();

  if (!app || !connection) {
    return {
      status: "unavailable",
      why: "Connect GitHub to have your repository read.",
    };
  }

  if (typeof repository !== "string" || !repositoryName.test(repository)) {
    return failed("the repository to read was not named.");
  }

  try {
    const reading = await readGithubRepository(
      app.apiUrl,
      connection.accessToken,
      repository,
    );

    return (
      reading ?? {
        status: "unavailable",
        why: "Connect GitHub again to have your repository read.",
      }
    );
  } catch (error) {
    console.error("[generate-content] failed to read the repository", {
      repository,
      error: error instanceof Error ? error.message : error,
    });

    return failed("the repository couldn't be read.");
  }
};

const explain = (error: unknown): string => {
  if (error instanceof Anthropic.AuthenticationError) {
    return "the Anthropic API key was rejected. check ANTHROPIC_API_KEY.";
  }

  if (error instanceof Anthropic.RateLimitError) {
    return "the model is rate limited right now. try again in a moment.";
  }

  if (error instanceof Anthropic.APIConnectionError) {
    return "the model could not be reached.";
  }

  if (error instanceof Anthropic.APIError) {
    return `the model returned an error (${error.status ?? "unknown"}).`;
  }

  return "the copy could not be written.";
};

// One request to the model for one slot.
const ask = async (
  skill: string,
  slotName: string,
  slot: ContentSlot,
  skillFile: string,
  data: unknown,
  reading: Reading | undefined,
): Promise<Generated> => {
  try {
    const response = await new Anthropic().beta.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 16_000,
      // if a safety classifier declines, the API retries on a fallback model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: [
        {
          type: "text",
          text: `You write the content for one step of a guided flow. The skill below defines the job and what good looks like: follow it.

Use only the facts you are given. Never invent features, links, offers, names, or numbers. Return the content itself, with no commentary.

<skill>
${skillFile}
</skill>`,
          // the skill is the same on every call, so it is worth caching.
          cache_control: { type: "ephemeral" },
        },
      ],
      messages: [
        { role: "user", content: slot.prompt(data, reading) },
      ],
      output_config: {
        // the user is waiting on this. raise it if the copy needs more care.
        effort: "low",
        format: betaZodOutputFormat(slot.output),
      },
    });

    if (response.stop_reason === "refusal" || !response.parsed_output) {
      console.error("[generate-content] unusable response", {
        skill,
        slot: slotName,
        stopReason: response.stop_reason,
      });

      return failed("the model's answer could not be used.");
    }

    return { status: "generated", content: response.parsed_output };
  } catch (error) {
    console.error("[generate-content] failed to generate", {
      skill,
      slot: slotName,
      error: error instanceof Error ? error.message : error,
    });

    return failed(explain(error));
  }
};

// Answers already written, by what was asked. Reloading a page, a second
// tab, or the flow working ahead twice all ask the same question, and each
// answer costs a model call.
// ponytail: this process's memory, ten minutes. Move it to a shared store if
// the app runs on more than one instance.
const remembered = new Map<string, { at: number; answer: Promise<Generated> }>();
const lifetime = 10 * 60_000;

const remember = (key: string, write: () => Promise<Generated>) => {
  const now = Date.now();

  for (const [other, { at }] of remembered) {
    if (now - at > lifetime) {
      remembered.delete(other);
    }
  }

  const known = remembered.get(key);

  if (known) {
    return known.answer;
  }

  const answer = write();

  remembered.set(key, { at: now, answer });

  // only an answer worth reusing is kept.
  void answer.then((generated) => {
    if (generated.status !== "generated") {
      remembered.delete(key);
    }
  });

  return answer;
};

// Fills one content slot of a skill's wizard with a model. The skill's own
// SKILL.md is the system prompt, so the skill stays the source of truth for
// what good looks like. The slot says what goes in and what must come back.
export const generateContent = async (
  skill: string,
  slotName: string,
  input: unknown,
): Promise<Generated> => {
  // anything a browser sends is checked before it reaches a prompt.
  const slot =
    typeof skill === "string" && skillName.test(skill)
      ? contentSlots[skill]?.[slotName]
      : undefined;

  if (!slot) {
    return failed("this skill has nothing to generate here.");
  }

  const checked = slot.input.safeParse(input);

  if (!checked.success) {
    return failed("the request for this content was not valid.");
  }

  // no credentials: say so, and let the flow fall back to its sample content.
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
    return {
      status: "unavailable",
      why: "Add ANTHROPIC_API_KEY to apps/web/.env.local and restart to have this written for your product.",
    };
  }

  const reading =
    slot.reads === "repository" ? await read(checked.data) : undefined;

  if (reading && "status" in reading) {
    return reading;
  }

  const skillFile = await readSkill(skill);

  if (!skillFile) {
    return failed("the skill couldn't be read. is the skills server running?");
  }

  // A slot that reads a repository is never remembered: what it returns
  // belongs to whoever is signed in, and this memory is shared.
  if (reading) {
    return ask(skill, slotName, slot, skillFile, checked.data, reading);
  }

  const key = createHash("sha256")
    .update(JSON.stringify([skill, slotName, skillFile, checked.data]))
    .digest("hex");

  return remember(key, () =>
    ask(skill, slotName, slot, skillFile, checked.data, undefined),
  );
};
