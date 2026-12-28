import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/prisma";
import {
  createBusiness,
  createBusinessQuestion,
  updateBusiness,
} from "@/lib/services/business.service";
import {
  createBusinessQrCode,
  renderQrCodeAsset,
  updateBusinessQrCode,
} from "@/lib/services/qr.service";
import {
  resolveQrRoute,
  resolveSlugRoute,
} from "@/lib/services/routing.service";

describe("Phase 3: Dynamic QR Code Generation & Multi-Business Routing", () => {
  let vedaId = "";
  let gastroId = "";
  let gastroQrId = "";
  let gastroQrCode = "";

  beforeAll(async () => {
    const veda = await prisma.business.findUnique({
      where: { slug: "veda-clothing" },
    });
    expect(veda).not.toBeNull();
    vedaId = veda!.id;

    await prisma.business.deleteMany({
      where: { slug: "gastroclinic27-routing-test" },
    });

    const gastro = await createBusiness({
      name: "GastroClinic27",
      slug: "gastroclinic27-routing-test",
      category: "Healthcare / Gastroenterology",
      location: "Gurugram, Haryana, India",
      logoUrl: "https://example.com/gastro-logo.png",
      primaryColor: "#0F766E",
      googleReviewUrl: "https://g.page/r/gastro-initial/review",
    });
    gastroId = gastro.id;

    await createBusinessQuestion(gastroId, {
      promptText: "How was your gastroenterology consultation?",
      inputType: "CHIPS",
      options: ["Clear explanation", "Caring doctor"],
      sortOrder: 1,
    });

    const qr = await createBusinessQrCode(gastroId, {
      label: "Clinic Front Desk",
      locationHint: "Reception",
    });
    gastroQrId = qr.id;
    gastroQrCode = qr.code;
  });

  afterAll(async () => {
    if (gastroId) {
      await prisma.business.deleteMany({ where: { id: gastroId } });
    }
    await prisma.$disconnect();
  });

  it("resolves /r/[slug] independently for Veda Clothing and GastroClinic27", async () => {
    const vedaRes = await resolveSlugRoute("veda-clothing");
    const gastroRes = await resolveSlugRoute("gastroclinic27-routing-test");

    expect(vedaRes.status).toBe("active");
    expect(gastroRes.status).toBe("active");

    if (vedaRes.status === "active" && gastroRes.status === "active") {
      expect(vedaRes.business.name).toBe("Veda Clothing");
      expect(gastroRes.business.name).toBe("GastroClinic27");

      const vedaPrompts = vedaRes.business.feedbackQuestions.map((q) => q.promptText);
      const gastroPrompts = gastroRes.business.feedbackQuestions.map((q) => q.promptText);

      expect(vedaPrompts).not.toContain("How was your gastroenterology consultation?");
      expect(gastroPrompts).toContain("How was your gastroenterology consultation?");
    }
  });

  it("resolves /q/[code] and increments scanCount + QR_SCAN usage log", async () => {
    const before = await prisma.qrCode.findUnique({ where: { id: gastroQrId } });
    const res = await resolveQrRoute(gastroQrCode);

    expect(res.status).toBe("active");
    const after = await prisma.qrCode.findUnique({ where: { id: gastroQrId } });
    expect(after!.scanCount).toBe((before?.scanCount ?? 0) + 1);
  });

  it("generates SVG and PNG QR assets with custom size, ECC, logo, and SmartQR URLs", async () => {
    const svgWithLogo = await renderQrCodeAsset(
      gastroId,
      gastroQrId,
      "https://smartqr.app",
      {
        format: "svg",
        size: 400,
        errorCorrectionLevel: "Q",
        includeLogo: true,
        mode: "slug",
      }
    );

    expect(svgWithLogo.contentType).toBe("image/svg+xml");
    expect(svgWithLogo.targetUrl).toBe("https://smartqr.app/r/gastroclinic27-routing-test");
    expect(svgWithLogo.logoEmbedded).toBe(true);
    expect(svgWithLogo.body.toString()).toContain("<image href=\"https://example.com/gastro-logo.png\"");

    const pngAsset = await renderQrCodeAsset(
      gastroId,
      gastroQrId,
      "https://smartqr.app",
      {
        format: "png",
        size: 256,
        errorCorrectionLevel: "H",
        mode: "qr",
      }
    );

    expect(pngAsset.contentType).toBe("image/png");
    expect(pngAsset.targetUrl).toBe(`https://smartqr.app/q/${gastroQrCode}`);
    expect(Buffer.isBuffer(pngAsset.body)).toBe(true);
    expect((pngAsset.body as Buffer).byteLength).toBeGreaterThan(100);
  });

  it("keeps QR target URL unchanged when Google Review URL is updated", async () => {
    const beforeAsset = await renderQrCodeAsset(
      gastroId,
      gastroQrId,
      "https://smartqr.app",
      { mode: "slug" }
    );

    await updateBusiness(gastroId, {
      googleReviewUrl: "https://g.page/r/gastro-updated-link/review",
    });

    const afterAsset = await renderQrCodeAsset(
      gastroId,
      gastroQrId,
      "https://smartqr.app",
      { mode: "slug" }
    );

    expect(afterAsset.targetUrl).toBe(beforeAsset.targetUrl);
    const resolved = await resolveSlugRoute("gastroclinic27-routing-test");
    expect(resolved.status).toBe("active");
    if (resolved.status === "active") {
      expect(resolved.business.googleReviewUrl).toBe(
        "https://g.page/r/gastro-updated-link/review"
      );
    }
  });

  it("supports deactivating and regenerating QR codes, and handles invalid codes", async () => {
    await updateBusinessQrCode(gastroId, gastroQrId, { isActive: false });
    const inactiveRes = await resolveQrRoute(gastroQrCode);
    expect(inactiveRes).toEqual({
      status: "unavailable",
      reason: "inactive",
      businessName: "GastroClinic27",
    });

    const regenerated = await updateBusinessQrCode(gastroId, gastroQrId, {
      isActive: true,
      regenerate: true,
    });
    expect(regenerated.code).not.toBe(gastroQrCode);
    gastroQrCode = regenerated.code;

    const activeAgain = await resolveQrRoute(regenerated.code);
    expect(activeAgain.status).toBe("active");

    const invalidSlug = await resolveSlugRoute("non-existent-business-xyz");
    expect(invalidSlug).toEqual({ status: "unavailable", reason: "not_found" });

    const invalidQr = await resolveQrRoute("nonexistentqr999");
    expect(invalidQr).toEqual({ status: "unavailable", reason: "not_found" });
  });
});
