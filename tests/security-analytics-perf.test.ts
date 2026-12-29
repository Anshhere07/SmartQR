import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/prisma";
import { AuthorizationError, assertBusinessAccess } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/security/csrf";
import {
  checkRateLimit,
  RateLimitError,
  resetRateLimitsForTest,
} from "@/lib/security/rate-limit";
import {
  addBusinessKeyword,
  createBusiness,
  createBusinessQuestion,
  getPublicBusinessBySlug,
  NotFoundError,
} from "@/lib/services/business.service";
import {
  completeFeedbackSession,
  createFeedbackSession,
  listBusinessSessionsPaginated,
  submitFeedbackAndGenerateDrafts,
} from "@/lib/services/feedback.service";
import {
  cleanupAbandonedSessions,
  cleanupOldUsageLogs,
} from "@/lib/services/maintenance.service";
import { createBusinessQrCode } from "@/lib/services/qr.service";
import { resolveQrRoute } from "@/lib/services/routing.service";
import { createBusinessSchema } from "@/lib/validators/business";

describe("Phase 6: Security, Analytics, Pagination & Retention", () => {
  let vedaId = "";
  let gastroId = "";
  let gastroQrCode = "";
  let gastroQuestionId = "";

  beforeAll(async () => {
    const veda = await prisma.business.findUnique({
      where: { slug: "veda-clothing" },
    });
    expect(veda).not.toBeNull();
    vedaId = veda!.id;

    await prisma.business.deleteMany({
      where: { slug: "gastroclinic27-p6" },
    });

    const gastro = await createBusiness({
      name: "GastroClinic27",
      slug: "gastroclinic27-p6",
      category: "Healthcare / Gastroenterology",
      location: "Gurugram, Haryana, India",
      googleReviewUrl: "https://g.page/r/gastro-p6/review",
    });
    gastroId = gastro.id;

    await addBusinessKeyword(gastroId, {
      keyword: "gastroenterology",
      categoryTag: "specialty",
      weight: 4,
    });

    const q = await createBusinessQuestion(gastroId, {
      promptText: "How was your endoscopy / consultation?",
      inputType: "CHIPS",
      options: ["Smooth process", "Caring doctor"],
      sortOrder: 1,
    });
    gastroQuestionId = q.id;

    const qr = await createBusinessQrCode(gastroId, {
      label: "Gastro Desk",
    });
    gastroQrCode = qr.code;
  });

  afterAll(async () => {
    if (gastroId) {
      await prisma.business.deleteMany({ where: { id: gastroId } });
    }
    await prisma.$disconnect();
  });

  it("enforces sliding-window rate limiting", () => {
    resetRateLimitsForTest();
    for (let i = 0; i < 3; i++) {
      checkRateLimit("test:ip", 3, 60_000);
    }
    expect(() => checkRateLimit("test:ip", 3, 60_000)).toThrow(RateLimitError);
    resetRateLimitsForTest();
  });

  it("enforces CSRF same-origin check on mutating requests", () => {
    const goodReq = new Request("https://smartqr.app/api/admin/businesses", {
      method: "POST",
      headers: {
        host: "smartqr.app",
        origin: "https://smartqr.app",
      },
    });
    expect(() => assertSameOrigin(goodReq)).not.toThrow();

    const evilReq = new Request("https://smartqr.app/api/admin/businesses", {
      method: "POST",
      headers: {
        host: "smartqr.app",
        origin: "https://evil.example.com",
      },
    });
    expect(() => assertSameOrigin(evilReq)).toThrow(AuthorizationError);
  });

  it("blocks SVG XSS logo uploads and SQL-injection-like slugs", async () => {
    const svgUpload = createBusinessSchema.safeParse({
      name: "XSS Biz",
      slug: "xss-biz",
      category: "Test",
      location: "Test",
      logoUrl: "data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+",
    });
    expect(svgUpload.success).toBe(false);

    const pngUpload = createBusinessSchema.safeParse({
      name: "Safe Biz",
      slug: "safe-biz",
      category: "Test",
      location: "Test",
      logoUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB",
    });
    expect(pngUpload.success).toBe(true);

    await expect(
      getPublicBusinessBySlug("' OR '1'='1")
    ).rejects.toThrow(NotFoundError);
  });

  it("verifies strict multi-tenant isolation between Veda Clothing and GastroClinic27", async () => {
    const vedaRes = await resolveQrRoute("veda-main");
    const gastroRes = await resolveQrRoute(gastroQrCode);

    expect(vedaRes.status).toBe("active");
    expect(gastroRes.status).toBe("active");
    if (vedaRes.status === "active" && gastroRes.status === "active") {
      expect(vedaRes.business.id).toBe(vedaId);
      expect(gastroRes.business.id).toBe(gastroId);
      expect(vedaRes.business.googleReviewUrl).toBe(
        "https://www.google.com/search?sca_esv=3c4d28883d22f3b8&sxsrf=AKL5yDjJHdZK63w7McaKEy7Uy0tMv-uy3w:1798449635799&q=veda+clothing+reviews&si=AE1YtOqiKPb2pdLXAi8quZ9vbH4aVq_aX8-3H9iFBLpRNK95c_I8QWpRdbsLmpqW6Hm7AfGQRQimGhZybZuspm1chrLj2fflGHOI2jDQlhCZ2Rp1AbjCYdVI7KwBcVE19QUY9VHt3d1K&sa=X&ved=2ahUKEwjSicD94vWYAxUhSGwGHXyXBpsQyNoBKAB6BAgoEAA&ictx=1&biw=1920&bih=991&dpr=1"
      );
      expect(gastroRes.business.googleReviewUrl).toBe(
        "https://g.page/r/gastro-p6/review"
      );
    }

    expect(() =>
      assertBusinessAccess(
        {
          userId: "u1",
          email: "owner@vedaclothing.local",
          name: "Veda Owner",
          role: "BUSINESS_OWNER",
          businessId: vedaId,
        },
        gastroId
      )
    ).toThrow(AuthorizationError);
  });

  it("tracks all 8 analytics events and deduplicates repeated completion events", async () => {
    const session = await createFeedbackSession({ qrCode: gastroQrCode });
    const drafts = await submitFeedbackAndGenerateDrafts(session.id, {
      rating: 5,
      freeTextNote: "Very helpful consultation",
      answers: [{ questionId: gastroQuestionId, answerValue: ["Caring doctor"] }],
    });

    await completeFeedbackSession(session.id, {
      selectedDraftId: drafts.drafts[0].id,
      copiedToClipboard: true,
    });
    // Repeat completion (double-click simulation)
    await completeFeedbackSession(session.id, {
      selectedDraftId: drafts.drafts[0].id,
      copiedToClipboard: true,
    });

    const logs = await prisma.usageLog.findMany({
      where: { sessionId: session.id },
      select: { eventType: true },
    });
    const counts = new Map<string, number>();
    for (const l of logs) {
      counts.set(l.eventType, (counts.get(l.eventType) ?? 0) + 1);
    }

    expect(counts.get("QR_SCAN")).toBe(1);
    expect(counts.get("SESSION_STARTED")).toBe(1);
    expect(counts.get("RATING_SELECTED")).toBe(1);
    expect(counts.get("ANSWERS_SUBMITTED")).toBe(1);
    expect(counts.get("DRAFTS_GENERATED")).toBe(1);
    expect(counts.get("DRAFT_SELECTED")).toBe(1);
    expect(counts.get("DRAFT_COPIED")).toBe(1);
    expect(counts.get("GOOGLE_REDIRECTED")).toBe(1);
  });

  it("paginates sessions and cleans up abandoned sessions & old logs", async () => {
    const page1 = await listBusinessSessionsPaginated(gastroId, 1, 5);
    expect(page1.items.length).toBeGreaterThanOrEqual(1);
    expect(page1.page).toBe(1);

    const oldDate = new Date(Date.now() - 100 * 24 * 60 * 60 * 1000);
    await prisma.feedbackSession.create({
      data: {
        businessId: gastroId,
        rating: null,
        createdAt: oldDate,
      },
    });
    await prisma.usageLog.create({
      data: {
        businessId: gastroId,
        eventType: "QR_SCAN",
        createdAt: oldDate,
      },
    });

    const removedSessions = await cleanupAbandonedSessions(24);
    const removedLogs = await cleanupOldUsageLogs(90);
    expect(removedSessions).toBeGreaterThanOrEqual(1);
    expect(removedLogs).toBeGreaterThanOrEqual(1);
  });
});
