import crypto from "node:crypto";
import QRCode from "qrcode";
import { prisma } from "@/lib/db/prisma";
import { ConflictError, NotFoundError } from "@/lib/services/business.service";
import type {
  createQrCodeSchema,
  updateQrCodeSchema,
} from "@/lib/validators/business";
import type { z } from "zod";

export type QrErrorCorrectionLevel = "L" | "M" | "Q" | "H";

export interface QrRenderOptions {
  format?: "svg" | "png";
  size?: number;
  errorCorrectionLevel?: QrErrorCorrectionLevel;
  includeLogo?: boolean;
  mode?: "qr" | "slug";
}

function generateShortCode(): string {
  return crypto.randomBytes(4).toString("hex");
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function injectLogoIntoSvg(svg: string, logoUrl: string, size: number): string {
  const badgeSize = Math.round(size * 0.22);
  const offset = Math.round((size - badgeSize) / 2);
  const padding = 4;
  const imgSize = badgeSize - padding * 2;
  const imgOffset = offset + padding;

  const overlay = [
    `<rect x="${offset}" y="${offset}" width="${badgeSize}" height="${badgeSize}" rx="8" fill="#ffffff" stroke="#e5e7eb" stroke-width="1.5"/>`,
    `<image href="${escapeXml(logoUrl)}" x="${imgOffset}" y="${imgOffset}" width="${imgSize}" height="${imgSize}" preserveAspectRatio="xMidYMid meet"/>`,
    `</svg>`,
  ].join("");

  return svg.replace("</svg>", overlay);
}

export async function listBusinessQrCodes(businessId: string) {
  return prisma.qrCode.findMany({
    where: { businessId },
    orderBy: { createdAt: "desc" },
  });
}

export async function createBusinessQrCode(
  businessId: string,
  input: z.infer<typeof createQrCodeSchema>
) {
  const code = input.code ?? generateShortCode();
  const existing = await prisma.qrCode.findUnique({
    where: { code },
    select: { id: true },
  });
  if (existing) {
    throw new ConflictError(`QR code "${code}" already exists`);
  }

  return prisma.qrCode.create({
    data: {
      businessId,
      code,
      label: input.label,
      locationHint: input.locationHint ?? null,
      isActive: input.isActive ?? true,
    },
  });
}

export async function updateBusinessQrCode(
  businessId: string,
  qrCodeId: string,
  input: z.infer<typeof updateQrCodeSchema>
) {
  const existing = await prisma.qrCode.findFirst({
    where: { id: qrCodeId, businessId },
  });
  if (!existing) {
    throw new NotFoundError("QR code not found for this business");
  }

  let nextCode = existing.code;
  if (input.regenerate) {
    nextCode = generateShortCode();
  }

  return prisma.qrCode.update({
    where: { id: existing.id },
    data: {
      label: input.label ?? existing.label,
      locationHint:
        input.locationHint !== undefined ? input.locationHint : existing.locationHint,
      isActive: input.isActive !== undefined ? input.isActive : existing.isActive,
      code: nextCode,
    },
  });
}

/**
 * Resolves an active QR code to its active business and records a QR scan event.
 */
export async function resolveAndTrackQrCode(code: string) {
  const qr = await prisma.qrCode.findUnique({
    where: { code },
    include: {
      business: {
        select: {
          id: true,
          slug: true,
          name: true,
          isActive: true,
        },
      },
    },
  });

  if (!qr || !qr.isActive || !qr.business.isActive) {
    return null;
  }

  await prisma.$transaction(async (tx) => {
    await tx.qrCode.update({
      where: { id: qr.id },
      data: { scanCount: { increment: 1 } },
    });
    await tx.usageLog.create({
      data: {
        businessId: qr.business.id,
        qrCodeId: qr.id,
        eventType: "QR_SCAN",
        metadataJson: JSON.stringify({ via: "qr_route", code: qr.code }),
      },
    });
  });

  return qr;
}

/**
 * Resolves an active business by slug for `/r/[slug]` dynamic SmartQR routing
 * and records a QR_SCAN usage log.
 */
export async function resolveAndTrackBusinessSlug(slug: string) {
  const business = await prisma.business.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      name: true,
      isActive: true,
    },
  });

  if (!business || !business.isActive) {
    return null;
  }

  await prisma.usageLog.create({
    data: {
      businessId: business.id,
      eventType: "QR_SCAN",
      metadataJson: JSON.stringify({ via: "slug_route", slug: business.slug }),
    },
  });

  return business;
}

export function buildSmartQrTargetUrl(
  baseUrl: string,
  opts: { mode: "qr" | "slug"; code: string; slug: string }
): string {
  const normalizedBase = baseUrl.replace(/\/+$/, "");
  return opts.mode === "slug"
    ? `${normalizedBase}/r/${opts.slug}`
    : `${normalizedBase}/q/${opts.code}`;
}

export async function renderQrCodeAsset(
  businessId: string,
  qrCodeId: string,
  baseUrl: string,
  options: QrRenderOptions = {}
): Promise<{
  format: "svg" | "png";
  contentType: string;
  body: string | Buffer;
  targetUrl: string;
  label: string;
  logoEmbedded: boolean;
}> {
  const qr = await prisma.qrCode.findFirst({
    where: { id: qrCodeId, businessId },
    include: {
      business: {
        select: {
          slug: true,
          logoUrl: true,
          primaryColor: true,
        },
      },
    },
  });

  if (!qr) {
    throw new NotFoundError("QR code not found for this business");
  }

  const format = options.format ?? "svg";
  const size = Math.min(1024, Math.max(128, options.size ?? 320));
  const includeLogo = Boolean(options.includeLogo && qr.business.logoUrl);
  // Upgrade to High ('H') error correction automatically if embedding a logo
  const errorCorrectionLevel: QrErrorCorrectionLevel = includeLogo
    ? "H"
    : (options.errorCorrectionLevel ?? "M");
  const mode = options.mode ?? "qr";

  const targetUrl = buildSmartQrTargetUrl(baseUrl, {
    mode,
    code: qr.code,
    slug: qr.business.slug,
  });

  if (format === "png") {
    const buffer = await QRCode.toBuffer(targetUrl, {
      type: "png",
      width: size,
      margin: 2,
      errorCorrectionLevel,
      color: {
        dark: qr.business.primaryColor || "#111827",
        light: "#FFFFFF",
      },
    });
    return {
      format: "png",
      contentType: "image/png",
      body: buffer,
      targetUrl,
      label: qr.label,
      logoEmbedded: false,
    };
  }

  let svg = await QRCode.toString(targetUrl, {
    type: "svg",
    width: size,
    margin: 2,
    errorCorrectionLevel,
    color: {
      dark: qr.business.primaryColor || "#111827",
      light: "#FFFFFF",
    },
  });

  if (includeLogo && qr.business.logoUrl) {
    svg = injectLogoIntoSvg(svg, qr.business.logoUrl, size);
  }

  return {
    format: "svg",
    contentType: "image/svg+xml",
    body: svg,
    targetUrl,
    label: qr.label,
    logoEmbedded: includeLogo,
  };
}

export async function renderQrCodeSvg(
  businessId: string,
  qrCodeId: string,
  baseUrl: string
): Promise<{ svg: string; targetUrl: string; label: string }> {
  const asset = await renderQrCodeAsset(businessId, qrCodeId, baseUrl, {
    format: "svg",
  });
  return {
    svg: asset.body.toString(),
    targetUrl: asset.targetUrl,
    label: asset.label,
  };
}
