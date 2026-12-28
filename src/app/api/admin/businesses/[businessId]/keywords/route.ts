import { NextResponse } from "next/server";
import { assertBusinessAccess, getAdminSession } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/responses";
import {
  addBusinessKeyword,
  deleteBusinessKeyword,
  listBusinessKeywords,
  updateBusinessKeyword,
} from "@/lib/services/business.service";
import {
  createKeywordSchema,
  updateKeywordSchema,
} from "@/lib/validators/business";

type RouteContext = { params: Promise<{ businessId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { businessId } = await context.params;
    const session = await getAdminSession();
    assertBusinessAccess(session, businessId);

    const keywords = await listBusinessKeywords(businessId);
    return NextResponse.json({ keywords });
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
    const parsed = createKeywordSchema.parse(body);
    const keyword = await addBusinessKeyword(businessId, parsed);
    return NextResponse.json({ keyword }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { businessId } = await context.params;
    const session = await getAdminSession();
    assertBusinessAccess(session, businessId);

    const body = (await request.json()) as { keywordId?: string } & Record<string, unknown>;
    if (!body.keywordId) {
      return NextResponse.json({ error: "keywordId is required" }, { status: 400 });
    }
    const parsed = updateKeywordSchema.parse(body);
    const keyword = await updateBusinessKeyword(businessId, body.keywordId, parsed);
    return NextResponse.json({ keyword });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const { businessId } = await context.params;
    const session = await getAdminSession();
    assertBusinessAccess(session, businessId);

    const { searchParams } = new URL(request.url);
    const keywordId = searchParams.get("keywordId");
    if (!keywordId) {
      return NextResponse.json({ error: "keywordId is required" }, { status: 400 });
    }

    await deleteBusinessKeyword(businessId, keywordId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
