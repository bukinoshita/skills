import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { randomBytes } from "node:crypto";
import { seal, unseal } from "./seal";

const secret = process.env.SESSION_SECRET;

const tamper = (sealed: string, position: number): string => {
  const bytes = Buffer.from(sealed, "base64url");

  bytes.writeUInt8(bytes.readUInt8(position) ^ 1, position);

  return bytes.toString("base64url");
};

describe("seal", () => {
  beforeEach(() => {
    process.env.SESSION_SECRET = randomBytes(32).toString("base64");
  });

  afterEach(() => {
    process.env.SESSION_SECRET = secret ?? "";
  });

  it("opens what it sealed for the same purpose", () => {
    const value = { accessToken: "token ✉️", expiresAt: 1 };

    expect(unseal("session", seal("session", value))).toEqual(value);
  });

  it("hides the value", () => {
    const sealed = seal("session", { accessToken: "plain-text-token" });

    expect(Buffer.from(sealed, "base64url").toString()).not.toContain(
      "plain-text-token",
    );
  });

  it("seals the same value differently each time", () => {
    expect(seal("session", "value")).not.toBe(seal("session", "value"));
  });

  it("does not open a value sealed for another purpose", () => {
    expect(unseal("state", seal("session", "value"))).toBeUndefined();
  });

  it("does not open a value sealed with another secret", () => {
    const sealed = seal("session", "value");

    process.env.SESSION_SECRET = randomBytes(32).toString("base64");

    expect(unseal("session", sealed)).toBeUndefined();
  });

  it.each([
    ["the iv", 0],
    ["the tag", 12],
    ["the content", 28],
  ])("does not open a value with a changed bit in %s", (_, position) => {
    const sealed = seal("session", "value");

    expect(unseal("session", tamper(sealed, position))).toBeUndefined();
  });

  it.each([
    ["an empty text", ""],
    ["a text that is too short", "abc"],
    ["a text that was never sealed", randomBytes(64).toString("base64url")],
  ])("does not open %s", (_, text) => {
    expect(unseal("session", text)).toBeUndefined();
  });

  it("does not open anything without a secret", () => {
    const sealed = seal("session", "value");

    process.env.SESSION_SECRET = "";

    expect(unseal("session", sealed)).toBeUndefined();
  });

  it.each([
    ["missing", ""],
    ["too short", randomBytes(16).toString("base64")],
  ])("refuses to seal with a secret that is %s", (_, value) => {
    process.env.SESSION_SECRET = value;

    expect(() => seal("session", "value")).toThrow("SESSION_SECRET");
  });
});
