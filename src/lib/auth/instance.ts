import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import * as schema from "../db/schema.ts";
import type { authConfig } from "./config.ts";

export const cookiePrefix = "dominar";

export function createAuth(
  db: Parameters<typeof drizzleAdapter>[0],
  config: ReturnType<typeof authConfig>,
  provisioning = false,
) {
  return betterAuth({
    appName: "Dominar.",
    baseURL: config.baseURL,
    secret: config.secret,
    trustedOrigins: [config.baseURL],
    database: drizzleAdapter(db, { provider: "pg", schema, transaction: true }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: !provisioning,
      autoSignIn: false,
      minPasswordLength: 14,
      maxPasswordLength: 128,
    },
    disabledPaths: provisioning ? [] : ["/sign-up/email"],
    session: {
      expiresIn: 604800,
      updateAge: 86400,
      cookieCache: { enabled: false },
    },
    advanced: {
      useSecureCookies: config.secureCookies,
      cookiePrefix,
      defaultCookieAttributes: { httpOnly: true, sameSite: "lax", path: "/" },
    },
    rateLimit: {
      enabled: true,
      customRules: { "/sign-in/email": { window: 60, max: 5 } },
    },
    telemetry: { enabled: false },
    logger: { disabled: true },
  });
}
