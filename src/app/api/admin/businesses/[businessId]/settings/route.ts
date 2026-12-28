import { NextResponse } from "next/server";
import { assertBusinessAccess, getAdminSession } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/responses";
import { upsertBusinessSettings } from "@/lib/services/business.service";
import { updateBusinessSettingsSchema } from "@/lib/validators/business";

type RouteContext = { params: Promise<{ businessId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { businessId } = await context.params;
    const session = await getAdminSession();
    assertBusinessAccess(session, businessId);

    const body = await request.json();
    const parsed = updateBusinessSettingsSchema.parse(body);
    const settings = await upsertBusinessSettings(businessId, parsed);
    return NextResponse.json({ settings });
  } catch (error) {
    return handleApiError(error);
  }
}
