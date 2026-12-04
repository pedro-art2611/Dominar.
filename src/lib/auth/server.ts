import "server-only";
import { getSessionCookie } from "better-auth/cookies";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { connectDatabase } from "../db/connection";
import { authConfig } from "./config";
import { cookiePrefix, createAuth } from "./instance";

let auth: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  if (auth) return auth;

  try {
    const config = authConfig();
    auth = createAuth(connectDatabase(config.connectionString).db, config);
    return auth;
  } catch {
    return null;
  }
}

export const readSession = cache(async () => {
  const requestHeaders = await headers();
  const auth = getAuth();
  if (!auth) return { status: "unavailable" } as const;

  const token = getSessionCookie(requestHeaders, { cookiePrefix });
  if (!token) return { status: "anonymous" } as const;

  try {
    const identity = await auth.api.getSession({ headers: requestHeaders });
    return identity?.user.id
      ? ({ status: "authenticated", userId: identity.user.id } as const)
      : ({ status: "expired" } as const);
  } catch {
    return { status: "unavailable" } as const;
  }
});

export async function requireSession() {
  const result = await readSession();

  if (result.status === "expired") redirect("/login?motivo=sessao");
  if (result.status === "unavailable") redirect("/login?motivo=indisponivel");
  if (result.status !== "authenticated") redirect("/login");

  return result;
}
