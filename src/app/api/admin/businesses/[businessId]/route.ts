import { NextResponse } from "next/server";
import {
  assertBusinessAccess,
  assertSuperAdmin,
  getAdminSession,
} from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/responses";
import {
  deleteBusiness,
  getBusinessById,
  updateBusiness,
} from "@/lib/services/business.service";
import { updateBusinessSchema } from "@/lib/validators/business";

type RouteContext = { params: Promise<{ businessId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { businessId } = await context.params;
    const session = await getAdminSession();
    assertBusinessAccess(session, businessId);

    const business = await getBusinessById(businessId);
    return NextResponse.json({ business });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { businessId } = await context.params;
    const session = await getAdminSession();
    assertBusinessAccess(session, businessId);

    const body = await request.json();
    const parsed = updateBusinessSchema.parse(body);
    const business = await updateBusiness(businessId, parsed);
    return NextResponse.json({ business });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { businessId } = await context.params;
    const session = await getAdminSession();
    assertSuperAdmin(session);

    await deleteBusiness(businessId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
