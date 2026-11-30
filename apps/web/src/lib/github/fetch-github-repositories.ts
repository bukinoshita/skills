import { z } from "zod";
import { fetchGithub } from "./fetch-github";

const pageSize = 100;
const lastPage = 10;

const installationsSchema = z.object({
  installations: z.array(z.object({ id: z.number() })),
});

const repositoriesSchema = z.object({
  repositories: z.array(z.object({ full_name: z.string().min(1) })),
});

const fetchPage = async (
  apiUrl: string,
  token: string,
  installation: number,
  page: number,
): Promise<readonly string[]> => {
  const found = await fetchGithub({
    apiUrl,
    path: `/user/installations/${installation}/repositories?per_page=${pageSize}&page=${page}`,
    token,
    schema: repositoriesSchema,
  });
  const names = found?.repositories.map(({ full_name }) => full_name) ?? [];

  return names.length === pageSize && page < lastPage
    ? [...names, ...(await fetchPage(apiUrl, token, installation, page + 1))]
    : names;
};

export const fetchGithubRepositories = async (
  apiUrl: string,
  token: string,
): Promise<readonly string[] | undefined> => {
  const found = await fetchGithub({
    apiUrl,
    path: `/user/installations?per_page=${pageSize}`,
    token,
    schema: installationsSchema,
  });

  if (!found) {
    return undefined;
  }

  const pages = await Promise.all(
    found.installations.map(({ id }) => fetchPage(apiUrl, token, id, 1)),
  );

  return pages.flat().toSorted((a, b) => a.localeCompare(b));
};
