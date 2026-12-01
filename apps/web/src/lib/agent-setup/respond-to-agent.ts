type Refusal = "unavailable" | "unread" | "unconnected";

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
  unconnected: {
    status: 503,
    body: "This setup reaches the code through a GitHub app, and this site has none yet. Do not use another access to GitHub instead, and do not guess what this page would say. Stop, and tell the person who sent you here: only the people who run this site can set the app up.\n",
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
