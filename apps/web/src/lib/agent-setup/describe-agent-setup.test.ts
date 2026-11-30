import { describe, expect, it } from "bun:test";
import { parseSetup } from "@skills/setup/parse-setup";
import { describeAgentSetup } from "./describe-agent-setup";

const template = "{ template: welcome, subject: hello, html: welcome.html }";

const welcome = parseSetup(`
questions:
  - { id: product_name, label: product name, type: text, placeholder: acme }
  - id: from
    label: send from
    type: email
    hint: use an address on a domain you verified in resend
  - { id: cta_url, label: where should new users go first?, type: url }
resend:
  - template: welcome
    subject: Welcome to {{product_name}}
    html: welcome.html
  - automation: welcome
    trigger: user.signed_up
    delay: 1 minute
    send: welcome
    from: "{{product_name}} <{{from}}>"
pr: fire user.signed_up where the app creates a user
`);

const onlyCode = parseSetup("pr: fix the readme.");

const onlyResend = parseSetup(`resend:\n  - ${template}`);

const noValues = parseSetup(
  `resend:\n  - ${template}\n  - { automation: welcome, trigger: user.signed_up, send: welcome, from: hi@acme.com }`,
);

const describeSetup = (setup = welcome): string =>
  describeAgentSetup({
    skill: "welcome-emails",
    setup,
    resend: { url: "https://resend.test", apiUrl: "https://api.resend.test" },
    setupUrl: "https://skills.test/",
    getFileUrl: (file) => `https://files.skills.test/welcome-emails/${file}`,
  });

const listSteps = (page: string): readonly string[] =>
  [...page.matchAll(/^## (\d+\. .+)$/gm)].map(([, title]) => title);

const readStep = (page: string, title: string): string =>
  page.split(/^## /m).find((section) => section.startsWith(title)) ?? "";

const readBodies = (page: string): readonly unknown[] =>
  [...page.matchAll(/```json\n([\s\S]*?)\n```/g)].map(([, body]) =>
    JSON.parse(body),
  );

describe("describeAgentSetup", () => {
  it("says what is set up when the agent is done", () => {
    const outcome = readStep(describeSetup(), "What this sets up");

    expect(outcome).toContain('- The email template "welcome", published.');
    expect(outcome).toContain('- The event "user.signed_up".');
    expect(outcome).toContain(
      '- The automation "welcome" sends the email template "welcome" 1 minute after the event "user.signed_up" is sent. It stays turned off until the owner turns it on.',
    );
    expect(outcome).toContain(
      "- fire user.signed_up where the app creates a user.",
    );
  });

  it("goes from the checks to the report, one numbered step at a time", () => {
    expect(listSteps(describeSetup())).toEqual([
      "1. Check before you create anything",
      "2. Find the values",
      "3. Create what is missing in Resend",
      "4. Change the code",
      "5. Open a pull request",
      "6. Report",
    ]);
  });

  it("checks the access to resend before anything is created", () => {
    const check = readStep(describeSetup(), "1. Check");

    expect(check).toContain("The Resend API at `https://api.resend.test`.");
    expect(check).toContain("list the domains: `GET /domains`");
    expect(check).toContain("Keep the list for step 2.");
  });

  it("sends the owner to one click setup when the agent has no access", () => {
    expect(readStep(describeSetup(), "1. Check")).toContain(
      "They can also do this setup in the browser: https://skills.test/",
    );
  });

  it("points to the email on the skills server", () => {
    expect(readStep(describeSetup(), "1. Check")).toContain(
      "Download https://files.skills.test/welcome-emails/welcome.html with a plain HTTP request",
    );
  });

  it("names the hosts to ask an approval for", () => {
    expect(readStep(describeSetup(), "1. Check")).toContain(
      "ask for these at once: `files.skills.test` and `api.resend.test`.",
    );
  });

  it("asks for each value in the format one click setup accepts", () => {
    const values = readStep(describeSetup(), "2. Find the values");

    expect(values).toContain(
      "- `{{product_name}}`: product name. One line of text, such as `acme`.",
    );
    expect(values).toContain(
      "- `{{from}}`: send from. An email address. Use an address on a domain you verified in resend.",
    );
    expect(values).toContain(
      "- `{{cta_url}}`: where should new users go first? A link that starts with `https://`.",
    );
  });

  it("checks the sender against the domains with the values", () => {
    expect(readStep(describeSetup(), "2. Find the values")).toContain(
      'The automation "welcome" sends from `{{product_name}} <{{from}}>`. The part of the address after the `@` must be the exact name of a domain in the list of step 1',
    );
  });

  it("checks the sender in the first step when there is no value to find", () => {
    const page = describeSetup(noValues);

    expect(listSteps(page)).toEqual([
      "1. Check before you create anything",
      "2. Create what is missing in Resend",
      "3. Report",
    ]);
    expect(readStep(page, "1. Check")).toContain(
      'The automation "welcome" sends from `hi@acme.com`.',
    );
  });

  it("creates the template, then the event, then the automation", () => {
    const create = readStep(describeSetup(), "3. Create");
    const places = [
      "`GET /templates/welcome`",
      "`POST /templates`",
      "`POST /templates/<id>/publish`",
      "`GET /events/user.signed_up`",
      "`POST /events`",
      "`GET /automations?limit=100`",
      "`POST /automations`",
    ].map((request) => create.indexOf(request));

    expect(places).not.toContain(-1);
    expect(places).toEqual(places.toSorted((one, other) => one - other));
  });

  it("gives the bodies that one click setup sends", () => {
    expect(readBodies(describeSetup())).toEqual([
      {
        name: "welcome",
        alias: "welcome",
        subject: "Welcome to {{product_name}}",
        html: "<the source of welcome.html, with the values filled in>",
      },
      {
        name: "welcome",
        status: "disabled",
        steps: [
          {
            key: "start",
            type: "trigger",
            config: { event_name: "user.signed_up" },
          },
          { key: "wait", type: "delay", config: { duration: "1 minute" } },
          {
            key: "send",
            type: "send_email",
            config: {
              template: { id: "welcome" },
              from: "{{product_name}} <{{from}}>",
            },
          },
        ],
        connections: [
          { from: "start", to: "wait" },
          { from: "wait", to: "send" },
        ],
      },
    ]);
  });

  it("fills the email the way one click setup escapes it", () => {
    expect(readStep(describeSetup(), "3. Create")).toContain(
      "`&` becomes `&amp;`, `<` becomes `&lt;`, `>` becomes `&gt;`, `\"` becomes `&quot;`, `'` becomes `&#39;`, `{` becomes `&#123;` and `}` becomes `&#125;`",
    );
  });

  it("gives the task with how an application sends the event", () => {
    const change = readStep(describeSetup(), "4. Change the code");

    expect(change).toContain(
      "The task: fire user.signed_up where the app creates a user.",
    );
    expect(change).toContain("POST https://api.resend.com/events/send");
  });

  it("names the branch that one click setup opens", () => {
    expect(readStep(describeSetup(), "5. Open a pull request")).toContain(
      "a new branch named `skills/welcome-emails`",
    );
  });

  it("leaves the last steps to the owner", () => {
    const page = describeSetup();

    expect(readStep(page, "Rules")).toContain(
      "- Leave the automation turned off. Do not send an event or an email, not even to try it.\n- Do not merge the pull request, push to the default branch or deploy.",
    );
    expect(readStep(page, "6. Report")).toContain(
      "  1. Merge the pull request.\n  2. Turn the automation on in Resend.\n  3. Try it once, to check that the email arrives.",
    );
  });

  it("links to what was created in resend", () => {
    expect(readStep(describeSetup(), "6. Report")).toContain(
      "Link each template as `https://resend.test/templates/<id>` and each automation as `https://resend.test/automations/<id>/editor`.",
    );
  });

  it("does not go to resend for a setup that only changes the code", () => {
    const page = describeSetup(onlyCode);

    expect(listSteps(page)).toEqual([
      "1. Check before you create anything",
      "2. Change the code",
      "3. Open a pull request",
      "4. Report",
    ]);
    expect(page).toContain("The task: fix the readme.");
    expect(page).not.toContain("GET /domains");
    expect(page).not.toContain("events/send");
  });

  it("does not change the code for a setup that only creates in resend", () => {
    const page = describeSetup(onlyResend);

    expect(listSteps(page)).toEqual([
      "1. Check before you create anything",
      "2. Create what is missing in Resend",
      "3. Report",
    ]);
    expect(page).toContain("- Do not send an email, not even to try it.");
    expect(page).not.toContain("pull request");
  });
});
