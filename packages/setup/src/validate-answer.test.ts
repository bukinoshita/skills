import { describe, expect, it } from "bun:test";
import { validateAnswer } from "./validate-answer";

const emptyAnswer = "enter an answer.";
const severalLines = "enter a single line.";
const invalidEmail = "enter a valid email address.";
const invalidLink = "enter a link that starts with https://";

describe("validateAnswer", () => {
  it.each([
    ["a name", "text", "Acme"],
    ["a name surrounded by spaces", "text", "  Acme  "],
    ["an address", "email", "welcome@acme.com"],
    ["an address surrounded by spaces", "email", " welcome@acme.com "],
    ["an https link", "url", "https://acme.com/projects/new?ref=welcome"],
    ["an http link", "url", "http://acme.com"],
    ["a link to a local server", "url", "http://localhost:3000/projects"],
  ] as const)("accepts %s", (_, type, answer) => {
    expect(validateAnswer({ type }, answer)).toBeUndefined();
  });

  it.each([
    ["an empty answer", "text", "", emptyAnswer],
    ["an answer of only spaces", "text", "   ", emptyAnswer],
    ["an answer on two lines", "text", "Acme\nResend", severalLines],
    ["an empty address", "email", "", invalidEmail],
    ["an address without a domain", "email", "welcome", invalidEmail],
    ["an address without a tld", "email", "welcome@acme", invalidEmail],
    ["an address with a name", "email", "Acme <hi@acme.com>", invalidEmail],
    ["an address on two lines", "email", "hi@acme.com\nbcc:x", severalLines],
    ["an empty link", "url", "", invalidLink],
    ["a link without a protocol", "url", "acme.com", invalidLink],
    ["a link without a host", "url", "https://", invalidLink],
    ["a link with a space", "url", "https://ac me.com", invalidLink],
    ["a link that is not to the web", "url", "ftp://acme.com", invalidLink],
    ["a script link", "url", "javascript:alert(1)", invalidLink],
    ["a link on two lines", "url", "https://acme.com\n.evil.com", severalLines],
  ] as const)("refuses %s", (_, type, answer, refusal) => {
    expect(validateAnswer({ type }, answer)).toBe(refusal);
  });
});
