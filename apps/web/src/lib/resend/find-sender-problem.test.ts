import { describe, expect, it } from "bun:test";
import { findSenderProblem } from "./find-sender-problem";

const domains = [
  { name: "acme.com", status: "verified" },
  { name: "Mail.Acme.com", status: "verified" },
  { name: "send.example.com", status: "verified" },
  { name: "inbound.acme.com", status: "partially_verified" },
  { name: "old.acme.com", status: "partially_failed" },
  { name: "new.acme.com", status: "pending" },
  { name: "draft.acme.com", status: "not_started" },
  { name: "lost.acme.com", status: "failed" },
  { name: "flaky.acme.com", status: "temporary_failure" },
  {
    name: "replies.acme.com",
    status: "verified",
    capabilities: { sending: "disabled" },
  },
];

const unknown = (name: string) =>
  `${name} isn't one of your domains in resend. send from a domain you verified.`;

const unverified = (name: string) =>
  `${name} isn't verified for sending in resend yet. verify it, or send from another domain.`;

describe("findSenderProblem", () => {
  it.each([
    ["an address on a verified domain", "welcome@acme.com"],
    ["an address with a name", "Acme <welcome@acme.com>"],
    ["a name with an at sign", "@cme <welcome@acme.com>"],
    ["a domain in another case", "welcome@ACME.com"],
    ["a domain that resend lists in another case", "welcome@mail.acme.com"],
    ["a domain that only receives partly", "welcome@inbound.acme.com"],
    ["a domain with one feature that failed", "welcome@old.acme.com"],
  ])("accepts %s", (_, from) => {
    expect(findSenderProblem(from, domains)).toBeUndefined();
  });

  it.each([
    ["a domain that is not in the account", "tes@ne.com", unknown("ne.com")],
    [
      "a subdomain that was not added",
      "hi@app.acme.com",
      unknown("app.acme.com"),
    ],
    ["the parent of a domain", "hi@example.com", unknown("example.com")],
    ["a domain being verified", "hi@new.acme.com", unverified("new.acme.com")],
    [
      "a domain never verified",
      "hi@draft.acme.com",
      unverified("draft.acme.com"),
    ],
    ["a domain that failed", "hi@lost.acme.com", unverified("lost.acme.com")],
    [
      "a domain that stopped passing",
      "hi@flaky.acme.com",
      unverified("flaky.acme.com"),
    ],
    [
      "a domain that cannot send",
      "hi@replies.acme.com",
      unverified("replies.acme.com"),
    ],
    [
      "a named address on another domain",
      "Acme <hi@ne.com>",
      unknown("ne.com"),
    ],
  ])("refuses %s", (_, from, problem) => {
    expect(findSenderProblem(from, domains)).toBe(problem);
  });

  it("refuses every address when the account has no domain", () => {
    expect(findSenderProblem("welcome@acme.com", [])).toBe(unknown("acme.com"));
  });
});
