import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/prisma";
import {
  AuthorizationError,
  assertBusinessAccess,
  assertSuperAdmin,
  type AdminSessionPayload,
} from "@/lib/auth/session";
import {
  addBusinessKeyword,
  createBusiness,
  createBusinessQuestion,
  getPublicBusinessBySlug,
} from "@/lib/services/business.service";
import {
  completeFeedbackSession,
  createFeedbackSession,
  getBusinessAnalytics,
  submitFeedbackAndGenerateDrafts,
  ValidationError,
} from "@/lib/services/feedback.service";
import { createBusinessQrCode, renderQrCodeSvg } from "@/lib/services/qr.service";

describe("SmartQR Multi-Business Backend & Data Isolation", () => {
  let vedaId = "";
  let gastroId = "";
  let gastroQuestionId = "";

  beforeAll(async () => {
    const veda = await prisma.business.findUnique({
      where: { slug: "veda-clothing" },
    });
    expect(veda).not.toBeNull();
    vedaId = veda!.id;

    // Clean up any leftover test tenant from prior runs
    await prisma.business.deleteMany({
      where: { slug: "gastroclinic27-test" },
    });

    const gastro = await createBusiness({
      name: "GastroClinic27",
      slug: "gastroclinic27-test",
      category: "Healthcare / Gastroenterology",
      location: "Gurugram, Haryana, India",
      googleReviewUrl: "https://g.page/r/gastroclinic27-example/review",
    });
    gastroId = gastro.id;

    await addBusinessKeyword(gastroId, {
      keyword: "doctor consultation",
      categoryTag: "medical",
      weight: 3,
    });

    const q = await createBusinessQuestion(gastroId, {
      promptText: "How was your consultation at GastroClinic27?",
      inputType: "CHIPS",
      options: ["Clear diagnosis", "Short wait time", "Caring staff"],
      sortOrder: 1,
    });
    gastroQuestionId = q.id;
  });

  afterAll(async () => {
    if (gastroId) {
      await prisma.business.deleteMany({ where: { id: gastroId } });
    }
    await prisma.$disconnect();
  });

  it("seeds Veda Clothing with decoded Google Review URL and retail context", async () => {
    const vedaPublic = await getPublicBusinessBySlug("veda-clothing");
    expect(vedaPublic.name).toBe("Veda Clothing");
    expect(vedaPublic.googleReviewUrl).toBe(
      "https://local.google.com/place?placeid=ChIJ_6XViCQYDTkRTgTdwgxiF60&utm_medium=noren&utm_source=gbp&utm_campaign=2026"
    );
    expect(vedaPublic.feedbackQuestions.length).toBeGreaterThanOrEqual(2);
  });

  it("isolates public business projections so Veda never sees GastroClinic27 questions", async () => {
    const vedaPublic = await getPublicBusinessBySlug("veda-clothing");
    const gastroPublic = await getPublicBusinessBySlug("gastroclinic27-test");

    const vedaQuestionIds = new Set(vedaPublic.feedbackQuestions.map((q) => q.id));
    expect(vedaQuestionIds.has(gastroQuestionId)).toBe(false);
    expect(gastroPublic.feedbackQuestions.some((q) => q.id === gastroQuestionId)).toBe(true);
  });

  it("rejects cross-tenant question answers in a feedback session", async () => {
    const session = await createFeedbackSession({ qrCode: "veda-main" });

    await expect(
      submitFeedbackAndGenerateDrafts(session.id, {
        rating: 4,
        freeTextNote: "Nice fabric quality",
        answers: [{ questionId: gastroQuestionId, answerValue: "Clear diagnosis" }],
      })
    ).rejects.toThrow(ValidationError);

    // Clean up test session
    await prisma.feedbackSession.delete({ where: { id: session.id } });
  });

  it("generates grounded drafts and allows 1-star ratings to proceed to Google Review URL without gating", async () => {
    const session = await createFeedbackSession({ businessSlug: "gastroclinic27-test" });

    const draftRes = await submitFeedbackAndGenerateDrafts(session.id, {
      rating: 1,
      freeTextNote: "Long wait time at reception",
      answers: [{ questionId: gastroQuestionId, answerValue: "Short wait time" }],
    });

    expect(draftRes.drafts.length).toBeGreaterThanOrEqual(3);
    expect(draftRes.rating).toBe(1);

    const completion = await completeFeedbackSession(session.id, {
      selectedDraftId: draftRes.drafts[0].id,
      copiedToClipboard: true,
    });

    expect(completion.redirectedToGoogle).toBe(true);
    expect(completion.googleReviewUrl).toBe(
      "https://g.page/r/gastroclinic27-example/review"
    );
  });

  it("enforces RBAC and cross-tenant isolation in authorization guards", () => {
    const vedaOwner: AdminSessionPayload = {
      userId: "u1",
      email: "owner@vedaclothing.local",
      name: "Veda Owner",
      role: "BUSINESS_OWNER",
      businessId: vedaId,
    };

    const superAdmin: AdminSessionPayload = {
      userId: "u2",
      email: "admin@smartqr.local",
      name: "Super Admin",
      role: "SUPER_ADMIN",
      businessId: null,
    };

    expect(() => assertBusinessAccess(vedaOwner, vedaId)).not.toThrow();
    expect(() => assertBusinessAccess(vedaOwner, gastroId)).toThrow(AuthorizationError);
    expect(() => assertBusinessAccess(superAdmin, gastroId)).not.toThrow();
    expect(() => assertSuperAdmin(vedaOwner)).toThrow(AuthorizationError);
    expect(() => assertSuperAdmin(superAdmin)).not.toThrow();
  });

  it("generates QR codes and per-business analytics isolated by businessId", async () => {
    const qr = await createBusinessQrCode(gastroId, {
      label: "Reception Desk",
    });
    const rendered = await renderQrCodeSvg(gastroId, qr.id, "https://smartqr.app");
    expect(rendered.svg).toContain("<svg");
    expect(rendered.targetUrl).toBe(`https://smartqr.app/q/${qr.code}`);

    const analytics = await getBusinessAnalytics(gastroId);
    expect(analytics.businessId).toBe(gastroId);
    expect(analytics.funnel.totalSessions).toBeGreaterThanOrEqual(1);
    expect(analytics.funnel.completedRedirects).toBeGreaterThanOrEqual(1);
  });
});
