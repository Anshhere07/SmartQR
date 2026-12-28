import { prisma } from "@/lib/db/prisma";
import { getPublicBusinessBySlug } from "@/lib/services/business.service";
import {
  resolveAndTrackBusinessSlug,
  resolveAndTrackQrCode,
} from "@/lib/services/qr.service";

export type RouteResolutionResult =
  | {
      status: "active";
      business: Awaited<ReturnType<typeof getPublicBusinessBySlug>>;
      qrCodeId: string | null;
      qrCode: string | null;
    }
  | {
      status: "unavailable";
      reason: "not_found" | "inactive";
      businessName?: string;
    };

/**
 * Resolves `/r/[slug]` to an active business and loads its isolated configuration.
 */
export async function resolveSlugRoute(
  slug: string
): Promise<RouteResolutionResult> {
  const normalizedSlug = slug.trim().toLowerCase();
  const raw = await prisma.business.findUnique({
    where: { slug: normalizedSlug },
    select: { id: true, name: true, isActive: true },
  });

  if (!raw) {
    return { status: "unavailable", reason: "not_found" };
  }
  if (!raw.isActive) {
    return { status: "unavailable", reason: "inactive", businessName: raw.name };
  }

  await resolveAndTrackBusinessSlug(normalizedSlug);
  const business = await getPublicBusinessBySlug(normalizedSlug);

  return {
    status: "active",
    business,
    qrCodeId: null,
    qrCode: null,
  };
}

/**
 * Resolves `/q/[code]` to an active QR code and its active business configuration.
 */
export async function resolveQrRoute(
  code: string
): Promise<RouteResolutionResult> {
  const normalizedCode = code.trim();
  const raw = await prisma.qrCode.findUnique({
    where: { code: normalizedCode },
    include: {
      business: {
        select: { id: true, slug: true, name: true, isActive: true },
      },
    },
  });

  if (!raw) {
    return { status: "unavailable", reason: "not_found" };
  }
  if (!raw.isActive || !raw.business.isActive) {
    return {
      status: "unavailable",
      reason: "inactive",
      businessName: raw.business.name,
    };
  }

  await resolveAndTrackQrCode(normalizedCode);
  const business = await getPublicBusinessBySlug(raw.business.slug);

  return {
    status: "active",
    business,
    qrCodeId: raw.id,
    qrCode: raw.code,
  };
}
