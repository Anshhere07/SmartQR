import crypto from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import { NotFoundError } from "@/lib/services/business.service";

export type SuggestionStyle =
  | "NATURAL_SIMPLE"
  | "FIT_ALTERATIONS"
  | "OUTFIT_FOCUSED"
  | "OVERALL_EXPERIENCE";

export interface GeneratedSuggestion {
  id: string;
  draftIndex: number;
  style: SuggestionStyle;
  styleLabel: string;
  draftText: string;
  wordCount: number;
  emojiCombo: string;
}

const EMOJI_OPTIONS = ["", "😊", "✨", "❤️", "👍"];

export const VEDA_OUTFIT_CATALOG = [
  "Sky Blue Party Wear Lehenga",
  "Black Party Wear Lehenga",
  "Blue Mirror Party Wear Lehenga",
  "Blue Velvet Lehenga",
  "Bridal Gajri Lehenga",
  "Brocade Green Lehenga",
  "Sherwani",
] as const;

function getCompatibleVedaKeywords(outfit: string): string[] {
  const lower = outfit.toLowerCase();
  if (lower.includes("sherwani") || lower.includes("suit")) {
    return [
      "wedding clothes on rent",
      "sherwani on rent",
      "men's wedding wear",
      "wedding outfit rental",
      "outfit fitting",
      "clothing alterations",
      "Veda Clothing Gurugram",
    ];
  }
  if (lower.includes("gown")) {
    return [
      "wedding clothes on rent",
      "wedding gown on rent",
      "wedding outfit rental",
      "outfit fitting",
      "clothing alterations",
      "Veda Clothing Gurugram",
    ];
  }
  return [
    "wedding clothes on rent",
    "lehenga on rent",
    "bridal lehenga on rent",
    "party wear lehenga",
    "wedding outfit rental",
    "designer lehenga",
    "outfit fitting",
    "clothing alterations",
    "Veda Clothing Gurugram",
  ];
}

function hashValue(val: string): string {
  return crypto.createHash("sha256").update(val).digest("hex").slice(0, 24);
}

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

interface VedaPatternSpec {
  key: string;
  style: SuggestionStyle;
  styleLabel: string;
  build: (ctx: {
    outfit: string;
    kw1: string;
    kw2: string;
    emoji: string;
  }) => string;
}

/**
 * Natural, customer-perspective 20–45 word templates for Veda Clothing
 * (wedding & occasion-wear rental in Gurugram).
 */
const VEDA_PATTERN_POOL: VedaPatternSpec[] = [
  // 1. Natural & Simple (20–30 words)
  {
    key: "veda_simple_v1",
    style: "NATURAL_SIMPLE",
    styleLabel: "Natural & Simple",
    build: ({ outfit, kw1, emoji }) =>
      `Tried ${kw1} at Veda Clothing Gurugram for a family wedding. The ${outfit} looked great and the rental process felt simple and convenient.${emoji ? " " + emoji : ""}`,
  },
  {
    key: "veda_simple_v2",
    style: "NATURAL_SIMPLE",
    styleLabel: "Natural & Simple",
    build: ({ outfit, kw1, emoji }) =>
      `Rented the ${outfit} from Veda Clothing Gurugram. Finding ${kw1} without buying something for a single function was so easy and stress-free.${emoji ? " " + emoji : ""}`,
  },
  {
    key: "veda_simple_v3",
    style: "NATURAL_SIMPLE",
    styleLabel: "Natural & Simple",
    build: ({ outfit, kw1, emoji }) =>
      `Picked up ${kw1} at Veda Clothing in Gurugram. Tried the ${outfit} for an upcoming function and found the whole rental experience smooth.${emoji ? " " + emoji : ""}`,
  },

  // 2. Fit & Alterations (25–38 words)
  {
    key: "veda_fit_v1",
    style: "FIT_ALTERATIONS",
    styleLabel: "Fit & Alterations",
    build: ({ outfit, kw1, kw2, emoji }) =>
      `Booked the ${outfit} from Veda Clothing Gurugram. The ${kw1} and ${kw2} made it comfortable to wear for hours at the function, and it arrived clean and ready.${emoji ? " " + emoji : ""}`,
  },
  {
    key: "veda_fit_v2",
    style: "FIT_ALTERATIONS",
    styleLabel: "Fit & Alterations",
    build: ({ outfit, kw1, kw2, emoji }) =>
      `Really liked the ${kw1} on the ${outfit} at Veda Clothing. Their ${kw2} ensured it sat nicely without feeling tight, which made a big difference for a long wedding evening.${emoji ? " " + emoji : ""}`,
  },
  {
    key: "veda_fit_v3",
    style: "FIT_ALTERATIONS",
    styleLabel: "Fit & Alterations",
    build: ({ outfit, kw1, emoji }) =>
      `Tried ${kw1} for the ${outfit} at Veda Clothing Gurugram. Having the size adjusted properly made the outfit comfortable throughout the celebration and saved last-minute tailoring hassle.${emoji ? " " + emoji : ""}`,
  },

  // 3. Outfit-Focused (24–38 words)
  {
    key: "veda_outfit_v1",
    style: "OUTFIT_FOCUSED",
    styleLabel: "Outfit-Focused",
    build: ({ outfit, kw1, emoji }) =>
      `Went with the ${outfit} from Veda Clothing Gurugram for a wedding function. Great option for ${kw1}, and the fabric and detailing looked lovely in person and in photos.${emoji ? " " + emoji : ""}`,
  },
  {
    key: "veda_outfit_v2",
    style: "OUTFIT_FOCUSED",
    styleLabel: "Outfit-Focused",
    build: ({ outfit, kw1, kw2, emoji }) =>
      `Chose the ${outfit} when looking for ${kw1} in Gurugram. Veda Clothing had a neat ${kw2} collection, and the outfit looked fresh, clean, and well maintained.${emoji ? " " + emoji : ""}`,
  },
  {
    key: "veda_outfit_v3",
    style: "OUTFIT_FOCUSED",
    styleLabel: "Outfit-Focused",
    build: ({ outfit, kw1, emoji }) =>
      `Rented the ${outfit} from Veda Clothing for an occasion. If you want ${kw1} that looks elegant without spending on a brand-new purchase, this piece is worth checking out.${emoji ? " " + emoji : ""}`,
  },

  // 4. Overall Experience (28–42 words)
  {
    key: "veda_overall_v1",
    style: "OVERALL_EXPERIENCE",
    styleLabel: "Overall Experience",
    build: ({ outfit, kw1, kw2, emoji }) =>
      `Had a smooth ${kw1} experience at Veda Clothing Gurugram. From browsing options like the ${outfit} to picking up a freshly dry-cleaned piece, their ${kw2} collection made getting wedding-ready easy.${emoji ? " " + emoji : ""}`,
  },
  {
    key: "veda_overall_v2",
    style: "OVERALL_EXPERIENCE",
    styleLabel: "Overall Experience",
    build: ({ outfit, kw1, kw2, emoji }) =>
      `Very satisfied with my visit to Veda Clothing Gurugram for ${kw1}. The ${outfit} was clean and ready on time, and it is a convenient spot for ${kw2} when you have family functions.${emoji ? " " + emoji : ""}`,
  },
  {
    key: "veda_overall_v3",
    style: "OVERALL_EXPERIENCE",
    styleLabel: "Overall Experience",
    build: ({ outfit, kw1, kw2, emoji }) =>
      `Good experience using Veda Clothing Gurugram for ${kw1}. They carry a nice range of ${kw2} including the ${outfit}, and renting instead of buying saved both closet space and time.${emoji ? " " + emoji : ""}`,
  },
];

const ORTHO_SERVICES = [
  "Knee Replacement",
  "Hip Replacement",
  "Fracture Care",
  "Spine Care",
  "Joint Pain Treatment",
  "Sports Injury Care",
  "Pediatric Orthopedic Care",
] as const;

const ORTHO_KEYWORDS = [
  "orthopedic surgeon in Shahjahanpur",
  "joint pain treatment",
  "fracture care",
  "knee replacement",
  "hip replacement",
  "spine care",
  "clear diagnosis",
  "Satyanand Hospital",
  "smooth recovery",
] as const;

const ORTHO_PATTERN_POOL: Array<{
  key: string;
  style: SuggestionStyle;
  styleLabel: string;
  build: (ctx: {
    name: string;
    service: string;
    kw1: string;
    kw2: string;
    emoji: string;
  }) => string;
}> = [
  {
    key: "ortho_simple_v1",
    style: "NATURAL_SIMPLE",
    styleLabel: "Natural & Simple",
    build: ({ name, service, kw1, emoji }) =>
      `Consulted ${name} at Satyanand Hospital for ${service.toLowerCase()}. Found a very ${kw1} and felt reassured throughout the visit.${emoji ? " " + emoji : ""}`,
  },
  {
    key: "ortho_simple_v2",
    style: "NATURAL_SIMPLE",
    styleLabel: "Natural & Simple",
    build: ({ name, service, kw1, emoji }) =>
      `Visited ${name} in Shahjahanpur regarding ${service.toLowerCase()}. Great ${kw1} and a straightforward consultation experience.${emoji ? " " + emoji : ""}`,
  },
  {
    key: "ortho_fit_v1",
    style: "FIT_ALTERATIONS",
    styleLabel: "Consultation & Care",
    build: ({ name, service, kw1, kw2, emoji }) =>
      `Appreciate how patiently ${name} explained the ${service.toLowerCase()} plan. The ${kw1} and ${kw2} made everything easy to understand.${emoji ? " " + emoji : ""}`,
  },
  {
    key: "ortho_outfit_v1",
    style: "OUTFIT_FOCUSED",
    styleLabel: "Treatment-Focused",
    build: ({ name, service, kw1, emoji }) =>
      `Sought ${service} under ${name} in Shahjahanpur. Reliable ${kw1} with clear medical guidance from start to follow-up.${emoji ? " " + emoji : ""}`,
  },
  {
    key: "ortho_overall_v1",
    style: "OVERALL_EXPERIENCE",
    styleLabel: "Overall Experience",
    build: ({ name, service, kw1, kw2, emoji }) =>
      `Had a very good experience with ${name} for ${service.toLowerCase()}. Between the ${kw1} and ${kw2}, the care felt dependable and well organized.${emoji ? " " + emoji : ""}`,
  },
];

interface GenericPatternSpec {
  key: string;
  style: SuggestionStyle;
  styleLabel: string;
  build: (ctx: {
    name: string;
    category: string;
    location: string;
    kw1: string;
    kw2: string;
    emoji: string;
  }) => string;
}

const GENERIC_PATTERN_POOL: GenericPatternSpec[] = [
  {
    key: "gen_simple_v1",
    style: "NATURAL_SIMPLE",
    styleLabel: "Natural & Simple",
    build: ({ name, location, kw1, emoji }) =>
      `Visited ${name} in ${location} recently and noticed the ${kw1} right away. Easy to explore and a pleasant visit overall.${emoji ? " " + emoji : ""}`,
  },
  {
    key: "gen_fit_v1",
    style: "FIT_ALTERATIONS",
    styleLabel: "Experience & Comfort",
    build: ({ name, location, kw1, kw2, emoji }) =>
      `Stopped by ${name} in ${location} and appreciated the ${kw1} and ${kw2}. Everything felt well organized and comfortable during the visit.${emoji ? " " + emoji : ""}`,
  },
  {
    key: "gen_outfit_v1",
    style: "OUTFIT_FOCUSED",
    styleLabel: "Service-Focused",
    build: ({ name, category, location, kw1, emoji }) =>
      `Checked out ${name} in ${location} for ${category.toLowerCase()}. The focus on ${kw1} made a clear, positive impression.${emoji ? " " + emoji : ""}`,
  },
  {
    key: "gen_overall_v1",
    style: "OVERALL_EXPERIENCE",
    styleLabel: "Overall Experience",
    build: ({ name, location, kw1, kw2, emoji }) =>
      `Had a smooth visit to ${name} in ${location}. Between ${kw1} and ${kw2}, the overall experience was straightforward and worth recommending.${emoji ? " " + emoji : ""}`,
  },
];

export async function generateNonRepetitiveSuggestions(params: {
  businessSlug?: string;
  qrCode?: string;
  visitorId?: string;
  outfitName?: string;
  userAgentHash?: string | null;
}) {
  let businessId: string;
  let qrCodeId: string | null = null;

  if (params.qrCode) {
    const qr = await prisma.qrCode.findUnique({
      where: { code: params.qrCode.trim() },
      include: { business: { select: { id: true, isActive: true } } },
    });
    if (!qr || !qr.isActive || !qr.business.isActive) {
      throw new NotFoundError("Active QR code not found");
    }
    businessId = qr.business.id;
    qrCodeId = qr.id;
  } else if (params.businessSlug) {
    const biz = await prisma.business.findUnique({
      where: { slug: params.businessSlug.trim().toLowerCase() },
      select: { id: true, isActive: true },
    });
    if (!biz || !biz.isActive) {
      throw new NotFoundError("Active business not found");
    }
    businessId = biz.id;
  } else {
    throw new NotFoundError("Business identifier is required");
  }

  const business = await prisma.business.findUnique({
    where: { id: businessId },
    include: {
      settings: true,
      keywords: {
        where: { isActive: true, isApproved: true },
        orderBy: [{ weight: "desc" }, { updatedAt: "desc" }],
      },
    },
  });

  if (!business || !business.isActive) {
    throw new NotFoundError("Active business not found");
  }

  const visitorHash = hashValue(params.visitorId || crypto.randomUUID());
  const nonRepetitionDays = business.settings?.nonRepetitionDays ?? 30;
  const windowStart = new Date(
    Date.now() - nonRepetitionDays * 24 * 60 * 60 * 1000
  );

  const recentUsage = await prisma.suggestionUsage.findMany({
    where: {
      businessId: business.id,
      visitorHash,
      createdAt: { gte: windowStart },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const usedTemplateKeys = new Set(recentUsage.map((u) => u.templateKey));
  const usedHashes = new Set(recentUsage.map((u) => u.suggestionHash));
  const usedEmojis = new Set(
    recentUsage.map((u) => u.emojiCombo ?? "").filter(Boolean)
  );

  const isVeda = business.slug === "veda-clothing";
  const isDrPradeep = business.slug === "dr-pradeep-kumar-yadav";
  const styles: SuggestionStyle[] = [
    "NATURAL_SIMPLE",
    "FIT_ALTERATIONS",
    "OUTFIT_FOCUSED",
    "OVERALL_EXPERIENCE",
  ];
  const sessionUsedEmojis = new Set<string>();
  const pickedSuggestions: Array<{
    style: SuggestionStyle;
    styleLabel: string;
    templateKey: string;
    text: string;
    emojiCombo: string;
    suggestionHash: string;
  }> = [];

  if (isVeda) {
    const outfitPool = params.outfitName
      ? [params.outfitName]
      : [...VEDA_OUTFIT_CATALOG];

    // Pair distinct keywords per style so no two suggestions share the same keyword combo
    const kwPairsByStyle: Record<SuggestionStyle, [string, string]> = {
      NATURAL_SIMPLE: ["wedding clothes on rent", "Veda Clothing Gurugram"],
      FIT_ALTERATIONS: ["outfit fitting", "clothing alterations"],
      OUTFIT_FOCUSED: ["lehenga on rent", "designer lehenga"],
      OVERALL_EXPERIENCE: ["wedding outfit rental", "party wear lehenga"],
    };

    for (let i = 0; i < styles.length; i++) {
      const style = styles[i];
      const candidates = VEDA_PATTERN_POOL.filter((p) => p.style === style);
      const unseen = candidates.filter((c) => !usedTemplateKeys.has(c.key));
      const pool = unseen.length > 0 ? unseen : candidates;
      const pattern = pool[(recentUsage.length + i) % pool.length];

      const outfit =
        outfitPool[(recentUsage.length + i) % outfitPool.length];
      const compatKws = getCompatibleVedaKeywords(outfit);
      const basePair = kwPairsByStyle[style];
      // Rotate through outfit-compatible keywords on subsequent sessions for freshness
      const altKw1 =
        recentUsage.length > 0
          ? compatKws[(recentUsage.length + i * 2) % compatKws.length]
          : basePair[0];
      const altKw2 =
        recentUsage.length > 0
          ? compatKws[(recentUsage.length + i * 2 + 3) % compatKws.length]
          : basePair[1];

      // Ensure style 2 (Fit & Alterations) uses fitting/alterations keywords naturally
      const kw1 = style === "FIT_ALTERATIONS" ? "outfit fitting" : altKw1;
      const kw2 = style === "FIT_ALTERATIONS" ? "clothing alterations" : altKw2;

      // Keep at least one suggestion without emoji (index 1)
      let emoji = "";
      if (i !== 1) {
        const available = EMOJI_OPTIONS.filter(
          (e) => e !== "" && !sessionUsedEmojis.has(e) && !usedEmojis.has(e)
        );
        const fallback = EMOJI_OPTIONS.filter(
          (e) => e !== "" && !sessionUsedEmojis.has(e)
        );
        const emojiPool = available.length > 0 ? available : fallback;
        emoji = emojiPool[(recentUsage.length + i) % emojiPool.length] ?? "";
        if (emoji) sessionUsedEmojis.add(emoji);
      }

      let text = pattern.build({ outfit, kw1, kw2, emoji });
      let suggestionHash = hashValue(text);
      if (usedHashes.has(suggestionHash) && !params.outfitName) {
        const altOutfit =
          outfitPool[(recentUsage.length + i + 2) % outfitPool.length];
        text = pattern.build({ outfit: altOutfit, kw1, kw2, emoji });
        suggestionHash = hashValue(text);
      }

      pickedSuggestions.push({
        style,
        styleLabel: pattern.styleLabel,
        templateKey: pattern.key,
        text,
        emojiCombo: emoji,
        suggestionHash,
      });
    }
  } else if (isDrPradeep) {
    for (let i = 0; i < styles.length; i++) {
      const style = styles[i];
      const candidates = ORTHO_PATTERN_POOL.filter((p) => p.style === style);
      const unseen = candidates.filter((c) => !usedTemplateKeys.has(c.key));
      const pool = unseen.length > 0 ? unseen : candidates;
      const pattern = pool[(recentUsage.length + i) % pool.length];

      const service = ORTHO_SERVICES[(recentUsage.length + i) % ORTHO_SERVICES.length];
      const kw1 = ORTHO_KEYWORDS[(recentUsage.length + i * 2) % ORTHO_KEYWORDS.length];
      const kw2 = ORTHO_KEYWORDS[(recentUsage.length + i * 2 + 3) % ORTHO_KEYWORDS.length];

      let emoji = "";
      if (i !== 1) {
        const emojiPool = EMOJI_OPTIONS.filter(
          (e) => e !== "" && !sessionUsedEmojis.has(e)
        );
        emoji = emojiPool[(recentUsage.length + i) % emojiPool.length] ?? "";
        if (emoji) sessionUsedEmojis.add(emoji);
      }

      const text = pattern.build({
        name: business.name,
        service,
        kw1,
        kw2,
        emoji,
      });
      pickedSuggestions.push({
        style,
        styleLabel: pattern.styleLabel,
        templateKey: pattern.key,
        text,
        emojiCombo: emoji,
        suggestionHash: hashValue(text),
      });
    }
  } else {
    const kwPool =
      business.keywords.length > 0
        ? business.keywords.map((k) => k.keyword)
        : [business.category.toLowerCase(), "service quality"];

    for (let i = 0; i < styles.length; i++) {
      const style = styles[i];
      const pattern =
        GENERIC_PATTERN_POOL.find((p) => p.style === style) ??
        GENERIC_PATTERN_POOL[0];
      const kwOffset = (recentUsage.length + i * 2) % kwPool.length;
      const kw1 = kwPool[kwOffset % kwPool.length];
      const kw2 = kwPool[(kwOffset + 1) % kwPool.length];

      let emoji = "";
      if (i !== 1) {
        const emojiPool = EMOJI_OPTIONS.filter(
          (e) => e !== "" && !sessionUsedEmojis.has(e)
        );
        emoji = emojiPool[i % emojiPool.length] ?? "";
        if (emoji) sessionUsedEmojis.add(emoji);
      }

      const text = pattern.build({
        name: business.name,
        category: business.category,
        location: business.location,
        kw1,
        kw2,
        emoji,
      });
      pickedSuggestions.push({
        style,
        styleLabel: pattern.styleLabel,
        templateKey: pattern.key,
        text,
        emojiCombo: emoji,
        suggestionHash: hashValue(text),
      });
    }
  }

  return prisma.$transaction(async (tx) => {
    const session = await tx.feedbackSession.create({
      data: {
        businessId: business.id,
        qrCodeId,
        userAgentHash: params.userAgentHash ?? null,
      },
    });

    if (qrCodeId) {
      await tx.qrCode.update({
        where: { id: qrCodeId },
        data: { scanCount: { increment: 1 } },
      });
      await tx.usageLog.create({
        data: {
          businessId: business.id,
          qrCodeId,
          sessionId: session.id,
          eventType: "QR_SCAN",
        },
      });
    }

    await tx.usageLog.createMany({
      data: [
        {
          businessId: business.id,
          qrCodeId,
          sessionId: session.id,
          eventType: "SESSION_STARTED",
        },
        {
          businessId: business.id,
          qrCodeId,
          sessionId: session.id,
          eventType: "DRAFTS_GENERATED",
          metadataJson: JSON.stringify({
            engine: isVeda ? "veda-rental-v3" : "generic-v3",
            count: pickedSuggestions.length,
          }),
        },
      ],
    });

    const createdDrafts = await Promise.all(
      pickedSuggestions.map((item, idx) =>
        tx.reviewDraft.create({
          data: {
            businessId: business.id,
            sessionId: session.id,
            draftIndex: idx,
            draftText: item.text,
            modelUsed: `${item.style.toLowerCase()}:${item.templateKey}`,
          },
        })
      )
    );

    await tx.suggestionUsage.createMany({
      data: pickedSuggestions.map((item) => ({
        businessId: business.id,
        sessionId: session.id,
        visitorHash,
        templateKey: item.templateKey,
        suggestionHash: item.suggestionHash,
        emojiCombo: item.emojiCombo || null,
      })),
    });

    const suggestions: GeneratedSuggestion[] = createdDrafts.map((d, idx) => ({
      id: d.id,
      draftIndex: idx,
      style: pickedSuggestions[idx].style,
      styleLabel: pickedSuggestions[idx].styleLabel,
      draftText: d.draftText,
      wordCount: countWords(d.draftText),
      emojiCombo: pickedSuggestions[idx].emojiCombo,
    }));

    return {
      sessionId: session.id,
      suggestions,
    };
  });
}
