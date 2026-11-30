type Refusal = "unavailable" | "unread";

type ContentType = "text/markdown" | "text/plain";

const refusals = {
  unavailable: {
    status: 404,
    body: "There is nothing for an agent at this link. Do not guess what it would say. Stop, and tell the person who sent you here that the link did not work.\n",
  },
  unread: {
    status: 503,
    body: "This could not be read just now. Fetch the link again in a moment. If it keeps failing, do not guess what it says. Stop, and tell the person who sent you here.\n",
  },
} satisfies Record<Refusal, Readonly<{ status: number; body: string }>>;

export const respondToAgent = (
  body: string,
  contentType: ContentType = "text/markdown",
  status = 200,
): Response =>
  new Response(body, {
    status,
    headers: {
      "Content-Type": `${contentType}; charset=utf-8`,
      "X-Content-Type-Options": "nosniff",
    },
  });

export const refuseAgent = (refusal: Refusal): Response =>
  respondToAgent(
    refusals[refusal].body,
    "text/markdown",
    refusals[refusal].status,
  );

export const refuseUnconnected = (setupUrl: string): Response =>
  respondToAgent(
    `This link does not name the GitHub repository that holds the code, so there is nothing to follow here. Do not use the folder you are in instead, and do not guess a repository. Stop, and tell the person who sent you here: they have to open ${setupUrl}, choose "copy for your agent", connect their accounts and choose the repository there, then send you the prompt that it copies.\n`,
    "text/markdown",
    400,
  );
