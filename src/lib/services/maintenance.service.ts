import { prisma } from "@/lib/db/prisma";

/**
 * Deletes usage_logs older than `retentionDays` to keep analytics tables bounded.
 */
export async function cleanupOldUsageLogs(retentionDays = 90): Promise<number> {
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
  const result = await prisma.usageLog.deleteMany({
    where: {
      createdAt: { lt: cutoff },
    },
  });
  return result.count;
}

/**
 * Removes abandoned feedback sessions (no rating selected) older than `abandonedAfterHours`.
 */
export async function cleanupAbandonedSessions(
  abandonedAfterHours = 24
): Promise<number> {
  const cutoff = new Date(Date.now() - abandonedAfterHours * 60 * 60 * 1000);
  const result = await prisma.feedbackSession.deleteMany({
    where: {
      rating: null,
      createdAt: { lt: cutoff },
    },
  });
  return result.count;
}
