type Registration = Readonly<{
  name: string;
  origin: string;
  productionOrigin?: string;
}>;

export const buildGithubManifest = ({
  name,
  origin,
  productionOrigin,
}: Registration) => {
  const home = productionOrigin ?? origin;
  const origins = productionOrigin ? [origin, productionOrigin] : [origin];

  return {
    name,
    url: home,
    hook_attributes: { url: `${home}/api/github/webhook`, active: false },
    redirect_url: `${origin}/api/setup/github/callback`,
    callback_urls: origins.map((each) => `${each}/api/auth/github/callback`),
    public: false,
    default_permissions: {
      contents: "write",
      metadata: "read",
      pull_requests: "write",
    },
    default_events: [],
  };
};
