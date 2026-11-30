import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { parseSetup } from "@skills/setup/parse-setup";
import { runResendSetup } from "./run-resend-setup";

type Call = Readonly<{ method: string; path: string; body?: unknown }>;

type Template = Readonly<{ id: string; alias: string; status: string }>;

type Automation = Readonly<{ id: string; name: string }>;

type Refusal = Readonly<{ status: number; message: string }>;

type Seed = Readonly<{
  domains?: readonly Readonly<{ name: string; status: string }>[];
  templates?: readonly Template[];
  events?: readonly string[];
  automations?: readonly Automation[];
  refusals?: Readonly<Record<string, Refusal>>;
}>;

const client = {
  id: "client",
  secret: "secret",
  url: "https://resend.test",
  apiUrl: "https://api.resend.test",
};

const token = "access-token";

const setup = parseSetup(`
questions:
  - { id: product_name, label: product name, type: text }
  - { id: from, label: send from, type: email }
  - { id: cta_url, label: link, type: url }
resend:
  - template: welcome
    subject: Welcome to {{product_name}}
    html: welcome.html
  - automation: welcome
    trigger: user.signed_up
    send: welcome
    from: "{{product_name}} <{{from}}>"
`);

const delayed = {
  ...setup,
  resend: setup.resend.map((entity) =>
    entity.kind === "automation" ? { ...entity, delay: "1 minute" } : entity,
  ),
};

const answers = {
  product_name: "Acme",
  from: "welcome@acme.com",
  cta_url: "https://acme.com/start?ref=welcome&plan=pro",
};

const emails = {
  "welcome.html":
    '<p>Welcome to {{product_name}}</p><a href="{{cta_url}}">Start</a><a href="{{{RESEND_UNSUBSCRIBE_URL}}}">Unsubscribe</a>',
};

const startResend = ({
  domains = [{ name: "acme.com", status: "verified" }],
  templates: seededTemplates = [],
  events: seededEvents = [],
  automations: seededAutomations = [],
  refusals = {},
}: Seed = {}) => {
  const calls: Call[] = [];
  const templates = [...seededTemplates];
  const events = [...seededEvents];
  const automations = [...seededAutomations];

  const answer = (method: string, path: string, body: unknown): Response => {
    const refusal = refusals[`${method} ${path}`];
    const [, resource, name, action] = path.split("?")[0]?.split("/") ?? [];

    if (refusal) {
      return Response.json(
        { name: "validation_error", message: refusal.message },
        { status: refusal.status },
      );
    }

    if (method === "GET" && resource === "domains") {
      return Response.json({ object: "list", has_more: false, data: domains });
    }

    if (method === "GET" && resource === "templates") {
      const found = templates.find(({ alias }) => alias === name);

      return found
        ? Response.json(found)
        : Response.json({ message: "Template not found" }, { status: 404 });
    }

    if (method === "POST" && resource === "templates" && action) {
      const index = templates.findIndex(({ id }) => id === name);

      templates[index] = { ...templates[index], status: "published" };

      return Response.json({ object: "template", id: name });
    }

    if (method === "POST" && resource === "templates") {
      const { alias } = body as { alias: string };
      const id = `template-${templates.length + 1}`;

      templates.push({ id, alias, status: "draft" });

      return Response.json({ object: "template", id }, { status: 201 });
    }

    if (method === "GET" && resource === "events") {
      return events.includes(decodeURIComponent(name ?? ""))
        ? Response.json({ object: "event", id: "event-1" })
        : Response.json({ message: "Event not found" }, { status: 404 });
    }

    if (method === "POST" && resource === "events") {
      events.push((body as { name: string }).name);

      return Response.json({ object: "event", id: "event-1" }, { status: 201 });
    }

    if (method === "GET" && resource === "automations") {
      return Response.json({
        object: "list",
        has_more: false,
        data: automations,
      });
    }

    if (method === "POST" && resource === "automations") {
      const id = `automation-${automations.length + 1}`;

      automations.push({ id, name: (body as { name: string }).name });

      return Response.json({ object: "automation", id }, { status: 201 });
    }

    return Response.json({ message: "not found" }, { status: 404 });
  };

  spyOn(globalThis, "fetch").mockImplementation((async (
    input: string | URL | Request,
    init?: RequestInit,
  ) => {
    const method = init?.method ?? "GET";
    const path = String(input).replace(client.apiUrl, "");
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    const headers = new Headers(init?.headers);

    calls.push(body === undefined ? { method, path } : { method, path, body });

    return headers.get("Authorization") === `Bearer ${token}`
      ? answer(method, path, body)
      : Response.json({ message: "The access token expired" }, { status: 401 });
  }) as typeof fetch);

  return {
    calls,
    writes: () => calls.filter(({ method }) => method !== "GET"),
  };
};

const run = (given: Partial<Parameters<typeof runResendSetup>[0]> = {}) =>
  runResendSetup({ client, token, setup, answers, emails, ...given });

afterEach(() => {
  spyOn(globalThis, "fetch").mockRestore();
  spyOn(console, "error").mockRestore();
});

describe("runResendSetup", () => {
  it("creates and publishes the template, then the event and the automation", async () => {
    const resend = startResend();

    await run();

    expect(resend.calls.map(({ method, path }) => `${method} ${path}`)).toEqual(
      [
        "GET /domains",
        "GET /templates/welcome",
        "POST /templates",
        "POST /templates/template-1/publish",
        "GET /events/user.signed_up",
        "POST /events",
        "GET /automations?limit=100",
        "POST /automations",
      ],
    );
  });

  it("links to what it created, in the order of the setup", async () => {
    startResend();

    expect(await run()).toEqual({
      status: "created",
      entities: [
        {
          kind: "template",
          name: "welcome",
          url: "https://resend.test/templates/template-1",
          isNew: true,
        },
        {
          kind: "automation",
          name: "welcome",
          url: "https://resend.test/automations/automation-1/editor",
          isNew: true,
        },
      ],
    });
  });

  it("fills the email with the answers, escaped for html", async () => {
    const resend = startResend();

    await run({
      answers: { ...answers, product_name: 'A&B <"Co"> {{{EMAIL}}}' },
    });

    expect(resend.writes()[0]?.body).toEqual({
      name: "welcome",
      alias: "welcome",
      subject: 'Welcome to A&B <"Co"> {{{EMAIL}}}',
      html: '<p>Welcome to A&amp;B &lt;&quot;Co&quot;&gt; &#123;&#123;&#123;EMAIL&#125;&#125;&#125;</p><a href="https://acme.com/start?ref=welcome&amp;plan=pro">Start</a><a href="{{{RESEND_UNSUBSCRIBE_URL}}}">Unsubscribe</a>',
    });
  });

  it("creates the automation turned off, sending the template from the sender", async () => {
    const resend = startResend();

    await run();

    expect(resend.writes().at(-1)?.body).toEqual({
      name: "welcome",
      status: "disabled",
      steps: [
        {
          key: "start",
          type: "trigger",
          config: { event_name: "user.signed_up" },
        },
        {
          key: "send",
          type: "send_email",
          config: {
            template: { id: "welcome" },
            from: "Acme <welcome@acme.com>",
          },
        },
      ],
      connections: [{ from: "start", to: "send" }],
    });
  });

  it("waits before it sends when the setup has a delay", async () => {
    const resend = startResend();

    await run({ setup: delayed });

    expect(resend.writes().at(-1)?.body).toEqual({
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
            from: "Acme <welcome@acme.com>",
          },
        },
      ],
      connections: [
        { from: "start", to: "wait" },
        { from: "wait", to: "send" },
      ],
    });
  });

  it("creates nothing that is already there", async () => {
    const resend = startResend({
      templates: [{ id: "template-9", alias: "welcome", status: "published" }],
      events: ["user.signed_up"],
      automations: [{ id: "automation-9", name: "welcome" }],
    });

    const result = await run();

    expect(resend.writes()).toEqual([]);
    expect(result).toMatchObject({
      status: "created",
      entities: [
        { url: "https://resend.test/templates/template-9", isNew: false },
        {
          url: "https://resend.test/automations/automation-9/editor",
          isNew: false,
        },
      ],
    });
  });

  it("publishes a template that was left as a draft", async () => {
    const resend = startResend({
      templates: [{ id: "template-9", alias: "welcome", status: "draft" }],
    });

    await run();

    expect(resend.writes()[0]).toEqual({
      method: "POST",
      path: "/templates/template-9/publish",
    });
  });

  it("goes on when the event was created in the meantime", async () => {
    startResend({
      refusals: {
        "POST /events": {
          status: 409,
          message: "There is already an event with this name.",
        },
      },
    });

    expect(await run()).toMatchObject({ status: "created" });
  });

  it.each([
    [
      "a domain that is not in the account",
      [],
      "acme.com isn't one of your domains in resend. send from a domain you verified.",
    ],
    [
      "a domain that is not verified",
      [{ name: "acme.com", status: "pending" }],
      "acme.com isn't verified for sending in resend yet. verify it, or send from another domain.",
    ],
  ])(
    "creates nothing when the sender is on %s",
    async (_, domains, problem) => {
      const resend = startResend({ domains });

      expect(await run()).toEqual({ status: "refused", problem });
      expect(resend.writes()).toEqual([]);
    },
  );

  it("says what resend refused", async () => {
    spyOn(console, "error").mockImplementation(() => {});
    startResend({
      refusals: {
        "POST /automations": {
          status: 422,
          message: 'The domain "acme.com" is not verified.',
        },
      },
    });

    expect(await run()).toEqual({
      status: "failed",
      error:
        'the automation welcome couldn\'t be created. resend said: The domain "acme.com" is not verified.',
    });
  });

  it("does not create the automation when the template failed", async () => {
    spyOn(console, "error").mockImplementation(() => {});
    const resend = startResend({
      refusals: {
        "POST /templates": { status: 500, message: "An unexpected error" },
      },
    });

    expect(await run()).toEqual({
      status: "failed",
      error: "the template welcome couldn't be created. try again.",
    });
    expect(resend.calls.map(({ path }) => path)).not.toContain("/automations");
  });

  it("asks to connect again when resend refuses the token", async () => {
    spyOn(console, "error").mockImplementation(() => {});
    const resend = startResend();

    expect(await run({ token: "expired" })).toEqual({ status: "disconnected" });
    expect(resend.writes()).toEqual([]);
  });

  it("fails without calling resend when an email was not read", async () => {
    spyOn(console, "error").mockImplementation(() => {});
    const resend = startResend();

    expect(await run({ emails: {} })).toEqual({
      status: "failed",
      error: "the setup couldn't start. try again.",
    });
    expect(resend.calls).toEqual([]);
  });
});
