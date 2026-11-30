import type { Direction, Facts, Voice } from "./welcome-email.content";
import type { Email } from "../schema";

// SAMPLE CONTENT for a made-up product. It stands in for the two things a
// live agent supplies: what it learned by reading the repository, and the
// copy a model writes. Nothing here is part of the flow, and none of it
// should be taken as true of a real product.

const importUrl = "https://app.fieldnote.example/import";
const footer =
  "Fieldnote, Inc.\nYou're receiving this because you created a Fieldnote account.";
const ana = { name: "Ana Ribeiro", email: "ana@fieldnote.example" };

// What an agent would report after reading the codebase.
export const sampleFacts: Facts = {
  name: "Fieldnote",
  what: "A research repository that turns customer interview recordings into highlights a team can share.",
  audience: "Product managers and designers at small product teams",
  why: "They have hours of recordings and no time to rewatch them, so insights get lost.",
  value: "Seeing highlights from their first imported interview",
  action: importUrl,
  setup: "Inviting teammates and connecting a calendar are setup",
  voice: "Plain, warm, first person. Short sentences.",
  example: "“Stop losing what your customers told you.”",
  ink: "#1b1b18",
  paper: "#f6f3ec",
  accent: "#c8451f",
  type: "Serif headings, system sans for body",
  logo: "Wordmark only, no symbol",
  domain: "fieldnote.example, verified in Resend",
  existing: "An “onboarding” topic. No welcome email yet.",
  signup: "createUser() in src/server/users.ts",
  founder: "Ana Ribeiro, co-founder",
};

const text = (...paragraphs: string[]): Email["blocks"] =>
  paragraphs.map((paragraph) => ({ type: "text", text: paragraph }));

type Shape = { readonly casual: boolean; readonly length: -1 | 0 | 1 };

const emails: Record<string, (shape: Shape) => Email> = {
  "founder-note": ({ casual, length }) => ({
    from: ana,
    replyTo: ana.email,
    subject: "Why we built Fieldnote",
    previewText: "And the one thing worth doing in your first five minutes.",
    blocks: [
      ...text(
        casual ? "Hey," : "Hello,",
        "I'm Ana, one of the founders of Fieldnote.",
      ),
      ...(length < 0
        ? []
        : text(
            "We built it after losing the same customer insight three times. It was sitting in a recording nobody had time to rewatch.",
          )),
      ...(length > 0
        ? text(
            "So Fieldnote listens for you. It finds the moments that matter in a recording and turns each one into a highlight with a link.",
          )
        : []),
      ...text(
        "The fastest way to see what Fieldnote does is to give it one interview. Upload a recording and you'll have highlights you can share in about five minutes.",
      ),
      { type: "button", label: "Import your first interview", url: importUrl },
      ...text(
        "**P.S. What are you trying to learn from your customers right now?** Hit reply and tell me. I read every answer.",
        casual ? "Ana" : "Ana Ribeiro\nCo-founder, Fieldnote",
      ),
    ],
    footer,
  }),
  "five-minutes": ({ casual, length }) => ({
    from: { name: "Fieldnote", email: "hello@fieldnote.example" },
    replyTo: "hello@fieldnote.example",
    subject: "Your first highlight in five minutes",
    previewText: "Three steps from a raw recording to something you can share.",
    blocks: [
      { type: "heading", text: "Welcome to Fieldnote" },
      ...text(
        casual
          ? "You're three steps away from your first shareable insight."
          : "Your first shareable insight is three steps away.",
      ),
      {
        type: "list",
        items: [
          { text: "Import an interview recording", url: importUrl },
          { text: "Review the highlights Fieldnote suggests" },
          { text: "Share one with your team" },
        ],
      },
      ...(length > 0
        ? text(
            "Most teams start with a recording they already have. A thirty-minute interview is plenty.",
          )
        : []),
      { type: "button", label: "Import an interview", url: importUrl },
      ...(length < 0
        ? []
        : text("Stuck? Reply to this email and a person on our team will help.")),
    ],
    footer,
  }),
  "one-question": ({ casual, length }) => ({
    from: ana,
    replyTo: ana.email,
    subject: "What are you trying to learn?",
    previewText: "One question, and I read every reply.",
    blocks: [
      ...text(
        casual ? "Hey," : "Hello,",
        "I'm Ana, one of the founders of Fieldnote. Thanks for signing up.",
        "**One question: what are you trying to learn from your customers right now?**",
      ),
      ...(length < 0
        ? []
        : text(
            "Reply with a sentence or two. I'll point you to the fastest way to get there in Fieldnote.",
          )),
      ...(length > 0
        ? text(
            "It can be as rough as “why do people stop using us after a week”. Rough questions are the useful ones.",
          )
        : []),
      ...text("If you'd rather dive in, start by importing one interview."),
      { type: "button", label: "Import an interview", url: importUrl },
      ...text(casual ? "Ana" : "Ana Ribeiro\nCo-founder, Fieldnote"),
    ],
    footer,
  }),
};

const labels = [
  ["founder-note", "Founder's note"],
  ["five-minutes", "Quick start"],
  ["one-question", "One question"],
] as const;

// The copy a model would write: three directions, the recommended one first,
// in the voice asked for.
export const sampleDirections = ({ formality, length }: Voice): Direction[] => {
  const shape: Shape = {
    casual: formality !== "formal",
    length: length === "brief" ? -1 : length === "detailed" ? 1 : 0,
  };

  return labels.flatMap(([id, label]) => {
    const email = emails[id]?.(shape);

    return email ? [{ label, email }] : [];
  });
};
