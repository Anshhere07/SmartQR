import { prisma } from "@/lib/db/prisma";

export interface TimeSeriesPoint {
  period: string;
  scans: number;
}

export interface BusinessPerformanceRow {
  businessId: string;
  name: string;
  slug: string;
  category: string;
  isActive: boolean;
  qrCodesCount: number;
  qrScans: number;
  feedbackSessions: number;
  draftsGenerated: number;
  draftsSelected: number;
  googleLinkClicks: number;
  feedbackCompletionRate: number;
  draftSelectionRate: number;
  googleOutboundClickRate: number;
}

export interface PlatformOverviewAnalytics {
  summary: {
    totalBusinesses: number;
    activeBusinesses: number;
    totalQrCodes: number;
    totalQrScans: number;
    uniqueFeedbackSessions: number;
    reviewDraftsGenerated: number;
    googleLinkClicks: number;
  };
  dailyScans: TimeSeriesPoint[];
  monthlyScans: TimeSeriesPoint[];
  businessPerformance: BusinessPerformanceRow[];
}

function pct(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 1000) / 10;
}

export async function getPlatformOverviewAnalytics(
  scopedBusinessId: string | null
): Promise<PlatformOverviewAnalytics> {
  const businessWhere = scopedBusinessId ? { id: scopedBusinessId } : undefined;
  const tenantWhere = scopedBusinessId ? { businessId: scopedBusinessId } : undefined;

  const [
    businesses,
    totalQrCodes,
    totalQrScans,
    uniqueFeedbackSessions,
    reviewDraftsGenerated,
    googleLinkClicks,
    scanLogs,
    sessionStats,
    draftStats,
    selectedDraftStats,
  ] = await Promise.all([
    prisma.business.findMany({
      where: businessWhere,
      select: {
        id: true,
        name: true,
        slug: true,
        category: true,
        isActive: true,
        _count: { select: { qrCodes: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.qrCode.count({ where: tenantWhere }),
    prisma.usageLog.count({
      where: { ...tenantWhere, eventType: "QR_SCAN" },
    }),
    prisma.feedbackSession.count({ where: tenantWhere }),
    prisma.reviewDraft.count({ where: tenantWhere }),
    prisma.feedbackSession.count({
      where: { ...tenantWhere, redirectedToGoogle: true },
    }),
    prisma.usageLog.findMany({
      where: {
        ...tenantWhere,
        eventType: "QR_SCAN",
      },
      select: { businessId: true, createdAt: true },
    }),
    prisma.feedbackSession.groupBy({
      by: ["businessId"],
      where: tenantWhere,
      _count: { id: true },
    }),
    prisma.reviewDraft.groupBy({
      by: ["businessId"],
      where: tenantWhere,
      _count: { id: true },
    }),
    prisma.reviewDraft.groupBy({
      by: ["businessId"],
      where: { ...tenantWhere, isSelected: true },
      _count: { id: true },
    }),
  ]);

  const googleClicksByBusiness = await prisma.feedbackSession.groupBy({
    by: ["businessId"],
    where: { ...tenantWhere, redirectedToGoogle: true },
    _count: { id: true },
  });

  // Aggregate daily & monthly scan counts
  const dailyMap = new Map<string, number>();
  const monthlyMap = new Map<string, number>();
  const scansByBusiness = new Map<string, number>();

  for (const log of scanLogs) {
    const iso = log.createdAt.toISOString();
    const day = iso.slice(0, 10);
    const month = iso.slice(0, 7);
    dailyMap.set(day, (dailyMap.get(day) ?? 0) + 1);
    monthlyMap.set(month, (monthlyMap.get(month) ?? 0) + 1);
    scansByBusiness.set(
      log.businessId,
      (scansByBusiness.get(log.businessId) ?? 0) + 1
    );
  }

  const sessionsMap = new Map(sessionStats.map((s) => [s.businessId, s._count.id]));
  const draftsMap = new Map(draftStats.map((d) => [d.businessId, d._count.id]));
  const selectedMap = new Map(
    selectedDraftStats.map((d) => [d.businessId, d._count.id])
  );
  const clicksMap = new Map(
    googleClicksByBusiness.map((c) => [c.businessId, c._count.id])
  );

  const businessPerformance: BusinessPerformanceRow[] = businesses.map((b) => {
    const qrScans = scansByBusiness.get(b.id) ?? 0;
    const feedbackSessions = sessionsMap.get(b.id) ?? 0;
    const draftsGenerated = draftsMap.get(b.id) ?? 0;
    const draftsSelected = selectedMap.get(b.id) ?? 0;
    const bGoogleClicks = clicksMap.get(b.id) ?? 0;

    return {
      businessId: b.id,
      name: b.name,
      slug: b.slug,
      category: b.category,
      isActive: b.isActive,
      qrCodesCount: b._count.qrCodes,
      qrScans,
      feedbackSessions,
      draftsGenerated,
      draftsSelected,
      googleLinkClicks: bGoogleClicks,
      feedbackCompletionRate: pct(
        feedbackSessions,
        Math.max(qrScans, feedbackSessions)
      ),
      draftSelectionRate: pct(draftsSelected, feedbackSessions),
      googleOutboundClickRate: pct(bGoogleClicks, feedbackSessions),
    };
  });

  const dailyScans = Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-14)
    .map(([period, scans]) => ({ period, scans }));

  const monthlyScans = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([period, scans]) => ({ period, scans }));

  return {
    summary: {
      totalBusinesses: businesses.length,
      activeBusinesses: businesses.filter((b) => b.isActive).length,
      totalQrCodes,
      totalQrScans,
      uniqueFeedbackSessions,
      reviewDraftsGenerated,
      googleLinkClicks,
    },
    dailyScans,
    monthlyScans,
    businessPerformance,
  };
}
