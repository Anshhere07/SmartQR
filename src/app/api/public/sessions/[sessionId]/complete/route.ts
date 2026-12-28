import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/http/responses";
import { completeFeedbackSession } from "@/lib/services/feedback.service";
import { completeSessionSchema } from "@/lib/validators/feedback";

type RouteContext = { params: Promise<{ sessionId: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const { sessionId } = await context.params;
    const body = await request.json();
    const parsed = completeSessionSchema.parse(body);

    const result = await completeFeedbackSession(sessionId, parsed);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
