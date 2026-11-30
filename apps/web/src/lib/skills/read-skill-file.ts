type Reading = Readonly<{ status: number; body: string }>;

const skillsUrl = process.env.SKILLS_URL ?? "http://localhost:3000";

const skillName = /^(?=.{1,64}$)[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const isSkillName = (skill: unknown): skill is string =>
  typeof skill === "string" && skillName.test(skill);

export const getSkillFileUrl = (skill: string, file: string): string =>
  new URL(`/${skill}/${file}`, skillsUrl).href;

export const readSkillFile = async (
  skill: string,
  file: string,
): Promise<Reading | undefined> => {
  try {
    const response = await fetch(getSkillFileUrl(skill, file), {
      signal: AbortSignal.timeout(5_000),
    });

    return { status: response.status, body: await response.text() };
  } catch (error) {
    console.error("[read-skill-file] failed to reach the skills server", {
      skill,
      file,
      skillsUrl,
      error: error instanceof Error ? error.message : error,
      cause: error instanceof Error ? error.cause : undefined,
    });

    return undefined;
  }
};
