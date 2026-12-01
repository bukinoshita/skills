import { describe, expect, it } from "bun:test";
import { buildGithubManifest } from "./build-github-manifest";

const origin = "http://localhost:3001";
const productionOrigin = "https://skills.example.com";

describe("buildGithubManifest", () => {
  it("asks for what opening a pull request needs", () => {
    const manifest = buildGithubManifest({ name: "skills", origin });

    expect(manifest.default_permissions).toEqual({
      contents: "write",
      metadata: "read",
      pull_requests: "write",
    });
  });

  it("creates an app that any account can install, an organization too", () => {
    expect(buildGithubManifest({ name: "skills", origin }).public).toBe(true);
  });

  it("does not turn webhooks on", () => {
    const manifest = buildGithubManifest({ name: "skills", origin });

    expect(manifest.hook_attributes.active).toBe(false);
    expect(manifest.default_events).toEqual([]);
  });

  it("comes back to where the app was created", () => {
    const manifest = buildGithubManifest({
      name: "skills",
      origin,
      productionOrigin,
    });

    expect(manifest.redirect_url).toBe(
      "http://localhost:3001/api/setup/github/callback",
    );
  });

  it("lets people sign in from where it was created", () => {
    const manifest = buildGithubManifest({ name: "skills", origin });

    expect(manifest.callback_urls).toEqual([
      "http://localhost:3001/api/auth/github/callback",
    ]);
    expect(manifest.url).toBe(origin);
  });

  it("lets people sign in from production too", () => {
    const manifest = buildGithubManifest({
      name: "skills",
      origin,
      productionOrigin,
    });

    expect(manifest.callback_urls).toEqual([
      "http://localhost:3001/api/auth/github/callback",
      "https://skills.example.com/api/auth/github/callback",
    ]);
    expect(manifest.url).toBe(productionOrigin);
  });
});
