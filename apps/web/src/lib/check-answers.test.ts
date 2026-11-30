import { describe, expect, it } from "bun:test";
import { checkAnswers } from "./check-answers";

const questions = [
  { id: "product_name", label: "product name", type: "text" },
  { id: "from", label: "send from", type: "email" },
] as const;

describe("checkAnswers", () => {
  it("keeps the answer to each question, without the spaces around it", () => {
    expect(
      checkAnswers(questions, {
        product_name: " Acme ",
        from: "welcome@acme.com",
      }),
    ).toEqual({
      answers: { product_name: "Acme", from: "welcome@acme.com" },
    });
  });

  it("drops what no question asked for", () => {
    expect(
      checkAnswers(questions, {
        product_name: "Acme",
        from: "welcome@acme.com",
        html: "<script>",
      }),
    ).toEqual({
      answers: { product_name: "Acme", from: "welcome@acme.com" },
    });
  });

  it("accepts no answers when there are no questions", () => {
    expect(checkAnswers([], undefined)).toEqual({ answers: {} });
  });

  it.each([
    ["an answer that is refused", { product_name: "Acme", from: "welcome" }],
    ["an answer that is missing", { product_name: "Acme" }],
    ["an answer that is not text", { product_name: "Acme", from: ["a@b.co"] }],
  ])("names the question of %s", (_, given) => {
    expect(checkAnswers(questions, given)).toEqual({
      problem: "send from: enter a valid email address.",
    });
  });

  it.each([
    ["nothing", undefined],
    ["a list", ["Acme", "welcome@acme.com"]],
    ["text", "Acme"],
  ])("refuses %s in place of the answers", (_, given) => {
    expect(checkAnswers(questions, given)).toEqual({
      problem: "product name: enter an answer.",
    });
  });

  it("does not read an answer from the prototype", () => {
    expect(
      checkAnswers([{ id: "constructor", label: "name", type: "text" }], {}),
    ).toEqual({ problem: "name: enter an answer." });
  });
});
