import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/http/responses";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { generateNonRepetitiveSuggestions } from "@/lib/services/suggestion-engine.service";

const suggestionsRequestSchema = z
  .object({
    businessSlug: z.string().trim().min(2).max(80).optional(),
    qrCode: z.string().trim().min(2).max(32).optional(),
    visitorId: z.string().trim().min(4).max(128).optional(),
  })
  .refine((d) => Boolean(d.businessSlug || d.qrCode), {
    message: "Either businessSlug or qrCode is required",
  });

export async function POST(request: Request) {
  try {
    checkRateLimit(`pub-suggestions:${getClientIp(request)}`, 30, 60 * 1000);
    const body = await request.json();
    const parsed = suggestionsRequestSchema.parse(body);

    const ua = request.headers.get("user-agent") ?? "";
    const userAgentHash = ua
      ? crypto.createHash("sha256").update(ua).digest("hex").slice(0, 16)
      : null;

    const result = await generateNonRepetitiveSuggestions({
      businessSlug: parsed.businessSlug,
      qrCode: parsed.qrCode,
      visitorId: parsed.visitorId,
      userAgentHash,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
