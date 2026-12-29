import crypto from "node:crypto";

export interface ServerErrorLogContext {
  requestId?: string;
  businessSlug?: string;
  qrCode?: string;
  operation: string;
  errorCategory:
    | "DATABASE_ERROR"
    | "VALIDATION_ERROR"
    | "AUTH_ERROR"
    | "NOT_FOUND"
    | "RATE_LIMIT"
    | "INTERNAL_ERROR";
  status: number;
  error: unknown;
}

function sanitizeMessage(raw: string): string {
  // Redact any connection strings, bearer tokens, or query secrets
  return raw
    .replace(/postgres(?:ql)?:\/\/[^\s"']+/gi, "[REDACTED_DB_URL]")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")
    .replace(/(password|secret|token|key)=[^\s&"']+/gi, "$1=[REDACTED]");
}

export function classifyErrorCategory(
  error: unknown
): ServerErrorLogContext["errorCategory"] {
  const name = error instanceof Error ? error.name : "";
  const msg = error instanceof Error ? error.message : String(error);
  if (
    name.startsWith("Prisma") ||
    msg.includes("DATABASE_URL") ||
    msg.includes("prisma.")
  ) {
    return "DATABASE_ERROR";
  }
  return "INTERNAL_ERROR";
}

export function logServerError(ctx: ServerErrorLogContext): string {
  const requestId = ctx.requestId ?? crypto.randomUUID().slice(0, 12);
  const rawMsg =
    ctx.error instanceof Error ? ctx.error.message : String(ctx.error);
  const entry = {
    level: "error",
    timestamp: new Date().toISOString(),
    requestId,
    businessSlug: ctx.businessSlug ?? null,
    qrCode: ctx.qrCode ?? null,
    operation: ctx.operation,
    errorCategory: ctx.errorCategory,
    status: ctx.status,
    message: sanitizeMessage(rawMsg),
  };

  console.error("[SmartQR Server Error]", JSON.stringify(entry));
  return requestId;
}
