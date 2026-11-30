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

  it("says that nothing is set up when the setup has no automation", () => {
    expect(describeResendSetup(parseSetup("pr: fix the readme"))).toBe(
      "Nothing is set up in Resend.",
    );
  });
});
