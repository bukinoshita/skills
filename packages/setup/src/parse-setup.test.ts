import { describe, expect, it } from "bun:test";
import { parseSetup } from "./parse-setup";

const question = "{ id: from, label: send from, type: email }";

describe("parseSetup", () => {
  it("reads the questions, the resend entities and the pr", () => {
    const setup = parseSetup(`
questions:
  - id: from
    label: send from
    type: email
    placeholder: welcome@example.com
    hint: use a domain you verified.
resend:
  - template: welcome
  - automation: welcome
    trigger: user.signed_up
    send: welcome
pr: fire user.signed_up where the app creates a user.
`);

    expect(setup).toEqual({
      questions: [
        {
          id: "from",
          label: "send from",
          type: "email",
          placeholder: "welcome@example.com",
          hint: "use a domain you verified.",
        },
      ],
      resend: [
        { kind: "template", template: "welcome" },
        {
          kind: "automation",
          automation: "welcome",
          trigger: "user.signed_up",
          send: "welcome",
        },
      ],
      pr: "fire user.signed_up where the app creates a user.",
    });
  });

  it("reads a setup that only opens a pr", () => {
    expect(parseSetup("pr: fire user.signed_up")).toEqual({
      questions: [],
      resend: [],
      pr: "fire user.signed_up",
    });
  });

  it("reads a setup that only creates resend entities", () => {
    expect(parseSetup("resend:\n  - template: welcome")).toEqual({
      questions: [],
      resend: [{ kind: "template", template: "welcome" }],
    });
  });

  it.each([
    ["an empty file", "", "expected object, received null"],
    ["a setup that creates nothing", "questions: []", "nothing to create"],
    ["an unknown key", "question: []\npr: x", 'Unrecognized key: "question"'],
    [
      "an unknown question key",
      "questions:\n  - { id: a, label: a, type: text, required: true }\npr: x",
      'Unrecognized key: "required"',
    ],
    [
      "a question id that is not an identifier",
      "questions:\n  - { id: Send-From, label: a, type: text }\npr: x",
      "at questions[0].id",
    ],
    [
      "a question without a label",
      "questions:\n  - { id: a, type: text }\npr: x",
      "at questions[0].label",
    ],
    [
      "an unknown question type",
      "questions:\n  - { id: a, label: a, type: number }\npr: x",
      'expected one of "text"|"email"|"url"',
    ],
    [
      "a question id that is used twice",
      `questions:\n  - ${question}\n  - ${question}\npr: x`,
      'another question already uses the id "from"',
    ],
    [
      "an unknown resend entity",
      "resend:\n  - broadcast: launch",
      "expected one of template, automation",
    ],
    [
      "a resend entity of two kinds",
      "resend:\n  - { template: welcome, automation: welcome }",
      'Unrecognized key: "automation"',
    ],
    [
      "an automation without a trigger",
      "resend:\n  - template: welcome\n  - { automation: a, send: welcome }",
      "at resend[1].trigger",
    ],
    [
      "an automation that sends a template that is not created",
      "resend:\n  - { automation: a, trigger: user.signed_up, send: welcome }",
      'no template named "welcome" is created',
    ],
    ["yaml that cannot be parsed", "questions: [", "line 1"],
  ])("rejects %s", (_, source, problem) => {
    expect(() => parseSetup(source)).toThrow(problem);
  });

  it("reports every problem at once", () => {
    const source = "questions:\n  - { id: a, label: a, type: number }\npr: 1";

    expect(() => parseSetup(source)).toThrow("at questions[0].type");
    expect(() => parseSetup(source)).toThrow("at pr");
  });
});
