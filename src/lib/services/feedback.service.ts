import { prisma } from "@/lib/db/prisma";
import { NotFoundError } from "@/lib/services/business.service";
import { generateReviewDrafts } from "@/lib/services/ai-draft.service";
import { isValidGoogleReviewUrl } from "@/lib/validators/url";
import type {
  completeSessionSchema,
  createSessionSchema,
  submitFeedbackAndDraftsSchema,
} from "@/lib/validators/feedback";
import type { z } from "zod";

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
  }
}

export async function createFeedbackSession(
  input: z.infer<typeof createSessionSchema>,
  userAgentHash?: string | null
) {
  let businessId: string;
  let qrCodeId: string | null = null;

  if (input.qrCode) {
    const qr = await prisma.qrCode.findUnique({
      where: { code: input.qrCode },
      include: { business: { select: { id: true, isActive: true } } },
    });
    if (!qr || !qr.isActive || !qr.business.isActive) {
      throw new NotFoundError("Active QR code not found");
    }
    businessId = qr.business.id;
    qrCodeId = qr.id;
  } else {
    const business = await prisma.business.findUnique({
      where: { slug: input.businessSlug },
      select: { id: true, isActive: true },
    });
    if (!business || !business.isActive) {
      throw new NotFoundError("Active business not found");
    }
    businessId = business.id;
  }

  return prisma.$transaction(async (tx) => {
    const session = await tx.feedbackSession.create({
      data: {
        businessId,
        qrCodeId,
        userAgentHash: userAgentHash ?? null,
      },
    });

    if (qrCodeId) {
      await tx.qrCode.update({
        where: { id: qrCodeId },
        data: { scanCount: { increment: 1 } },
      });
      await tx.usageLog.create({
        data: {
          businessId,
          qrCodeId,
          sessionId: session.id,
          eventType: "QR_SCAN",
        },
      });
    }

    await tx.usageLog.create({
      data: {
        businessId,
        qrCodeId,
        sessionId: session.id,
        eventType: "SESSION_STARTED",
      },
    });

    return session;
  });
}

export async function submitFeedbackAndGenerateDrafts(
  sessionId: string,
  input: z.infer<typeof submitFeedbackAndDraftsSchema>
) {
  const session = await prisma.feedbackSession.findUnique({
    where: { id: sessionId },
    include: {
      business: {
        include: {
          settings: true,
          keywords: {
            where: { isActive: true },
            orderBy: { weight: "desc" },
          },
          feedbackQuestions: {
            where: { isActive: true },
          },
        },
      },
    },
  });

  if (!session || !session.business.isActive) {
    throw new NotFoundError("Active feedback session not found");
  }

  // Strict tenant isolation: ensure every questionId belongs to session.businessId
  const validQuestionsMap = new Map(
    session.business.feedbackQuestions.map((q) => [q.id, q])
  );
  for (const ans of input.answers) {
    if (!validQuestionsMap.has(ans.questionId)) {
      throw new ValidationError(
        `Question ${ans.questionId} does not belong to this business`
      );
    }
  }

  // Enforce regeneration limit per session
  const existingRegenCount = await prisma.usageLog.count({
    where: {
      businessId: session.businessId,
      sessionId: session.id,
      eventType: "DRAFTS_GENERATED",
    },
  });
  const maxRegens = Math.max(5, session.business.settings?.maxDraftRegens ?? 5);
  if (existingRegenCount >= maxRegens) {
    throw new ValidationError("Maximum draft generation limit reached for this session");
  }

  const answeredAspects = input.answers.map((ans) => {
    const q = validQuestionsMap.get(ans.questionId)!;
    const answerStr = Array.isArray(ans.answerValue)
      ? ans.answerValue.join(", ")
      : ans.answerValue;
    return { prompt: q.promptText, answer: answerStr };
  });

  const draftResult = await generateReviewDrafts({
    businessName: session.business.name,
    businessCategory: session.business.category,
    businessLocation: session.business.location,
    aiTone: session.business.settings?.aiTone ?? "natural_warm",
    contextSummary: session.business.settings?.contextSummary ?? null,
    businessKeywords: session.business.keywords.map((k) => k.keyword),
    rating: input.rating,
    answeredAspects,
    freeTextNote: input.freeTextNote ?? null,
    draftCount: 4,
  });

  return prisma.$transaction(async (tx) => {
    await tx.feedbackSession.update({
      where: { id: session.id },
      data: {
        rating: input.rating,
        freeTextNote: input.freeTextNote ?? null,
      },
    });

    for (const ans of input.answers) {
      const serialized = Array.isArray(ans.answerValue)
        ? JSON.stringify(ans.answerValue)
        : ans.answerValue;
      await tx.feedbackAnswer.upsert({
        where: {
          sessionId_questionId: {
            sessionId: session.id,
            questionId: ans.questionId,
          },
        },
        create: {
          businessId: session.businessId,
          sessionId: session.id,
          questionId: ans.questionId,
          answerValue: serialized,
        },
        update: {
          answerValue: serialized,
        },
      });
    }

    await tx.reviewDraft.deleteMany({
      where: { sessionId: session.id, businessId: session.businessId },
    });

    const createdDrafts = await Promise.all(
      draftResult.drafts.map((text, index) =>
        tx.reviewDraft.create({
          data: {
            businessId: session.businessId,
            sessionId: session.id,
            draftIndex: index,
            draftText: text,
            modelUsed: draftResult.modelUsed,
          },
        })
      )
    );

    await tx.usageLog.createMany({
      data: [
        {
          businessId: session.businessId,
          qrCodeId: session.qrCodeId,
          sessionId: session.id,
          eventType: "RATING_SELECTED",
          metadataJson: JSON.stringify({ rating: input.rating }),
        },
        {
          businessId: session.businessId,
          qrCodeId: session.qrCodeId,
          sessionId: session.id,
          eventType: "ANSWERS_SUBMITTED",
          metadataJson: JSON.stringify({
            answerCount: input.answers.length,
            hasNote: Boolean(input.freeTextNote),
          }),
        },
        {
          businessId: session.businessId,
          qrCodeId: session.qrCodeId,
          sessionId: session.id,
          eventType: "DRAFTS_GENERATED",
          metadataJson: JSON.stringify({
            modelUsed: draftResult.modelUsed,
            count: createdDrafts.length,
          }),
        },
      ],
    });

    return {
      sessionId: session.id,
      rating: input.rating,
      drafts: createdDrafts,
    };
  });
}

/**
 * Completes a session and returns the business's Google Review URL.
 * Never gates or blocks access based on star rating.
 */
export async function completeFeedbackSession(
  sessionId: string,
  input: z.infer<typeof completeSessionSchema>
) {
  const session = await prisma.feedbackSession.findUnique({
    where: { id: sessionId },
    include: {
      business: {
        select: {
          id: true,
          googleReviewUrl: true,
          isActive: true,
        },
      },
    },
  });

  if (!session || !session.business.isActive) {
    throw new NotFoundError("Active feedback session not found");
  }

  return prisma.$transaction(async (tx) => {
    if (input.selectedDraftId) {
      const draft = await tx.reviewDraft.findFirst({
        where: {
          id: input.selectedDraftId,
          sessionId: session.id,
          businessId: session.businessId,
        },
      });
      if (!draft) {
        throw new ValidationError("Selected draft does not belong to this session");
      }

      await tx.reviewDraft.updateMany({
        where: { sessionId: session.id, businessId: session.businessId },
        data: { isSelected: false },
      });

      await tx.reviewDraft.update({
        where: { id: draft.id },
        data: {
          isSelected: true,
          editedText: input.editedText ?? null,
        },
      });
    }

    const validGoogleUrl = isValidGoogleReviewUrl(session.business.googleReviewUrl)
      ? session.business.googleReviewUrl.trim()
      : null;

    const updated = await tx.feedbackSession.update({
      where: { id: session.id },
      data: {
        copiedToClipboard: input.copiedToClipboard,
        redirectedToGoogle: Boolean(validGoogleUrl),
        redirectedAt: validGoogleUrl ? new Date() : null,
      },
    });

    const existingLogs = await tx.usageLog.findMany({
      where: {
        sessionId: session.id,
        eventType: {
          in: [
            "DRAFT_SELECTED",
            "DRAFT_COPIED",
            "GOOGLE_REDIRECTED",
            "CONTINUE_CLICKED",
          ],
        },
      },
      select: { eventType: true },
    });
    const loggedSet = new Set(existingLogs.map((l) => l.eventType));
    const eventsToInsert: Array<{
      businessId: string;
      qrCodeId: string | null;
      sessionId: string;
      eventType:
        | "DRAFT_SELECTED"
        | "DRAFT_COPIED"
        | "GOOGLE_REDIRECTED"
        | "CONTINUE_CLICKED";
      metadataJson?: string;
    }> = [];

    if (input.selectedDraftId && !loggedSet.has("DRAFT_SELECTED")) {
      eventsToInsert.push({
        businessId: session.businessId,
        qrCodeId: session.qrCodeId,
        sessionId: session.id,
        eventType: "DRAFT_SELECTED",
      });
    }
    if (input.copiedToClipboard && !loggedSet.has("DRAFT_COPIED")) {
      eventsToInsert.push({
        businessId: session.businessId,
        qrCodeId: session.qrCodeId,
        sessionId: session.id,
        eventType: "DRAFT_COPIED",
      });
    }
    const terminalType = validGoogleUrl ? "GOOGLE_REDIRECTED" : "CONTINUE_CLICKED";
    if (!loggedSet.has(terminalType)) {
      eventsToInsert.push({
        businessId: session.businessId,
        qrCodeId: session.qrCodeId,
        sessionId: session.id,
        eventType: terminalType,
        metadataJson: JSON.stringify({
          copiedToClipboard: input.copiedToClipboard,
          hasEditedText: Boolean(input.editedText),
          hasValidGoogleUrl: Boolean(validGoogleUrl),
        }),
      });
    }

    if (eventsToInsert.length > 0) {
      await tx.usageLog.createMany({ data: eventsToInsert });
    }

    return {
      sessionId: updated.id,
      googleReviewUrl: validGoogleUrl,
      redirectedToGoogle: updated.redirectedToGoogle,
    };
  });
}

export async function getBusinessAnalytics(businessId: string) {
  const [totalScans, totalSessions, completedRedirects, ratingGroups, qrBreakdown] =
    await Promise.all([
      prisma.usageLog.count({
        where: { businessId, eventType: "QR_SCAN" },
      }),
      prisma.feedbackSession.count({
        where: { businessId },
      }),
      prisma.feedbackSession.count({
        where: { businessId, redirectedToGoogle: true },
      }),
      prisma.feedbackSession.groupBy({
        by: ["rating"],
        where: { businessId, rating: { not: null } },
        _count: { rating: true },
      }),
      prisma.qrCode.findMany({
        where: { businessId },
        select: { id: true, code: true, label: true, scanCount: true, isActive: true },
        orderBy: { scanCount: "desc" },
      }),
    ]);

  return {
    businessId,
    funnel: {
      totalScans,
      totalSessions,
      completedRedirects,
    },
    ratingDistribution: ratingGroups.map((g) => ({
      rating: g.rating,
      count: g._count.rating,
    })),
    qrCodes: qrBreakdown,
  };
}

export async function listBusinessSessionsPaginated(
  businessId: string,
  page = 1,
  limit = 20
) {
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(50, Math.max(1, limit));
  const skip = (safePage - 1) * safeLimit;

  const [items, total] = await Promise.all([
    prisma.feedbackSession.findMany({
      where: { businessId },
      orderBy: { createdAt: "desc" },
      skip,
      take: safeLimit,
      select: {
        id: true,
        rating: true,
        copiedToClipboard: true,
        redirectedToGoogle: true,
        createdAt: true,
      },
    }),
    prisma.feedbackSession.count({ where: { businessId } }),
  ]);

  return {
    items,
    page: safePage,
    limit: safeLimit,
    total,
    totalPages: Math.ceil(total / safeLimit),
  };
}
