import { describe, expect, it } from "bun:test";
import { renderEmail } from "./render-email";
import type { Email, EmailTheme } from "./schema";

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

const email = (blocks: Email["blocks"]): Email => ({
  from: { name: "Ana", email: "ana@acme.com" },
  subject: "Welcome",
  previewText: "Hello",
  blocks,
  footer: "Acme, Inc.",
});

describe("renderEmail", () => {
  it("escapes markup in every piece of content", () => {
    const html = renderEmail(
      {
        ...email([
          { type: "text", text: `<script>alert(1)</script>` },
          { type: "button", label: `"><img src=x>`, url: "https://acme.com" },
        ]),
        subject: "</title><script>",
        footer: "<b>bold</b>",
      },
      { ...theme, brand: "<i>Acme</i>" },
    );

    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<b>");
    expect(html).not.toContain("<i>");
  });

  it.each([
    ["a script link", "javascript:alert(1)"],
    ["a data link", "data:text/html,<script>alert(1)</script>"],
    ["a link that breaks out of its attribute", `https://acme.com" onclick="x`],
    ["a link with a space", "https://acme.com/a b"],
  ])("makes %s inert", (_, url) => {
    const html = renderEmail(
      email([
        { type: "button", label: "Go", url },
        { type: "list", items: [{ text: "One", url }] },
      ]),
      theme,
    );

    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("data:text");
    expect(html).not.toContain(`onclick="`);
    expect(html.match(/href="#"/g)).toHaveLength(3);
  });

  it("keeps web links, bold text, and line breaks", () => {
    const html = renderEmail(
      email([
        { type: "text", text: "**P.S.** one\ntwo" },
        { type: "button", label: "Go", url: "https://acme.com/start?a=1&b=2" },
      ]),
      theme,
    );

    expect(html).toContain("<strong>P.S.</strong> one<br>two");
    expect(html).toContain(`href="https://acme.com/start?a=1&#38;b=2"`);
  });
});
