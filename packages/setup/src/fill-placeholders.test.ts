import { describe, expect, it } from "bun:test";
import { fillPlaceholders, findPlaceholders } from "./fill-placeholders";

const answers = { product_name: "Acme", cta_url: "https://acme.com/start" };

describe("findPlaceholders", () => {
  it("finds each placeholder once", () => {
    expect(
      findPlaceholders("{{product_name}}: go to {{cta_url}}, {{product_name}}"),
    ).toEqual(["product_name", "cta_url"]);
  });

  it("ignores the spaces around a placeholder", () => {
    expect(findPlaceholders("{{ product_name }}")).toEqual(["product_name"]);
  });

  it.each([
    ["a variable that resend fills", "{{{RESEND_UNSUBSCRIBE_URL}}}"],
    ["a block that resend runs", "{{{#if PLAN}}}pro{{{/if}}}"],
    ["css", "@media (max-width: 600px) { .button { width: 100% } }"],
    ["css without spaces", "@media (max-width:600px){.button{width:100%}}"],
    ["single braces", "{product_name}"],
  ])("finds nothing in %s", (_, source) => {
    expect(findPlaceholders(source)).toEqual([]);
  });
});

describe("fillPlaceholders", () => {
  it("fills the placeholders with the answers", () => {
    expect(
      fillPlaceholders("welcome to {{product_name}}: {{ cta_url }}", answers),
    ).toBe("welcome to Acme: https://acme.com/start");
  });

  it("leaves the variables that resend fills", () => {
    expect(
      fillPlaceholders(
        "{{product_name}} {{{RESEND_UNSUBSCRIBE_URL}}}",
        answers,
      ),
    ).toBe("Acme {{{RESEND_UNSUBSCRIBE_URL}}}");
  });

  it("escapes each answer", () => {
    expect(
      fillPlaceholders(
        "<b>{{product_name}}</b>",
        { product_name: "A&B" },
        (a) => a.replaceAll("&", "&amp;"),
      ),
    ).toBe("<b>A&amp;B</b>");
  });

  it("does not fill a placeholder that came from an answer", () => {
    expect(
      fillPlaceholders("{{product_name}}", {
        product_name: "{{cta_url}}",
        cta_url: "https://acme.com",
      }),
    ).toBe("{{cta_url}}");
  });

  it.each([
    ["a placeholder without an answer", "{{from}}", "from"],
    ["a placeholder named like a builtin", "{{toString}}", "toString"],
    ["a placeholder that is not an id", "{{ product name }}", "product name"],
    ["an empty placeholder", "{{}}", ""],
  ])("refuses %s", (_, source, name) => {
    expect(() => fillPlaceholders(source, answers)).toThrow(
      `nothing answers the placeholder "${name}"`,
    );
  });
});
