import { NextResponse } from "next/server";
import { assertBusinessAccess, getAdminSession } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/responses";
import { getBusinessAnalytics } from "@/lib/services/feedback.service";

type RouteContext = { params: Promise<{ businessId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { businessId } = await context.params;
    const session = await getAdminSession();
    assertBusinessAccess(session, businessId);

    const analytics = await getBusinessAnalytics(businessId);
    return NextResponse.json({ analytics });
  } catch (error) {
    return handleApiError(error);
  }
}
