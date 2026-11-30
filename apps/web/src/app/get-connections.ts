"use server";

import { fetchGithubRepositories } from "@/lib/github/fetch-github-repositories";
import { getGithubApp } from "@/lib/github/get-github-app";
import {
  forgetGithubConnection,
  readGithubConnection,
} from "@/lib/github/github-connection";
import { getResendClient } from "@/lib/resend/get-resend-client";
import { readResendConnection } from "@/lib/resend/resend-connection";

type ResendStatus = Readonly<{
  status: "connected" | "disconnected" | "unconfigured";
}>;

type GithubStatus =
  | Readonly<{
      status: "connected";
      login: string;
      repositories: readonly string[];
      installUrl: string;
    }>
  | Readonly<{ status: "disconnected" | "unconfigured" | "failed" }>;

export type Connections = Readonly<{
  resend: ResendStatus;
  github: GithubStatus;
}>;

const getResendStatus = async (): Promise<ResendStatus> => {
  if (!getResendClient()) {
    return { status: "unconfigured" };
  }

  const connection = await readResendConnection();

  return { status: connection ? "connected" : "disconnected" };
};

const getGithubStatus = async (): Promise<GithubStatus> => {
  const app = getGithubApp();

  if (!app) {
    return { status: "unconfigured" };
  }

  const connection = await readGithubConnection();

  if (!connection) {
    return { status: "disconnected" };
  }

  try {
    const repositories = await fetchGithubRepositories(
      app.apiUrl,
      connection.accessToken,
    );

    if (!repositories) {
      await forgetGithubConnection();

      return { status: "disconnected" };
    }

    return {
      status: "connected",
      login: connection.login,
      repositories,
      installUrl: `${app.url}/apps/${app.slug}/installations/new`,
    };
  } catch (error) {
    console.error("[get-connections] failed to list the repositories", {
      login: connection.login,
      error: error instanceof Error ? error.message : error,
    });

    return { status: "failed" };
  }
};

export const getConnections = async (): Promise<Connections> => {
  const [resend, github] = await Promise.all([
    getResendStatus(),
    getGithubStatus(),
  ]);

  return { resend, github };
};
