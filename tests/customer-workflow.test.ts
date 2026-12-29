import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/prisma";
import { copyTextToClipboard } from "@/components/customer/clipboard";
import {
  createBusiness,
  createBusinessQuestion,
  getPublicBusinessBySlug,
  NotFoundError,
  updateBusiness,
} from "@/lib/services/business.service";
import {
  completeFeedbackSession,
  createFeedbackSession,
  submitFeedbackAndGenerateDrafts,
} from "@/lib/services/feedback.service";
import { resolveSlugRoute } from "@/lib/services/routing.service";
import {
  completeSessionSchema,
  submitFeedbackAndDraftsSchema,
} from "@/lib/validators/feedback";
import { isValidGoogleReviewUrl } from "@/lib/validators/url";

describe("Phase 4: Customer-Facing SmartQR Workflow", () => {
  let vedaQuestionId = "";
  let gastroId = "";
  let gastroQuestionId = "";

  beforeAll(async () => {
    const veda = await getPublicBusinessBySlug("veda-clothing");
    vedaQuestionId = veda.feedbackQuestions[0].id;

    await prisma.business.deleteMany({
      where: { slug: "gastroclinic27-phase4" },
    });

    const gastro = await createBusiness({
      name: "GastroClinic27",
      slug: "gastroclinic27-phase4",
      category: "Healthcare / Gastroenterology",
      location: "Gurugram, Haryana, India",
      googleReviewUrl: "https://g.page/r/gastroclinic27-p4/review",
    });
    gastroId = gastro.id;

    const q = await createBusinessQuestion(gastroId, {
      promptText: "How was your doctor consultation?",
      inputType: "CHIPS",
      options: ["Clear explanation", "Minimal wait time", "Polite staff"],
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

  it("returns 4 ready-made editable examples without incomplete placeholders", async () => {
    const session = await createFeedbackSession({ businessSlug: "veda-clothing" });
    const starterRes = await submitFeedbackAndGenerateDrafts(session.id, {
      rating: 4,
      freeTextNote: null,
      answers: [],
    });

    expect(starterRes.drafts.length).toBe(4);
    const texts = new Set(starterRes.drafts.map((d) => d.draftText));
    expect(texts.size).toBe(4);
    // Must not contain incomplete [bracket] placeholders
    for (const draft of starterRes.drafts) {
      expect(draft.draftText).not.toContain("[");
      expect(draft.draftText).not.toContain("]");
      expect(draft.draftText).toContain("Veda Clothing");
    }
  });

  it("runs complete workflow for Veda Clothing (with decoded Google URL)", async () => {
    const session = await createFeedbackSession({ businessSlug: "veda-clothing" });
    const draftRes = await submitFeedbackAndGenerateDrafts(session.id, {
      rating: 5,
      freeTextNote: "Loved the cotton kurtas and helpful staff.",
      answers: [{ questionId: vedaQuestionId, answerValue: ["Fabric quality"] }],
    });

    expect(draftRes.drafts.length).toBe(4);
    // Distinct writing styles
    const texts = new Set(draftRes.drafts.map((d) => d.draftText));
    expect(texts.size).toBe(4);

    const completion = await completeFeedbackSession(session.id, {
      selectedDraftId: draftRes.drafts[0].id,
      editedText: `${draftRes.drafts[0].draftText} Will visit again.`,
      copiedToClipboard: true,
    });

    expect(completion.googleReviewUrl).toBe(
      "https://www.google.com/search?sca_esv=3c4d28883d22f3b8&sxsrf=AKL5yDjJHdZK63w7McaKEy7Uy0tMv-uy3w:1798449635799&q=veda+clothing+reviews&si=AE1YtOqiKPb2pdLXAi8quZ9vbH4aVq_aX8-3H9iFBLpRNK95c_I8QWpRdbsLmpqW6Hm7AfGQRQimGhZybZuspm1chrLj2fflGHOI2jDQlhCZ2Rp1AbjCYdVI7KwBcVE19QUY9VHt3d1K&sa=X&ved=2ahUKEwjSicD94vWYAxUhSGwGHXyXBpsQyNoBKAB6BAgoEAA&ictx=1&biw=1920&bih=991&dpr=1"
    );
    expect(completion.redirectedToGoogle).toBe(true);
  });

  it("runs complete workflow for GastroClinic27 across all ratings 1 to 5", async () => {
    for (const rating of [1, 2, 3, 4, 5]) {
      const session = await createFeedbackSession({
        businessSlug: "gastroclinic27-phase4",
      });

      const draftRes = await submitFeedbackAndGenerateDrafts(session.id, {
        rating,
        freeTextNote: `Experience note for rating ${rating}`,
        answers: [{ questionId: gastroQuestionId, answerValue: ["Clear explanation"] }],
      });

      expect(draftRes.rating).toBe(rating);
      expect(draftRes.drafts.length).toBe(4);

      // Lower ratings must never be hidden from Google Review URL
      const completion = await completeFeedbackSession(session.id, {
        selectedDraftId: draftRes.drafts[0].id,
        copiedToClipboard: true,
      });

      expect(completion.redirectedToGoogle).toBe(true);
      expect(completion.googleReviewUrl).toBe(
        "https://g.page/r/gastroclinic27-p4/review"
      );
    }
  });

  it("validates missing/invalid ratings and short/empty drafts", () => {
    expect(
      submitFeedbackAndDraftsSchema.safeParse({
        rating: 0,
        answers: [],
      }).success
    ).toBe(false);

    expect(
      submitFeedbackAndDraftsSchema.safeParse({
        rating: 6,
        answers: [],
      }).success
    ).toBe(false);

    expect(
      completeSessionSchema.safeParse({
        editedText: "hi",
        copiedToClipboard: false,
      }).success
    ).toBe(false);
  });

  it("handles clipboard failure gracefully without throwing", async () => {
    const result = await copyTextToClipboard("Sample review text");
    expect(result).toBe(false);
  });

  it("rejects invalid Google Review URLs and prevents unsafe redirects", async () => {
    expect(isValidGoogleReviewUrl(null)).toBe(false);
    expect(isValidGoogleReviewUrl("not-a-url")).toBe(false);
    expect(isValidGoogleReviewUrl("javascript:alert(1)")).toBe(false);
    expect(isValidGoogleReviewUrl("https://g.page/r/valid/review")).toBe(true);

    // Simulate invalid URL stored in DB
    await prisma.business.update({
      where: { id: gastroId },
      data: { googleReviewUrl: "javascript:alert(1)" },
    });

    const session = await createFeedbackSession({
      businessSlug: "gastroclinic27-phase4",
    });
    const drafts = await submitFeedbackAndGenerateDrafts(session.id, {
      rating: 4,
      freeTextNote: "Good consultation",
      answers: [],
    });

    const completion = await completeFeedbackSession(session.id, {
      selectedDraftId: drafts.drafts[0].id,
      copiedToClipboard: false,
    });

    expect(completion.googleReviewUrl).toBeNull();
    expect(completion.redirectedToGoogle).toBe(false);

    // Restore valid URL
    await updateBusiness(gastroId, {
      googleReviewUrl: "https://g.page/r/gastroclinic27-p4/review",
    });
  });

  it("handles invalid business slugs cleanly", async () => {
    await expect(getPublicBusinessBySlug("invalid-slug-404")).rejects.toThrow(
      NotFoundError
    );
    const routeRes = await resolveSlugRoute("invalid-slug-404");
    expect(routeRes).toEqual({ status: "unavailable", reason: "not_found" });
  });
});
