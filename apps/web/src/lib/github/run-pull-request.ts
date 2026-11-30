import type { LanguageModel } from "ai";
import { isMissingModelAccess } from "@/lib/agent/get-agent-model";
import { writePullRequest } from "@/lib/agent/write-pull-request";
import { commitFiles } from "./commit-files";
import { createPullRequest } from "./create-pull-request";
import { fetchCommitSubjects } from "./fetch-commit-subjects";
import { type GithubAccess, readGithubStatus } from "./fetch-github";
import { findPullRequest } from "./find-pull-request";
import { readRepository } from "./read-repository";
import { readRepositoryFile } from "./read-repository-file";
import { searchRepository } from "./search-repository";

type Run = Readonly<{
  access: GithubAccess;
  model: LanguageModel;
  repository: string;
  branch: string;
  task: string;
  context: string;
  footer: string;
}>;

export type PullRequestRun =
  | Readonly<{ status: "opened" | "exists"; url: string; number: number }>
  | Readonly<{ status: "skipped"; reason: string }>
  | Readonly<{ status: "unconfigured" | "disconnected" }>
  | Readonly<{ status: "failed"; error: string }>;

const unauthorized = 401;

export const runPullRequest = async ({
  access,
  model,
  repository,
  branch,
  task,
  context,
  footer,
}: Run): Promise<PullRequestRun> => {
  try {
    const existing = await findPullRequest(access, repository, branch);

    if (existing) {
      return { status: "exists", ...existing };
    }

    const [snapshot, commits] = await Promise.all([
      readRepository(access, repository),
      fetchCommitSubjects(access, repository),
    ]);
    const written = await writePullRequest({
      model,
      task,
      context,
      repository: snapshot,
      commits,
      readFile: ({ sha }) => readRepositoryFile(access, repository, sha),
      search: (query) => searchRepository(access, repository, query),
    });

    if (written.status === "skipped") {
      return written;
    }

    await commitFiles(access, {
      repository: snapshot,
      branch,
      message: written.title,
      files: written.files,
    });

    const opened = await createPullRequest(access, {
      repository: snapshot,
      branch,
      title: written.title,
      body: `${written.description}\n\n${footer}`,
    });

    return { status: "opened", ...opened };
  } catch (error) {
    if (isMissingModelAccess(error)) {
      console.warn("[run-pull-request] the agent has no model access", {
        repository,
      });

      return { status: "unconfigured" };
    }

    console.error("[run-pull-request] failed", {
      repository,
      branch,
      error: error instanceof Error ? error.message : error,
    });

    return readGithubStatus(error) === unauthorized
      ? { status: "disconnected" }
      : { status: "failed", error: "the pull request couldn't be opened." };
  }
};
