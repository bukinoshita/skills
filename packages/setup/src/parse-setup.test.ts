import { describe, expect, it } from "bun:test";
import { parseSetup } from "./parse-setup";

const question = "{ id: from, label: send from, type: email }";
const template = "{ template: welcome, subject: hello, html: welcome.html }";
const automation =
  "{ automation: a, trigger: user.signed_up, send: welcome, from: hi@acme.com }";
const invalidDelay = 'expected a duration such as "1 minute" or "3 days"';

const delay = (duration: string): string =>
  `resend:\n  - ${template}\n  - { automation: a, trigger: b, delay: ${duration}, send: welcome, from: a@b.co }`;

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
    subject: welcome to {{from}}
    html: welcome.html
  - automation: welcome
    trigger: user.signed_up
    delay: 1 minute
    send: welcome
    from: "acme <{{from}}>"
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
        {
          kind: "template",
          template: "welcome",
          subject: "welcome to {{from}}",
          html: "welcome.html",
        },
        {
          kind: "automation",
          automation: "welcome",
          trigger: "user.signed_up",
          delay: "1 minute",
          send: "welcome",
          from: "acme <{{from}}>",
        },
      ],
      pr: "fire user.signed_up where the app creates a user.",
    });
  });

  it("reads an automation that sends without a delay", () => {
    const source = `resend:\n  - ${template}\n  - ${automation}`;

    expect(parseSetup(source).resend[1]).not.toHaveProperty("delay");
  });

  it.each([
    "1 second",
    "90 seconds",
    "1 minute",
    "30 minutes",
    "2 hours",
    "3 days",
    "1 week",
  ])("reads a delay of %s", (duration) => {
    expect(parseSetup(delay(duration)).resend[1]).toMatchObject({
      delay: duration,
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
    expect(parseSetup(`resend:\n  - ${template}`)).toEqual({
      questions: [],
      resend: [
        {
          kind: "template",
          template: "welcome",
          subject: "hello",
          html: "welcome.html",
        },
      ],
    });
  });

  it("leaves the variables that resend fills", () => {
    const subject = "hi {{{USER_FIRST_NAME}}}";
    const source = `resend:\n  - { template: welcome, subject: "${subject}", html: welcome.html }`;

    expect(parseSetup(source).resend[0]).toMatchObject({ subject });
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
      "resend:\n  - { template: welcome, subject: a, html: a.html, automation: a }",
      'Unrecognized key: "automation"',
    ],
    [
      "a template without a subject",
      "resend:\n  - { template: welcome, html: welcome.html }",
      "at resend[0].subject",
    ],
    [
      "a template without an email",
      "resend:\n  - { template: welcome, subject: hello }",
      "at resend[0].html",
    ],
    [
      "a template with a name that resend refuses",
      `resend:\n  - { template: ${"w".repeat(51)}, subject: a, html: a.html }`,
      "at resend[0].template",
    ],
    [
      "an email in another directory",
      "resend:\n  - { template: welcome, subject: a, html: ../welcome.html }",
      "expected the name of an html file next to setup.yaml",
    ],
    [
      "an email that is not html",
      "resend:\n  - { template: welcome, subject: a, html: welcome.md }",
      "expected the name of an html file next to setup.yaml",
    ],
    [
      "a subject with a placeholder that no question answers",
      "resend:\n  - { template: welcome, subject: 'hi {{name}}', html: a.html }",
      'no question has the id "name"',
    ],
    [
      "an automation without a trigger",
      `resend:\n  - ${template}\n  - { automation: a, send: welcome, from: a@b.co }`,
      "at resend[1].trigger",
    ],
    [
      "an automation without a sender",
      `resend:\n  - ${template}\n  - { automation: a, trigger: b, send: welcome }`,
      "at resend[1].from",
    ],
    [
      "a sender with a placeholder that no question answers",
      `resend:\n  - ${template}\n  - { automation: a, trigger: b, send: welcome, from: '{{from}}' }`,
      'no question has the id "from"',
    ],
    [
      "an automation that sends a template that is not created",
      `resend:\n  - ${automation}`,
      'no template named "welcome" is created',
    ],
    ["a delay without a unit", delay("60"), invalidDelay],
    ["a delay with a short unit", delay("1m"), invalidDelay],
    ["a delay of no time", delay("0 minutes"), invalidDelay],
    ["a delay that is not a duration", delay("a while"), invalidDelay],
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
