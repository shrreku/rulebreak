import * as Sentry from "@sentry/nextjs";
import { readPartnerEnv } from "./config";

export async function traceRuleBreakSpan<T>(
  name: string,
  op: string,
  attributes: Record<string, string | number | boolean>,
  fn: () => Promise<T>,
): Promise<T> {
  const env = readPartnerEnv();
  if (!env.sentryDsn) {
    return await fn();
  }
  return await Sentry.startSpan({ name, op, attributes }, async () => {
    try {
      return await fn();
    } catch (error) {
      Sentry.captureException(error, { extra: attributes });
      throw error;
    }
  });
}

export function reportRuleBreakError(
  error: unknown,
  context: Record<string, unknown>,
): void {
  const env = readPartnerEnv();
  if (env.sentryDsn) {
    Sentry.captureException(error, { extra: context });
  }
  const msg = error instanceof Error ? error.message : String(error);
  console.error("[RuleBreak]", msg, context);
}
