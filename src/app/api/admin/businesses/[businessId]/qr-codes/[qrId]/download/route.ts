import { NextResponse } from "next/server";
import { assertBusinessAccess, getAdminSession } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/responses";
import { renderQrCodeAsset } from "@/lib/services/qr.service";
import { qrDownloadQuerySchema } from "@/lib/validators/business";

type RouteContext = {
  params: Promise<{ businessId: string; qrId: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  try {
    const { businessId, qrId } = await context.params;
    const session = await getAdminSession();
    assertBusinessAccess(session, businessId);

    const { searchParams } = new URL(request.url);
    const query = qrDownloadQuerySchema.parse({
      format: searchParams.get("format") ?? undefined,
      size: searchParams.get("size") ?? undefined,
      errorCorrectionLevel: searchParams.get("errorCorrectionLevel") ?? undefined,
      includeLogo: searchParams.get("includeLogo") ?? undefined,
      mode: searchParams.get("mode") ?? undefined,
    });

    const baseUrl =
      process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin;

    const asset = await renderQrCodeAsset(businessId, qrId, baseUrl, query);
    const safeFilename = asset.label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const responseBody =
      typeof asset.body === "string"
        ? asset.body
        : new Uint8Array(asset.body);

    return new NextResponse(responseBody, {
      status: 200,
      headers: {
        "Content-Type": asset.contentType,
        "Content-Disposition": `attachment; filename="${safeFilename || "smartqr"}.${asset.format}"`,
        "X-SmartQR-Target-Url": asset.targetUrl,
        "X-SmartQR-Logo-Embedded": String(asset.logoEmbedded),
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
