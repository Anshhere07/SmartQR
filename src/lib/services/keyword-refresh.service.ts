import { prisma } from "@/lib/db/prisma";
import { DR_PRADEEP_KEYWORDS } from "@/lib/data/dr-pradeep-keywords";
import { VEDA_CLOTHING_KEYWORDS } from "@/lib/data/veda-keywords";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
export const MIN_APPROVED_KEYWORDS = 100;

export interface RefreshSummary {
  businessId: string;
  businessName: string;
  status: "SUCCESS" | "SHORTFALL" | "FAILED";
  addedCount: number;
  updatedCount: number;
  skippedCount: number;
  disabledCount: number;
  totalApproved: number;
  shortfallFlag: boolean;
  executedAt: Date;
  nextScheduledAt: Date;
  notes: string;
}

/**
 * Refreshes a single business's keyword library idempotently.
 * Preserves existing approved keywords, disables case/whitespace duplicates,
 * adds verified catalog variations when applicable, and flags any shortfall < 100.
 */
export async function refreshBusinessKeywords(
  businessId: string
): Promise<RefreshSummary> {
  const executedAt = new Date();
  const nextScheduledAt = new Date(executedAt.getTime() + SEVEN_DAYS_MS);

  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: {
      id: true,
      name: true,
      slug: true,
      category: true,
      isActive: true,
    },
  });

  if (!business) {
    throw new Error(`Business ${businessId} not found`);
  }

  let addedCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  let disabledCount = 0;

  const existing = await prisma.businessKeyword.findMany({
    where: { businessId },
    orderBy: { createdAt: "asc" },
  });

  // Deduplicate case-insensitive / whitespace variants without blindly wiping records
  const seenNormalized = new Set<string>();
  for (const row of existing) {
    const norm = row.keyword.trim().toLowerCase();
    if (!norm || seenNormalized.has(norm)) {
      if (row.isActive) {
        await prisma.businessKeyword.update({
          where: { id: row.id },
          data: { isActive: false },
        });
        disabledCount += 1;
      }
      continue;
    }
    seenNormalized.add(norm);
  }

  // Apply each business's own verified catalog (never cross-pollinate)
  const verifiedCatalog =
    business.slug === "veda-clothing"
      ? VEDA_CLOTHING_KEYWORDS
      : business.slug === "dr-pradeep-kumar-yadav"
        ? DR_PRADEEP_KEYWORDS
        : [];

  for (const entry of verifiedCatalog) {
    const norm = entry.keyword.trim().toLowerCase();
    const existingRow = existing.find(
      (r) => r.keyword.trim().toLowerCase() === norm
    );

    if (!existingRow) {
      await prisma.businessKeyword.create({
        data: {
          businessId,
          keyword: entry.keyword,
          categoryTag: entry.categoryTag,
          weight: entry.weight,
          isApproved: true,
          isActive: true,
        },
      });
      addedCount += 1;
    } else if (
      existingRow.categoryTag !== entry.categoryTag ||
      existingRow.weight !== entry.weight ||
      !existingRow.isActive ||
      !existingRow.isApproved
    ) {
      await prisma.businessKeyword.update({
        where: { id: existingRow.id },
        data: {
          categoryTag: entry.categoryTag,
          weight: entry.weight,
          isApproved: true,
          isActive: true,
        },
      });
      updatedCount += 1;
    } else {
      skippedCount += 1;
    }
  }

  const totalApproved = await prisma.businessKeyword.count({
    where: {
      businessId,
      isActive: true,
      isApproved: true,
    },
  });

  const shortfallFlag = totalApproved < MIN_APPROVED_KEYWORDS;
  const status = shortfallFlag ? "SHORTFALL" : "SUCCESS";
  const notes = shortfallFlag
    ? `Approved keyword count (${totalApproved}) is below the ${MIN_APPROVED_KEYWORDS} threshold. Admin review required to add verified keywords.`
    : `Keyword library healthy with ${totalApproved} approved entries.`;

  await prisma.keywordRefreshLog.create({
    data: {
      businessId,
      status,
      addedCount,
      updatedCount,
      skippedCount,
      disabledCount,
      totalApproved,
      shortfallFlag,
      notes,
      executedAt,
      nextScheduledAt,
    },
  });

  return {
    businessId,
    businessName: business.name,
    status,
    addedCount,
    updatedCount,
    skippedCount,
    disabledCount,
    totalApproved,
    shortfallFlag,
    executedAt,
    nextScheduledAt,
    notes,
  };
}

export async function refreshAllActiveBusinessesKeywords(): Promise<
  RefreshSummary[]
> {
  const activeBusinesses = await prisma.business.findMany({
    where: { isActive: true },
    select: { id: true },
  });

  const results: RefreshSummary[] = [];
  for (const b of activeBusinesses) {
    results.push(await refreshBusinessKeywords(b.id));
  }
  return results;
}
