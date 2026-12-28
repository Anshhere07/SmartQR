import { NextResponse } from "next/server";
import { assertBusinessAccess, getAdminSession } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/responses";
import {
  createBusinessQrCode,
  listBusinessQrCodes,
} from "@/lib/services/qr.service";
import { createQrCodeSchema } from "@/lib/validators/business";

type RouteContext = { params: Promise<{ businessId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { businessId } = await context.params;
    const session = await getAdminSession();
    assertBusinessAccess(session, businessId);

    const qrCodes = await listBusinessQrCodes(businessId);
    return NextResponse.json({ qrCodes });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { businessId } = await context.params;
    const session = await getAdminSession();
    assertBusinessAccess(session, businessId);

    const body = await request.json();
    const parsed = createQrCodeSchema.parse(body);
    const qrCode = await createBusinessQrCode(businessId, parsed);
    return NextResponse.json({ qrCode }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
