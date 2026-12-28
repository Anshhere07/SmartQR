import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/http/responses";
import { createFeedbackSession } from "@/lib/services/feedback.service";
import { createSessionSchema } from "@/lib/validators/feedback";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  try {
    checkRateLimit(`pub-session:${getClientIp(request)}`, 30, 60 * 1000);
    const body = await request.json();
    const parsed = createSessionSchema.parse(body);

    const ua = request.headers.get("user-agent") ?? "";
    const uaHash = ua
      ? crypto.createHash("sha256").update(ua).digest("hex").slice(0, 16)
      : null;

    const session = await createFeedbackSession(parsed, uaHash);
    return NextResponse.json({ session }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
