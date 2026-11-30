import { describe, expect, it } from "bun:test";
import { parseSetup } from "@skills/setup/parse-setup";
import { describeResendSetup } from "./describe-resend-setup";

const template = "{ template: welcome, subject: hello, html: welcome.html }";

const describeAutomation = (timing: string): string =>
  describeResendSetup(
    parseSetup(
      `resend:\n  - ${template}\n  - { automation: welcome, ${timing}, send: welcome, from: hi@acme.com }`,
    ),
  );

describe("describeResendSetup", () => {
  it("says which event makes the automation send the template", () => {
    expect(describeAutomation("trigger: user.signed_up")).toContain(
      '- The automation "welcome" sends the email template "welcome" when the event "user.signed_up" is sent. It stays turned off until the owner turns it on.',
    );
  });

  it("says how long the automation waits before it sends", () => {
    expect(
      describeAutomation("trigger: user.signed_up, delay: 1 minute"),
    ).toContain(
      '- The automation "welcome" sends the email template "welcome" 1 minute after the event "user.signed_up" is sent. It stays turned off until the owner turns it on.',
    );
  });

  it("explains how to send the event", () => {
    expect(describeAutomation("trigger: user.signed_up")).toContain(
      "POST https://api.resend.com/events/send",
    );
  });

  it("says how to set up resend in a project that does not use it yet", () => {
    const context = describeAutomation("trigger: user.signed_up");

    expect(context).toContain(
      "When the project does not use Resend yet, set it up in the same change:\n- Send the HTTP request, so that the change adds no package.",
    );
    expect(context).toContain(
      "When the variable is not set, the app must still work: it skips the event and logs that.",
    );
    expect(context).toContain(
      "Say in the pull request that RESEND_API_KEY has to be set where the app runs",
    );
  });

  it("keeps the api key on a server", () => {
    expect(describeAutomation("trigger: user.signed_up")).toContain(
      "Send it from code that runs on a server. An API key must never be in code that runs in a browser or on a device. If the project has no code on a server, do not make the change, and say why.",
    );
  });

  it("gives every header that resend asks of an http request", () => {
    expect(describeAutomation("trigger: user.signed_up")).toContain(
      'with the headers "Authorization: Bearer <api key>", "Content-Type: application/json" and "User-Agent: <the name of the app>"',
    );
  });

  it("says that nothing is set up when the setup has no automation", () => {
    expect(describeResendSetup(parseSetup("pr: fix the readme"))).toBe(
      "Nothing is set up in Resend.",
    );
  });
});
