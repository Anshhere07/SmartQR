import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthorizationError } from "@/lib/auth/session";
import {
  classifyErrorCategory,
  logServerError,
} from "@/lib/logging/server-logger";
import { RateLimitError } from "@/lib/security/rate-limit";
import { ConflictError, NotFoundError } from "@/lib/services/business.service";
import { ValidationError } from "@/lib/services/feedback.service";

export function handleApiError(error: unknown) {
  if (error instanceof RateLimitError) {
    return NextResponse.json(
      { error: error.message },
      {
        status: 429,
        headers: { "Retry-After": String(error.retryAfterSeconds) },
      }
    );
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: "Validation failed", details: error.flatten() },
      { status: 400 }
    );
  }
  if (error instanceof ValidationError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (error instanceof AuthorizationError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof NotFoundError) {
    return NextResponse.json({ error: error.message }, { status: 404 });
  }
  if (error instanceof ConflictError) {
    return NextResponse.json({ error: error.message }, { status: 409 });
  }

  const requestId = logServerError({
    operation: "api_route_handler",
    errorCategory: classifyErrorCategory(error),
    status: 500,
    error,
  });
  return NextResponse.json(
    { error: "Internal server error", requestId },
    { status: 500 }
  );
}
