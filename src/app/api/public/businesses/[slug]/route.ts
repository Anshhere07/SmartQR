import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/http/responses";
import { getPublicBusinessBySlug } from "@/lib/services/business.service";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const business = await getPublicBusinessBySlug(slug);
    return NextResponse.json(
      { business },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
