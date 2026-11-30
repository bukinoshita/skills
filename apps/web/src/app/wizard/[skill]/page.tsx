import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fixtureAgents } from "@/wizard/fixtures";
import { FixtureWizard } from "../fixture-wizard";

type PageProps = {
  readonly params: Promise<{ skill: string }>;
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = {
  title: "wizard",
};

// owner/name, as github writes it.
const repositoryName = /^[\w.-]+\/[\w.-]+$/;

const Page = async ({ params, searchParams }: PageProps) => {
  const [{ skill }, { repository }] = await Promise.all([params, searchParams]);

  if (!Object.hasOwn(fixtureAgents, skill)) {
    notFound();
  }

  return (
    <FixtureWizard
      skill={skill}
      repository={
        typeof repository === "string" && repositoryName.test(repository)
          ? repository
          : undefined
      }
    />
  );
};

export default Page;
