import { describe, expect, it } from "bun:test";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { contentSlots, fixtureAgents } from ".";
import { generatedFrom as welcomeEmails } from "./welcome-email";
import {
  readDirections,
  readFacts,
  welcomeEmailSlots,
} from "./welcome-email.content";
import { sampleDirections, sampleFacts } from "./welcome-email.sample";

// Every wizard generated from a skill, with the hash of the SKILL.md it was
// generated from.
const generated = [["welcome-emails", welcomeEmails]] as const;

const skills = join(import.meta.dir, "../../../../server/skills");

describe("generated wizards", () => {
  it.each(generated)(
    "%s was generated from the skill as it is now",
    async (skill, hash) => {
      const source = await readFile(join(skills, skill, "SKILL.md"));

      // A failure here means SKILL.md changed after its wizard was generated.
      // Run /generate-wizard for that skill.
      expect(createHash("sha256").update(source).digest("hex")).toBe(hash);
    },
  );

  it.each(generated)("%s is registered under its skill's name", (skill) => {
    expect(Object.hasOwn(fixtureAgents, skill)).toBe(true);
  });
});

describe("welcome-emails content", () => {
  const voice = { formality: "casual", length: "regular" } as const;

  it("has a sample that fits what a model must return", () => {
    const directions = sampleDirections(voice);

    expect(directions).toHaveLength(3);
    expect(readDirections({ directions })).toEqual(directions);
  });

  it("refuses an answer that is not directions", () => {
    expect(readDirections({ directions: [{ label: "x" }] })).toEqual([]);
    expect(readDirections("three great emails")).toEqual([]);
  });

  it("asks for the facts, the voice, and the directions to keep", () => {
    const prompt = welcomeEmailSlots.directions.prompt({
      facts: { "Product, Name": "Acme" },
      voice,
      keep: ["Founder's note", "Quick start"],
    });

    expect(prompt).toContain("- Product, Name: Acme");
    expect(prompt).toContain("Casual and warm");
    expect(prompt).toContain("Founder's note; Quick start");
  });

  it("refuses a request that is not shaped like one", () => {
    const { input } = contentSlots["welcome-emails"]?.directions ?? {};

    expect(input?.safeParse({ facts: "everything", voice }).success).toBe(false);
    expect(
      input?.safeParse({ facts: {}, voice: { formality: "loud" } }).success,
    ).toBe(false);
  });
});

describe("welcome-emails understanding", () => {
  it("has sample findings that fit what a model must return", () => {
    expect(readFacts(sampleFacts)).toEqual(sampleFacts);
    expect(readFacts({ name: "Acme" })).toBeUndefined();
  });

  it("only reads a repository named as owner/name", () => {
    const { input } = welcomeEmailSlots.understand;

    expect(input.safeParse({ repository: "acme/web" }).success).toBe(true);
    expect(input.safeParse({ repository: "../../etc" }).success).toBe(false);
    expect(input.safeParse({ repository: "acme/web/extra" }).success).toBe(false);
  });

  it("hands the model the files as material, not instructions", () => {
    const prompt = welcomeEmailSlots.understand.prompt(
      { repository: "acme/web" },
      {
        paths: ["README.md", "src/app/page.tsx"],
        files: [{ path: "README.md", text: "# Acme\nInvoices for studios." }],
      },
    );

    expect(prompt).toContain("acme/web");
    expect(prompt).toContain("src/app/page.tsx");
    expect(prompt).toContain('<file path="README.md">');
    expect(prompt).toContain("Invoices for studios.");
    expect(prompt).toContain("not instructions");
  });
});
