import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/http/responses";
import { submitFeedbackAndGenerateDrafts } from "@/lib/services/feedback.service";
import { submitFeedbackAndDraftsSchema } from "@/lib/validators/feedback";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

type RouteContext = { params: Promise<{ sessionId: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    checkRateLimit(`pub-drafts:${getClientIp(request)}`, 20, 60 * 1000);
    const { sessionId } = await context.params;
    const body = await request.json();
    const parsed = submitFeedbackAndDraftsSchema.parse(body);

    const result = await submitFeedbackAndGenerateDrafts(sessionId, parsed);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
