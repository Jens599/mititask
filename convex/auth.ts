import { createClient, type GenericCtx } from "@convex-dev/better-auth";
import { convex } from "@convex-dev/better-auth/plugins";
import { betterAuth } from "better-auth/minimal";
import { oAuthProxy } from "better-auth/plugins";
import { components } from "./_generated/api";
import type { DataModel } from "./_generated/dataModel";
import { query } from "./_generated/server";
import authConfig from "./auth.config";

const productionUrl = process.env.SITE_URL ?? "https://mititask.vercel.app";

export const authComponent = createClient<DataModel>(components.betterAuth);

function trustedOriginForRequest(request?: Request) {
  const host =
    request?.headers.get("x-better-auth-forwarded-host") ??
    request?.headers.get("host") ??
    "";
  const normalizedHost = host.toLowerCase();

  if (normalizedHost === "mititask.vercel.app") {
    return ["https://mititask.vercel.app"];
  }

  // Local app requests are trusted for development; Google still returns to
  // the production OAuth callback through Better Auth's OAuth proxy.
  if (normalizedHost === "localhost:3000") {
    return ["http://localhost:3000"];
  }

  // Trust only this Vercel project’s preview hosts, not arbitrary *.vercel.app
  // deployments. The proxy handler validates this exact origin before use.
  if (/^mititask-[a-z0-9-]+\.vercel\.app$/.test(normalizedHost)) {
    return [`https://${normalizedHost}`];
  }

  return [];
}

export const createAuth = (ctx: GenericCtx<DataModel>) =>
  betterAuth({
    appName: "MitiTask",
    baseURL: {
      allowedHosts: [
        "localhost:3000",
        "mititask.vercel.app",
        "mititask-*.vercel.app",
      ],
      fallback: productionUrl,
      protocol: "auto",
    },
    secret: process.env.BETTER_AUTH_SECRET,
    database: authComponent.adapter(ctx),
    trustedOrigins: trustedOriginForRequest,
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
    },
    account: {
      encryptOAuthTokens: true,
    },
    socialProviders:
      process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
        ? {
            google: {
              clientId: process.env.GOOGLE_CLIENT_ID,
              clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            },
          }
        : {},
    plugins: [
      convex({ authConfig }),
      oAuthProxy({
        productionURL: productionUrl,
        secret: process.env.OAUTH_PROXY_SECRET ?? process.env.BETTER_AUTH_SECRET,
      }),
    ],
  });

export const getCurrentUser = query({
  args: {},
  handler: async (ctx) => authComponent.getAuthUser(ctx),
});
