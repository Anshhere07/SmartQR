import { prisma } from "@/lib/db/prisma";
import type {
  createBusinessSchema,
  createKeywordSchema,
  createQuestionSchema,
  updateBusinessSchema,
  updateBusinessSettingsSchema,
  updateKeywordSchema,
  updateQuestionSchema,
} from "@/lib/validators/business";
import type { z } from "zod";

export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
  }
}

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
  }
}

export async function listBusinesses(scopedBusinessId: string | null) {
  return prisma.business.findMany({
    where: scopedBusinessId ? { id: scopedBusinessId } : undefined,
    include: {
      settings: true,
      _count: {
        select: {
          qrCodes: true,
          feedbackSessions: true,
          feedbackQuestions: true,
          keywords: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getBusinessById(businessId: string) {
  const [business, suggestionUsageCount] = await Promise.all([
    prisma.business.findUnique({
      where: { id: businessId },
      include: {
        settings: true,
        keywords: { orderBy: [{ isActive: "desc" }, { weight: "desc" }] },
        feedbackQuestions: { orderBy: { sortOrder: "asc" } },
        qrCodes: { orderBy: { createdAt: "desc" } },
        keywordRefreshLogs: {
          orderBy: { executedAt: "desc" },
          take: 5,
        },
        reviewTemplates: {
          orderBy: { createdAt: "desc" },
        },
      },
    }),
    prisma.suggestionUsage.count({ where: { businessId } }),
  ]);
  if (!business) {
    throw new NotFoundError("Business not found");
  }
  return { ...business, suggestionUsageCount };
}

/**
 * Public projection for customer-facing QR landing pages.
 * Strictly scoped by slug and active status; never exposes admin or cross-tenant data.
 */
export async function getPublicBusinessBySlug(slug: string) {
  const business = await prisma.business.findUnique({
    where: { slug: slug.trim().toLowerCase() },
    select: {
      id: true,
      name: true,
      slug: true,
      category: true,
      address: true,
      location: true,
      logoUrl: true,
      primaryColor: true,
      secondaryColor: true,
      googleReviewUrl: true,
      isActive: true,
      settings: {
        select: {
          draftCount: true,
          allowCustomEdit: true,
          showKeywordsHint: true,
        },
      },
      feedbackQuestions: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          promptText: true,
          inputType: true,
          optionsJson: true,
          sortOrder: true,
          isRequired: true,
        },
      },
    },
  });

  if (!business || !business.isActive) {
    throw new NotFoundError("Active business not found");
  }

  return {
    ...business,
    feedbackQuestions: business.feedbackQuestions.map((q) => ({
      id: q.id,
      promptText: q.promptText,
      inputType: q.inputType,
      options: q.optionsJson ? (JSON.parse(q.optionsJson) as string[]) : [],
      sortOrder: q.sortOrder,
      isRequired: q.isRequired,
    })),
  };
}

export async function createBusiness(input: z.infer<typeof createBusinessSchema>) {
  const existing = await prisma.business.findUnique({
    where: { slug: input.slug },
    select: { id: true },
  });
  if (existing) {
    throw new ConflictError(`Business slug "${input.slug}" is already in use`);
  }

  return prisma.business.create({
    data: {
      name: input.name,
      slug: input.slug,
      category: input.category,
      address: input.address ?? null,
      location: input.location,
      logoUrl: input.logoUrl ?? null,
      primaryColor: input.primaryColor ?? "#111827",
      secondaryColor: input.secondaryColor ?? "#F3F4F6",
      googleReviewUrl: input.googleReviewUrl ?? null,
      isActive: input.isActive ?? true,
      settings: {
        create: {},
      },
    },
    include: { settings: true },
  });
}

export async function updateBusiness(
  businessId: string,
  input: z.infer<typeof updateBusinessSchema>
) {
  if (input.slug) {
    const existing = await prisma.business.findFirst({
      where: { slug: input.slug, NOT: { id: businessId } },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictError(`Business slug "${input.slug}" is already in use`);
    }
  }

  return prisma.business.update({
    where: { id: businessId },
    data: input,
    include: { settings: true },
  });
}

export async function upsertBusinessSettings(
  businessId: string,
  input: z.infer<typeof updateBusinessSettingsSchema>
) {
  return prisma.businessSetting.upsert({
    where: { businessId },
    create: {
      businessId,
      ...input,
    },
    update: input,
  });
}

export async function listBusinessKeywords(businessId: string) {
  return prisma.businessKeyword.findMany({
    where: { businessId },
    orderBy: [{ weight: "desc" }, { createdAt: "asc" }],
  });
}

export async function addBusinessKeyword(
  businessId: string,
  input: z.infer<typeof createKeywordSchema>
) {
  return prisma.businessKeyword.upsert({
    where: {
      businessId_keyword: {
        businessId,
        keyword: input.keyword,
      },
    },
    create: {
      businessId,
      keyword: input.keyword,
      categoryTag: input.categoryTag ?? null,
      weight: input.weight ?? 1,
      isApproved: input.isApproved ?? true,
      isActive: input.isActive ?? true,
    },
    update: {
      categoryTag: input.categoryTag ?? undefined,
      weight: input.weight ?? undefined,
      isApproved: input.isApproved ?? undefined,
      isActive: input.isActive ?? true,
    },
  });
}

export async function deleteBusiness(businessId: string) {
  const existing = await prisma.business.findUnique({
    where: { id: businessId },
    select: { id: true },
  });
  if (!existing) {
    throw new NotFoundError("Business not found");
  }
  await prisma.business.delete({ where: { id: businessId } });
}

export async function updateBusinessKeyword(
  businessId: string,
  keywordId: string,
  input: z.infer<typeof updateKeywordSchema>
) {
  const existing = await prisma.businessKeyword.findFirst({
    where: { id: keywordId, businessId },
  });
  if (!existing) {
    throw new NotFoundError("Keyword not found for this business");
  }

  return prisma.businessKeyword.update({
    where: { id: keywordId },
    data: {
      keyword: input.keyword ?? existing.keyword,
      categoryTag:
        input.categoryTag !== undefined ? input.categoryTag : existing.categoryTag,
      weight: input.weight ?? existing.weight,
      isApproved:
        input.isApproved !== undefined ? input.isApproved : existing.isApproved,
      isActive: input.isActive !== undefined ? input.isActive : existing.isActive,
    },
  });
}

export async function deleteBusinessKeyword(businessId: string, keywordId: string) {
  const result = await prisma.businessKeyword.deleteMany({
    where: { id: keywordId, businessId },
  });
  if (result.count === 0) {
    throw new NotFoundError("Keyword not found for this business");
  }
}

export async function listBusinessQuestions(businessId: string) {
  return prisma.feedbackQuestion.findMany({
    where: { businessId },
    orderBy: { sortOrder: "asc" },
  });
}

export async function createBusinessQuestion(
  businessId: string,
  input: z.infer<typeof createQuestionSchema>
) {
  return prisma.feedbackQuestion.create({
    data: {
      businessId,
      promptText: input.promptText,
      inputType: input.inputType,
      optionsJson: input.options ? JSON.stringify(input.options) : null,
      sortOrder: input.sortOrder ?? 0,
      isRequired: input.isRequired ?? false,
      isActive: input.isActive ?? true,
    },
  });
}

export async function updateBusinessQuestion(
  businessId: string,
  questionId: string,
  input: z.infer<typeof updateQuestionSchema>
) {
  const existing = await prisma.feedbackQuestion.findFirst({
    where: { id: questionId, businessId },
  });
  if (!existing) {
    throw new NotFoundError("Feedback question not found for this business");
  }

  return prisma.feedbackQuestion.update({
    where: { id: questionId },
    data: {
      promptText: input.promptText,
      inputType: input.inputType,
      optionsJson: input.options !== undefined ? JSON.stringify(input.options) : undefined,
      sortOrder: input.sortOrder,
      isRequired: input.isRequired,
      isActive: input.isActive,
    },
  });
}

export async function deleteBusinessQuestion(businessId: string, questionId: string) {
  const result = await prisma.feedbackQuestion.deleteMany({
    where: { id: questionId, businessId },
  });
  if (result.count === 0) {
    throw new NotFoundError("Feedback question not found for this business");
  }
}
