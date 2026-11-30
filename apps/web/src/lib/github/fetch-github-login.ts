import { z } from "zod";
import { fetchGithub } from "./fetch-github";

const userSchema = z.object({ login: z.string().min(1) });

export const fetchGithubLogin = async (
  apiUrl: string,
  token: string,
): Promise<string | undefined> => {
  const user = await fetchGithub({
    apiUrl,
    path: "/user",
    token,
    schema: userSchema,
  });

  return user?.login;
};
