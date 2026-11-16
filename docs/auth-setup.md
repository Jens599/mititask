# Better Auth + Convex setup

Authentication is hosted by Convex using the Better Auth component. The app
supports email/password and Google sign-in. Google service permissions are
requested separately from the Integrations page after sign-in. The calendar
view imports primary-calendar events read-only.

## 1. Connect a Convex deployment

From the project directory, run:

```sh
bunx convex dev
```

Complete Convex login and create or select the MitiTask development project.
Convex generates `convex/_generated/` locally; those generated files are
required for type-checking and are managed by Convex.

## 2. Set Convex environment variables privately

Use the Convex dashboard or the Convex CLI's private environment-variable
prompts/commands. Do not put secret values in source files or paste them into
chat.

Required Convex variables:

- `SITE_URL` — `https://mititask.vercel.app`
- `BETTER_AUTH_SECRET` — a unique, high-entropy random secret (at least 32
  characters)
- `GOOGLE_CLIENT_ID` — Client ID from the existing Google OAuth client JSON
- `GOOGLE_CLIENT_SECRET` — Client Secret from that JSON

`OAUTH_PROXY_SECRET` is optional; if omitted, Better Auth uses
`BETTER_AUTH_SECRET` for the OAuth Proxy. Use the same proxy secret on all
Convex deployments that serve the same app if setting it explicitly.

The OAuth callback in Google Cloud remains:

```text
https://mititask.vercel.app/api/auth/callback/google
```

Do not add a localhost callback. The OAuth Proxy carries sign-in from trusted
Vercel previews through the production callback. Local development can use
email/password; Google sign-in from localhost depends on the proxy flow.

## 3. Configure the Next.js environment

Set these non-secret values in `.env.local` for local development, and in
Vercel's Production and Preview environments:

```dotenv
NEXT_PUBLIC_CONVEX_URL=<Convex deployment URL ending in .convex.cloud>
NEXT_PUBLIC_CONVEX_SITE_URL=<matching Convex HTTP-actions URL ending in .convex.site>
```

Keep the `.env.local` file private; `.env*` files are ignored by git. Use the
matching Convex deployment URLs for each Vercel environment.

## 4. Preview deployments

For Vercel PR previews, configure both public Convex URL variables in the
Preview environment and point them at a Convex deployment with the Better Auth
component and the same required auth environment variables. Trusted preview
hosts are restricted to this Vercel project. The production Google callback
must remain configured as above.

After setting up Convex, run `bunx convex dev` to deploy the component and
functions. No build is required as part of the initial setup.
