"use server";

import { getAgentModel } from "@/lib/agent/get-agent-model";
import { fetchGithubRepositories } from "@/lib/github/fetch-github-repositories";
import { getGithubApp } from "@/lib/github/get-github-app";
import {
  forgetGithubConnection,
  readGithubConnection,
} from "@/lib/github/github-connection";
import {
  type PullRequestRun,
  runPullRequest,
} from "@/lib/github/run-pull-request";
import { describeResendSetup } from "@/lib/resend/describe-resend-setup";
import { readSetup } from "@/lib/skills/read-setup";

export type PullRequestOpening = PullRequestRun;

const failed: PullRequestOpening = {
  status: "failed",
  error: "the pull request couldn't be opened.",
};

export const openPullRequest = async (
  skill: string,
  repository: unknown,
): Promise<PullRequestOpening> => {
  const app = getGithubApp();
  const reading = await readSetup(skill);
  const task = reading.status === "read" ? reading.setup.pr : undefined;

  if (!app || reading.status !== "read" || !task) {
    console.error("[open-pull-request] refused to start", {
      skill,
      hasApp: Boolean(app),
      reading: reading.status,
      hasTask: Boolean(task),
    });

    return failed;
  }

  const connection = await readGithubConnection();

  if (!connection) {
    return { status: "disconnected" };
  }

  try {
    const access = { apiUrl: app.apiUrl, token: connection.accessToken };
    const repositories = await fetchGithubRepositories(
      access.apiUrl,
      access.token,
    );

    if (!repositories) {
      await forgetGithubConnection();

      return { status: "disconnected" };
    }

    if (typeof repository !== "string" || !repositories.includes(repository)) {
      console.warn("[open-pull-request] refused repository", {
        skill,
        login: connection.login,
        repository,
      });

      return {
        status: "failed",
        error: "the github app can't reach that repository.",
      };
    }

    const run = await runPullRequest({
      access,
      model: getAgentModel(),
      repository,
      branch: `skills/${skill}`,
      task,
      context: describeResendSetup(reading.setup),
      footer: `opened by the one click setup of the ${skill} skill.`,
    });

    if (run.status === "disconnected") {
      await forgetGithubConnection();
    }

    console.info("[open-pull-request] finished", {
      skill,
      repository,
      status: run.status,
    });

    return run;
  } catch (error) {
    console.error("[open-pull-request] failed to reach github", {
      skill,
      error: error instanceof Error ? error.message : error,
    });

    return failed;
  }
};
