import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/responses";
import {
  refreshAllActiveBusinessesKeywords,
  refreshBusinessKeywords,
} from "@/lib/services/keyword-refresh.service";

function isAuthorizedCron(request: Request): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return false;
  const authHeader = request.headers.get("authorization");
  return authHeader === `Bearer ${cronSecret}`;
}

export async function GET(request: Request) {
  try {
    const cronOk = isAuthorizedCron(request);
    if (!cronOk) {
      let session = null;
      try {
        session = await getAdminSession();
      } catch {
        session = null;
      }
      if (!session || session.role !== "SUPER_ADMIN") {
        return NextResponse.json(
          { error: "Unauthorized cron execution" },
          { status: 401 }
        );
      }
    }

    const { searchParams } = new URL(request.url);
    const businessId = searchParams.get("businessId");

    const results = businessId
      ? [await refreshBusinessKeywords(businessId)]
      : await refreshAllActiveBusinessesKeywords();

    return NextResponse.json({
      ok: true,
      executedAt: new Date().toISOString(),
      results,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  return GET(request);
}
