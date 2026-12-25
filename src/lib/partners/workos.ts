import { WorkOS } from "@workos-inc/node";
import { readPartnerEnv } from "./config";

export interface WorkOSSessionUser {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
}

export function isWorkOSConfigured(): boolean {
  const env = readPartnerEnv();
  return Boolean(env.workosApiKey && env.workosClientId);
}

export function getWorkOSAuthorizationUrl(state?: string): string {
  const env = readPartnerEnv();
  if (!env.workosApiKey || !env.workosClientId) {
    throw new Error(
      "WorkOS AuthKit is not configured. Set WORKOS_API_KEY and WORKOS_CLIENT_ID in .env.local to enable team sign-in.",
    );
  }
  const workos = new WorkOS(env.workosApiKey);
  return workos.userManagement.getAuthorizationUrl({
    provider: "authkit",
    clientId: env.workosClientId,
    redirectUri: env.workosRedirectUri,
    state,
  });
}

export async function authenticateWorkOSCode(code: string): Promise<WorkOSSessionUser> {
  const env = readPartnerEnv();
  if (!env.workosApiKey || !env.workosClientId) {
    throw new Error("WorkOS AuthKit credentials are not configured.");
  }
  const workos = new WorkOS(env.workosApiKey);
  const { user } = await workos.userManagement.authenticateWithCode({
    clientId: env.workosClientId,
    code,
  });
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
  };
}
