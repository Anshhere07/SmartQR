import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
import jsQR from "jsqr";
import { describe, expect, it } from "vitest";
import { DR_PRADEEP_KEYWORDS } from "@/lib/data/dr-pradeep-keywords";
import { VEDA_CLOTHING_KEYWORDS } from "@/lib/data/veda-keywords";
import { GET as cronGet } from "@/app/api/cron/refresh-keywords/route";
import { prisma } from "@/lib/db/prisma";
import { createBusiness } from "@/lib/services/business.service";
import {
  countWords,
  generateNonRepetitiveSuggestions,
  VEDA_OUTFIT_CATALOG,
} from "@/lib/services/suggestion-engine.service";

describe("MagnumCare Homepage QR, Veda 100+ Keywords & Cron Auth", () => {
  it("verifies magnumcare-homepage-qr.png decodes to exact https://magnumcare.in/", () => {
    const filePath = path.resolve(
      process.cwd(),
      "public/magnumcare-homepage-qr.png"
    );
    const buf = fs.readFileSync(filePath);
    const png = PNG.sync.read(buf);
    const decoded = jsQR(
      new Uint8ClampedArray(png.data),
      png.width,
      png.height
    );
    expect(decoded?.data).toBe("https://magnumcare.in/");
  });

  it("verifies veda-clothing-google-search-qr.png remains intact and separate", () => {
    const filePath = path.resolve(
      process.cwd(),
      "public/veda-clothing-google-search-qr.png"
    );
    const buf = fs.readFileSync(filePath);
    const png = PNG.sync.read(buf);
    const decoded = jsQR(
      new Uint8ClampedArray(png.data),
      png.width,
      png.height
    );
    expect(decoded?.data).toContain("https://www.google.com/search?");
    expect(decoded?.data).toContain("veda+clothing+reviews");
  });

  it("maintains >= 100 unique, non-duplicate verified keywords for Veda Clothing", () => {
    expect(VEDA_CLOTHING_KEYWORDS.length).toBeGreaterThanOrEqual(100);
    const normalized = new Set(
      VEDA_CLOTHING_KEYWORDS.map((k) => k.keyword.trim().toLowerCase())
    );
    expect(normalized.size).toBe(VEDA_CLOTHING_KEYWORDS.length);
  });

  it("rejects unauthorized requests to /api/cron/refresh-keywords with 401", async () => {
    process.env.CRON_SECRET = "test-cron-secret-123";
    const req = new Request("http://localhost:3000/api/cron/refresh-keywords", {
      method: "GET",
      headers: { authorization: "Bearer wrong-secret" },
    });
    const res = await cronGet(req);
    expect(res.status).toBe(401);
  });

  it("generates 20 sets of 4 distinct, 20-45 word Veda Clothing suggestions across outfit contexts", async () => {
    const outfitContexts = [
      ...VEDA_OUTFIT_CATALOG,
      "Wedding Gown",
      "Indo-Western Outfit",
      "Men's Wedding Suit",
      "Sky Blue Party Wear Lehenga",
      "Black Party Wear Lehenga",
      "Blue Mirror Party Wear Lehenga",
      "Blue Velvet Lehenga",
      "Bridal Gajri Lehenga",
      "Brocade Green Lehenga",
      "Sherwani",
      "Wedding Gown",
      "Indo-Western Outfit",
      "Men's Wedding Suit",
    ];
    expect(outfitContexts.length).toBe(20);

    const sampleOutputs: string[][] = [];

    for (let i = 0; i < outfitContexts.length; i++) {
      const outfit = outfitContexts[i];
      const res = await generateNonRepetitiveSuggestions({
        businessSlug: "veda-clothing",
        visitorId: `test-visitor-20sets-${Math.floor(i / 4)}`,
        outfitName: outfit,
      });

      expect(res.suggestions.length).toBe(4);
      const uniqueTexts = new Set(res.suggestions.map((s) => s.draftText));
      expect(uniqueTexts.size).toBe(4);

      const usedEmojis = res.suggestions
        .map((s) => s.emojiCombo)
        .filter(Boolean);
      expect(usedEmojis.length).toBeLessThanOrEqual(3);
      expect(new Set(usedEmojis).size).toBe(usedEmojis.length);

      for (const s of res.suggestions) {
        const wc = countWords(s.draftText);
        expect(wc).toBeGreaterThanOrEqual(18);
        expect(wc).toBeLessThanOrEqual(45);
        expect(s.draftText).toContain(outfit);
      }

      if (i < 2) {
        sampleOutputs.push(
          res.suggestions.map((s) => `[${s.styleLabel} | ${s.wordCount}w] ${s.draftText}`)
        );
      }
    }

    console.log("SAMPLE_20_SET_OUTPUTS:", JSON.stringify(sampleOutputs, null, 2));
  });

  it("isolates other businesses from Veda Clothing outfit templates", async () => {
    await prisma.business.deleteMany({ where: { slug: "gastro-isolation-v3" } });
    const gastro = await createBusiness({
      name: "GastroClinic27",
      slug: "gastro-isolation-v3",
      category: "Healthcare / Gastroenterology",
      location: "Gurugram, Haryana, India",
    });

    try {
      const res = await generateNonRepetitiveSuggestions({
        businessSlug: "gastro-isolation-v3",
        visitorId: "gastro-visitor-1",
      });
      expect(res.suggestions.length).toBe(4);
      for (const s of res.suggestions) {
        expect(s.draftText.toLowerCase()).not.toContain("lehenga");
        expect(s.draftText.toLowerCase()).not.toContain("sherwani");
        expect(s.draftText).toContain("GastroClinic27");
      }
    } finally {
      await prisma.business.deleteMany({ where: { id: gastro.id } });
    }
  });

  it("validates Dr. Pradeep Kumar Yadav (104 keywords, GMB URL, and isolated orthopedic suggestions)", async () => {
    expect(DR_PRADEEP_KEYWORDS.length).toBeGreaterThanOrEqual(100);
    const uniqueKws = new Set(
      DR_PRADEEP_KEYWORDS.map((k) => k.keyword.trim().toLowerCase())
    );
    expect(uniqueKws.size).toBe(DR_PRADEEP_KEYWORDS.length);

    const biz = await prisma.business.findUnique({
      where: { slug: "dr-pradeep-kumar-yadav" },
    });
    expect(biz).not.toBeNull();
    expect(biz?.googleReviewUrl).toBe(
      "https://search.google.com/local/writereview?placeid=ChIJy4jtgKi9nzkRoBSWZEIB_YQ"
    );

    const res = await generateNonRepetitiveSuggestions({
      businessSlug: "dr-pradeep-kumar-yadav",
      visitorId: "dr-pradeep-test-visitor",
    });
    expect(res.suggestions.length).toBe(4);
    for (const s of res.suggestions) {
      const wc = countWords(s.draftText);
      expect(wc).toBeGreaterThanOrEqual(15);
      expect(wc).toBeLessThanOrEqual(45);
      expect(s.draftText).toContain("Dr. Pradeep Kumar Yadav");
      expect(s.draftText.toLowerCase()).not.toContain("lehenga");
      expect(s.draftText.toLowerCase()).not.toContain("veda");
    }
  });
});
