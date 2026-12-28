import { NextResponse } from "next/server";
import { assertBusinessAccess, getAdminSession } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/responses";
import { updateBusinessQrCode } from "@/lib/services/qr.service";
import { updateQrCodeSchema } from "@/lib/validators/business";

type RouteContext = {
  params: Promise<{ businessId: string; qrId: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { businessId, qrId } = await context.params;
    const session = await getAdminSession();
    assertBusinessAccess(session, businessId);

    const body = await request.json();
    const parsed = updateQrCodeSchema.parse(body);
    const qrCode = await updateBusinessQrCode(businessId, qrId, parsed);
    return NextResponse.json({ qrCode });
  } catch (error) {
    return handleApiError(error);
  }
}
