import { describe, expect, it } from "bun:test";
import { readDial, tune, turn } from "./dials";
import type { Dial, EmailTheme } from "./schema";

const theme: EmailTheme = {
  brand: "Acme",
  font: "sans",
  headingFont: "serif",
  background: "#ffffff",
  surface: "#ffffff",
  text: "#111111",
  muted: "#777777",
  accent: "#c8451f",
  onAccent: "#ffffff",
  align: "left",
  header: "wordmark",
  button: "solid",
  radius: 6,
  spacing: 36,
  fontSize: 16,
};

const corners: Dial = {
  id: "corners",
  label: "Corners",
  type: "slider",
  bind: "radius",
  min: 0,
  max: 24,
};

const send: Dial = {
  id: "send",
  label: "Send",
  type: "radial",
  value: "1m",
  options: [
    { id: "now", label: "Now" },
    { id: "1m", label: "1 minute" },
  ],
};

describe("tune", () => {
  it("applies bound dials and leaves unbound ones to the agent", () => {
    expect(tune(theme, [corners, send], { corners: 18, send: "now" })).toEqual({
      ...theme,
      radius: 18,
    });
  });

  it.each([
    ["out of range", 400],
    ["of the wrong type", "round"],
  ])("keeps the theme when a value is %s", (_, value) => {
    expect(tune(theme, [corners], { corners: value })).toEqual(theme);
  });
});

describe("readDial", () => {
  it("prefers the user's value, then the theme, then the default", () => {
    expect(readDial(corners, { corners: 2 }, theme)).toBe(2);
    expect(readDial(corners, {}, theme)).toBe(6);
    expect(readDial(send, {}, theme)).toBe("1m");
    expect(readDial(corners, {})).toBeUndefined();
  });
});

describe("turn", () => {
  const draft = {
    email: {
      from: { name: "Ana", email: "ana@acme.com" },
      subject: "Welcome",
      previewText: "",
      blocks: [],
      footer: "",
    },
    theme,
    dials: {},
  };

  it("restyles the email when the dial is bound", () => {
    expect(turn(draft, corners, 20)).toEqual({
      ...draft,
      theme: { ...theme, radius: 20 },
    });
  });

  it("keeps the value for the agent when it is not", () => {
    expect(turn(draft, send, "now")).toEqual({
      ...draft,
      dials: { send: "now" },
    });
  });
});
