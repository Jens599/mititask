import { convexBetterAuthNextJs } from "@convex-dev/better-auth/nextjs";

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
const convexSiteUrl = process.env.NEXT_PUBLIC_CONVEX_SITE_URL;

export const authServer =
  convexUrl && convexSiteUrl
    ? convexBetterAuthNextJs({ convexUrl, convexSiteUrl })
    : null;

export async function authRouteHandler(request: Request) {
  if (!authServer) {
    return Response.json(
      { error: "Authentication is not configured for this deployment." },
      { status: 503 },
    );
  }

  return request.method === "GET"
    ? authServer.handler.GET(request)
    : authServer.handler.POST(request);
}
