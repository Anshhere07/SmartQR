import { NextResponse } from "next/server";
import { assertBusinessAccess, getAdminSession } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/responses";
import {
  deleteBusinessQuestion,
  updateBusinessQuestion,
} from "@/lib/services/business.service";
import { updateQuestionSchema } from "@/lib/validators/business";

type RouteContext = {
  params: Promise<{ businessId: string; questionId: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { businessId, questionId } = await context.params;
    const session = await getAdminSession();
    assertBusinessAccess(session, businessId);

    const body = await request.json();
    const parsed = updateQuestionSchema.parse(body);
    const question = await updateBusinessQuestion(businessId, questionId, parsed);
    return NextResponse.json({ question });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { businessId, questionId } = await context.params;
    const session = await getAdminSession();
    assertBusinessAccess(session, businessId);

    await deleteBusinessQuestion(businessId, questionId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
