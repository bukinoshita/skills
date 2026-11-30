import { cookies } from "next/headers";
import type { z } from "zod";
import { seal, unseal } from "./seal";

export const readSealedCookie = async <Schema extends z.ZodType>(
  name: string,
  schema: Schema,
): Promise<z.infer<Schema> | undefined> => {
  const cookie = (await cookies()).get(name);

  return cookie ? schema.safeParse(unseal(name, cookie.value)).data : undefined;
};

export const writeSealedCookie = async (
  name: string,
  value: unknown,
  maxAge: number,
): Promise<void> => {
  (await cookies()).set(name, seal(name, value), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  });
};

export const deleteCookie = async (name: string): Promise<void> => {
  (await cookies()).delete(name);
};
