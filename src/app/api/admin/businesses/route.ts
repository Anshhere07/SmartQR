import { NextResponse } from "next/server";
import {
  AuthorizationError,
  assertSuperAdmin,
  getAdminSession,
} from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/responses";
import { createBusiness, listBusinesses } from "@/lib/services/business.service";
import { createBusinessSchema } from "@/lib/validators/business";

export async function GET() {
  try {
    const session = await getAdminSession();
    if (!session) {
      throw new AuthorizationError("Authentication required", 401);
    }
    const scopedBusinessId =
      session.role === "SUPER_ADMIN" ? null : session.businessId;
    const businesses = await listBusinesses(scopedBusinessId);
    return NextResponse.json({ businesses });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await getAdminSession();
    assertSuperAdmin(session);

    const body = await request.json();
    const parsed = createBusinessSchema.parse(body);
    const business = await createBusiness(parsed);
    return NextResponse.json({ business }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
