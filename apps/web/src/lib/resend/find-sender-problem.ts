export type ResendDomain = Readonly<{
  name: string;
  status: string;
  capabilities?: Readonly<{ sending?: string }>;
}>;

export const sendingStatuses = [
  "verified",
  "partially_verified",
  "partially_failed",
];

const getDomainName = (from: string): string =>
  from
    .slice(from.lastIndexOf("@") + 1)
    .replace(/>.*$/, "")
    .trim()
    .toLowerCase();

export const findSenderProblem = (
  from: string,
  domains: readonly ResendDomain[],
): string | undefined => {
  const name = getDomainName(from);
  const domain = domains.find((each) => each.name.toLowerCase() === name);

  if (!domain) {
    return `${name} isn't one of your domains in resend. send from a domain you verified.`;
  }

  return sendingStatuses.includes(domain.status) &&
    domain.capabilities?.sending !== "disabled"
    ? undefined
    : `${name} isn't verified for sending in resend yet. verify it, or send from another domain.`;
};
