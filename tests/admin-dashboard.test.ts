import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/prisma";
import { signAdminToken, verifyAdminToken } from "@/lib/auth/session";
import { getPlatformOverviewAnalytics } from "@/lib/services/analytics.service";
import {
  addBusinessKeyword,
  createBusiness,
  createBusinessQuestion,
  deleteBusiness,
  deleteBusinessKeyword,
  deleteBusinessQuestion,
  updateBusiness,
  updateBusinessKeyword,
  updateBusinessQuestion,
  upsertBusinessSettings,
} from "@/lib/services/business.service";
import { createFeedbackSession } from "@/lib/services/feedback.service";

describe("Phase 5: Admin Dashboard Services & Analytics", () => {
  let vedaId = "";
  let testBizId = "";

  beforeAll(async () => {
    const veda = await prisma.business.findUnique({
      where: { slug: "veda-clothing" },
    });
    expect(veda).not.toBeNull();
    vedaId = veda!.id;

    await prisma.business.deleteMany({
      where: { slug: "admin-test-clinic" },
    });

    const created = await createBusiness({
      name: "Admin Test Clinic",
      slug: "admin-test-clinic",
      category: "Healthcare",
      location: "Gurugram, Haryana, India",
    });
    testBizId = created.id;
  });

  afterAll(async () => {
    await prisma.business.deleteMany({
      where: { slug: "admin-test-clinic" },
    });
    await prisma.$disconnect();
  });

  it("signs and verifies admin JWT tokens for RBAC", async () => {
    process.env.AUTH_SECRET =
      process.env.AUTH_SECRET || "smartqr-local-dev-secret-change-in-production-2026";
    const token = await signAdminToken({
      userId: "admin-1",
      email: "admin@smartqr.local",
      name: "Super Admin",
      role: "SUPER_ADMIN",
      businessId: null,
    });
    const decoded = await verifyAdminToken(token);
    expect(decoded?.role).toBe("SUPER_ADMIN");
    expect(decoded?.email).toBe("admin@smartqr.local");
  });

  it("supports full keyword and question CRUD + reordering scoped to business", async () => {
    const kw = await addBusinessKeyword(testBizId, {
      keyword: "endoscopy",
      categoryTag: "procedure",
      weight: 2,
    });
    const updatedKw = await updateBusinessKeyword(testBizId, kw.id, {
      weight: 5,
      categoryTag: "diagnostics",
    });
    expect(updatedKw.weight).toBe(5);
    expect(updatedKw.categoryTag).toBe("diagnostics");
    await deleteBusinessKeyword(testBizId, kw.id);

    const q = await createBusinessQuestion(testBizId, {
      promptText: "How was the clinic hygiene?",
      inputType: "CHIPS",
      options: ["Very clean", "Average"],
      sortOrder: 1,
      isRequired: true,
    });
    const reordered = await updateBusinessQuestion(testBizId, q.id, {
      sortOrder: 3,
      isRequired: false,
    });
    expect(reordered.sortOrder).toBe(3);
    expect(reordered.isRequired).toBe(false);
    await deleteBusinessQuestion(testBizId, q.id);
  });

  it("updates Review Assistant settings (draftCount, maxDraftLength, language, aiProvider)", async () => {
    const settings = await upsertBusinessSettings(testBizId, {
      draftCount: 4,
      maxDraftLength: 350,
      language: "en-IN",
      aiProvider: "gemini",
      aiTone: "professional",
      contextSummary: "Gastroenterology clinic in Gurugram",
    });

    expect(settings.draftCount).toBe(4);
    expect(settings.maxDraftLength).toBe(350);
    expect(settings.language).toBe("en-IN");
    expect(settings.aiProvider).toBe("gemini");
  });

  it("computes scoped platform overview analytics and daily/monthly scan series", async () => {
    await createFeedbackSession({ businessSlug: "admin-test-clinic" });

    const globalOverview = await getPlatformOverviewAnalytics(null);
    expect(globalOverview.summary.totalBusinesses).toBeGreaterThanOrEqual(2);
    expect(globalOverview.dailyScans.length).toBeGreaterThanOrEqual(1);
    expect(globalOverview.monthlyScans.length).toBeGreaterThanOrEqual(1);

    const vedaScoped = await getPlatformOverviewAnalytics(vedaId);
    expect(vedaScoped.summary.totalBusinesses).toBe(1);
    expect(vedaScoped.businessPerformance[0].businessId).toBe(vedaId);
  });

  it("updates business logo/branding and deletes a business cleanly", async () => {
    const updated = await updateBusiness(testBizId, {
      logoUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB",
      primaryColor: "#0F766E",
    });
    expect(updated.primaryColor).toBe("#0F766E");

    await deleteBusiness(testBizId);
    const check = await prisma.business.findUnique({ where: { id: testBizId } });
    expect(check).toBeNull();
  });
});
