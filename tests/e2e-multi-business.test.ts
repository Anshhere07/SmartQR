import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/prisma";
import { signAdminToken, verifyAdminToken } from "@/lib/auth/session";
import { getPlatformOverviewAnalytics } from "@/lib/services/analytics.service";
import {
  addBusinessKeyword,
  createBusiness,
  createBusinessQuestion,
  getPublicBusinessBySlug,
} from "@/lib/services/business.service";
import {
  completeFeedbackSession,
  createFeedbackSession,
  submitFeedbackAndGenerateDrafts,
} from "@/lib/services/feedback.service";
import { createBusinessQrCode } from "@/lib/services/qr.service";
import { resolveQrRoute, resolveSlugRoute } from "@/lib/services/routing.service";

describe("Phase 7: End-to-End Multi-Business Production Validation", () => {
  let vedaId = "";
  let gastroId = "";
  let gastroQrCode = "";
  let gastroQuestionId = "";

  beforeAll(async () => {
    process.env.AUTH_SECRET =
      process.env.AUTH_SECRET || "smartqr-local-dev-secret-change-in-production-2026";

    const veda = await prisma.business.findUnique({
      where: { slug: "veda-clothing" },
    });
    expect(veda).not.toBeNull();
    vedaId = veda!.id;

    await prisma.business.deleteMany({
      where: { slug: "gastroclinic27" },
    });
  });

  afterAll(async () => {
    if (gastroId) {
      await prisma.business.deleteMany({ where: { id: gastroId } });
    }
    await prisma.$disconnect();
  });

  it("onboards GastroClinic27 without code changes and runs full E2E for both Veda Clothing and GastroClinic27", async () => {
    // 1. Verify Super Admin authentication token
    const token = await signAdminToken({
      userId: "super-admin",
      email: "admin@smartqr.local",
      name: "SmartQR Super Admin",
      role: "SUPER_ADMIN",
      businessId: null,
    });
    const verified = await verifyAdminToken(token);
    expect(verified?.role).toBe("SUPER_ADMIN");

    // 2. Onboard GastroClinic27 via business service (zero code changes)
    const gastro = await createBusiness({
      name: "GastroClinic27",
      slug: "gastroclinic27",
      category: "Healthcare / Gastroenterology",
      location: "Gurugram, Haryana, India",
      primaryColor: "#0F766E",
      secondaryColor: "#F0FDFA",
      googleReviewUrl: "https://g.page/r/gastroclinic27-live/review",
    });
    gastroId = gastro.id;

    await addBusinessKeyword(gastroId, {
      keyword: "gastroenterology consultation",
      categoryTag: "medical",
      weight: 4,
    });

    const gastroQ = await createBusinessQuestion(gastroId, {
      promptText: "How was your consultation at GastroClinic27?",
      inputType: "CHIPS",
      options: ["Clear explanation", "Caring doctor", "Minimal wait time"],
      sortOrder: 1,
    });
    gastroQuestionId = gastroQ.id;

    const gastroQr = await createBusinessQrCode(gastroId, {
      label: "Clinic Reception",
      locationHint: "Front Desk",
    });
    gastroQrCode = gastroQr.code;

    // 3. E2E Flow for Veda Clothing (/r/veda-clothing)
    const vedaRoute = await resolveSlugRoute("veda-clothing");
    expect(vedaRoute.status).toBe("active");
    if (vedaRoute.status !== "active") throw new Error("Expected active Veda route");

    expect(vedaRoute.business.name).toBe("Veda Clothing");
    expect(vedaRoute.business.location).toBe("Gurugram, Haryana, India");
    expect(vedaRoute.business.googleReviewUrl).toBe(
      "https://www.google.com/search?sca_esv=3c4d28883d22f3b8&sxsrf=AKL5yDjJHdZK63w7McaKEy7Uy0tMv-uy3w:1798449635799&q=veda+clothing+reviews&si=AE1YtOqiKPb2pdLXAi8quZ9vbH4aVq_aX8-3H9iFBLpRNK95c_I8QWpRdbsLmpqW6Hm7AfGQRQimGhZybZuspm1chrLj2fflGHOI2jDQlhCZ2Rp1AbjCYdVI7KwBcVE19QUY9VHt3d1K&sa=X&ved=2ahUKEwjSicD94vWYAxUhSGwGHXyXBpsQyNoBKAB6BAgoEAA&ictx=1&biw=1920&bih=991&dpr=1"
    );

    // Verify GastroClinic27 questions never leak into Veda Clothing
    const vedaQuestionIds = new Set(
      vedaRoute.business.feedbackQuestions.map((q) => q.id)
    );
    expect(vedaQuestionIds.has(gastroQuestionId)).toBe(false);

    const vedaSession = await createFeedbackSession({ qrCode: "veda-main" });
    const vedaDrafts = await submitFeedbackAndGenerateDrafts(vedaSession.id, {
      rating: 4,
      freeTextNote: "Great cotton fabric and helpful store staff.",
      answers: [
        {
          questionId: vedaRoute.business.feedbackQuestions[0].id,
          answerValue: ["Fabric quality", "Helpful staff"],
        },
      ],
    });
    expect(vedaDrafts.drafts.length).toBeGreaterThanOrEqual(3);

    const vedaEdited = `${vedaDrafts.drafts[0].draftText} Loved the collection.`;
    const vedaDone = await completeFeedbackSession(vedaSession.id, {
      selectedDraftId: vedaDrafts.drafts[0].id,
      editedText: vedaEdited,
      copiedToClipboard: true,
    });
    expect(vedaDone.googleReviewUrl).toBe(
      "https://www.google.com/search?sca_esv=3c4d28883d22f3b8&sxsrf=AKL5yDjJHdZK63w7McaKEy7Uy0tMv-uy3w:1798449635799&q=veda+clothing+reviews&si=AE1YtOqiKPb2pdLXAi8quZ9vbH4aVq_aX8-3H9iFBLpRNK95c_I8QWpRdbsLmpqW6Hm7AfGQRQimGhZybZuspm1chrLj2fflGHOI2jDQlhCZ2Rp1AbjCYdVI7KwBcVE19QUY9VHt3d1K&sa=X&ved=2ahUKEwjSicD94vWYAxUhSGwGHXyXBpsQyNoBKAB6BAgoEAA&ictx=1&biw=1920&bih=991&dpr=1"
    );
    expect(vedaDone.redirectedToGoogle).toBe(true);

    // 4. E2E Flow for GastroClinic27 (/q/[gastroQrCode])
    const gastroRoute = await resolveQrRoute(gastroQrCode);
    expect(gastroRoute.status).toBe("active");
    if (gastroRoute.status !== "active") throw new Error("Expected active Gastro route");

    const gastroPublic = await getPublicBusinessBySlug("gastroclinic27");
    expect(gastroPublic.id).toBe(gastroId);
    expect(gastroPublic.googleReviewUrl).toBe(
      "https://g.page/r/gastroclinic27-live/review"
    );

    const gastroSession = await createFeedbackSession({ qrCode: gastroQrCode });
    const gastroDrafts = await submitFeedbackAndGenerateDrafts(gastroSession.id, {
      rating: 5,
      freeTextNote: "Doctor explained everything clearly.",
      answers: [
        {
          questionId: gastroQuestionId,
          answerValue: ["Clear explanation", "Caring doctor"],
        },
      ],
    });
    expect(gastroDrafts.drafts.length).toBeGreaterThanOrEqual(3);

    const gastroDone = await completeFeedbackSession(gastroSession.id, {
      selectedDraftId: gastroDrafts.drafts[1].id,
      editedText: gastroDrafts.drafts[1].draftText,
      copiedToClipboard: true,
    });
    expect(gastroDone.redirectedToGoogle).toBe(true);
    expect(gastroDone.googleReviewUrl).toBe(
      "https://g.page/r/gastroclinic27-live/review"
    );

    // 5. Verify analytics accuracy across both businesses
    const overview = await getPlatformOverviewAnalytics(null);
    const vedaPerf = overview.businessPerformance.find((b) => b.businessId === vedaId);
    const gastroPerf = overview.businessPerformance.find(
      (b) => b.businessId === gastroId
    );

    expect(vedaPerf?.feedbackSessions).toBeGreaterThanOrEqual(1);
    expect(gastroPerf?.feedbackSessions).toBeGreaterThanOrEqual(1);
    expect(gastroPerf?.googleLinkClicks).toBeGreaterThanOrEqual(1);
  });
});
