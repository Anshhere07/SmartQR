import { AuthorizationError } from "@/lib/auth/session";

/**
 * Verifies that mutating cookie-authenticated requests come from the same origin
 * when an Origin header is supplied by the browser.
 */
export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  if (!origin) return;

  const host = request.headers.get("host");
  if (!host) return;

  try {
    const originHost = new URL(origin).host;
    if (originHost !== host) {
      throw new AuthorizationError("Cross-origin request blocked", 403);
    }
  } catch (err) {
    if (err instanceof AuthorizationError) throw err;
    throw new AuthorizationError("Invalid Origin header", 403);
  }
}
