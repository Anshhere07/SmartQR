import { NextResponse } from "next/server";
import { AuthorizationError, getAdminSession } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/responses";
import { getPlatformOverviewAnalytics } from "@/lib/services/analytics.service";

export async function GET() {
  try {
    const session = await getAdminSession();
    if (!session) {
      throw new AuthorizationError("Authentication required", 401);
    }

    const scopedBusinessId =
      session.role === "SUPER_ADMIN" ? null : session.businessId;
    const overview = await getPlatformOverviewAnalytics(scopedBusinessId);
    return NextResponse.json({ overview });
  } catch (error) {
    return handleApiError(error);
  }
}
