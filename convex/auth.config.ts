import type { AuthConfig } from "convex/server";

// Public judge demo runs with zero login required.
// WorkOS AuthKit is wired in `src/lib/partners/workos.ts` and `/api/auth/[...auth]`.
// To enforce WorkOS AuthKit JWTs on Convex mutations/queries too, set WORKOS_CLIENT_ID
// on the Convex deployment and add the WorkOS customJwt provider entry below:
//   {
//     type: "customJwt",
//     issuer: "https://api.workos.com/",
//     algorithm: "RS256",
//     jwks: `https://api.workos.com/sso/jwks/${process.env.WORKOS_CLIENT_ID}`,
//     applicationID: process.env.WORKOS_CLIENT_ID,
//   }
export default {
  providers: [],
} satisfies AuthConfig;
