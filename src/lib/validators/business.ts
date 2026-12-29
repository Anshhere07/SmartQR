import { z } from "zod";

const hexColorRegex = /^#[0-9A-Fa-f]{6}$/;
const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const createBusinessSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2)
    .max(80)
    .regex(slugRegex, "Slug must be lowercase alphanumeric with hyphens"),
  category: z.string().trim().min(2).max(100),
  address: z.string().trim().max(300).optional().nullable(),
  location: z.string().trim().min(2).max(150),
  logoUrl: z
    .string()
    .trim()
    .max(500_000, "Logo image data exceeds 500KB limit")
    .refine(
      (val) =>
        val.startsWith("https://") ||
        val.startsWith("http://") ||
        /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(val),
      "Logo must be an http(s) URL or a valid PNG/JPEG/WebP base64 data URL (SVG data URLs are blocked)"
    )
    .optional()
    .nullable(),
  primaryColor: z.string().regex(hexColorRegex).optional(),
  secondaryColor: z.string().regex(hexColorRegex).optional(),
  googleReviewUrl: z.string().trim().url().optional().nullable(),
  isActive: z.boolean().optional(),
});

export const updateBusinessSchema = createBusinessSchema.partial();

export const updateBusinessSettingsSchema = z.object({
  aiTone: z
    .enum(["natural_warm", "professional", "friendly_casual", "concise"])
    .optional(),
  aiProvider: z.enum(["auto", "gemini", "template"]).optional(),
  language: z.string().trim().min(2).max(16).optional(),
  contextSummary: z.string().trim().max(1000).optional().nullable(),
  draftCount: z.number().int().min(3).max(4).optional(),
  maxDraftLength: z.number().int().min(120).max(1000).optional(),
  allowCustomEdit: z.boolean().optional(),
  showKeywordsHint: z.boolean().optional(),
  maxDraftRegens: z.number().int().min(1).max(10).optional(),
});

export const createKeywordSchema = z.object({
  keyword: z.string().trim().min(2).max(60),
  categoryTag: z.string().trim().max(50).optional().nullable(),
  weight: z.number().int().min(1).max(10).optional(),
  isApproved: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const updateKeywordSchema = createKeywordSchema.partial();

export const createQuestionSchema = z.object({
  promptText: z.string().trim().min(3).max(250),
  inputType: z.enum(["CHIPS", "TEXT", "SINGLE_SELECT"]).default("CHIPS"),
  options: z.array(z.string().trim().min(1).max(80)).max(12).optional(),
  sortOrder: z.number().int().min(0).max(100).optional(),
  isRequired: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const updateQuestionSchema = createQuestionSchema.partial();

export const createQrCodeSchema = z.object({
  label: z.string().trim().min(2).max(80),
  locationHint: z.string().trim().max(120).optional().nullable(),
  code: z
    .string()
    .trim()
    .min(4)
    .max(32)
    .regex(/^[a-zA-Z0-9_-]+$/)
    .optional(),
  isActive: z.boolean().optional(),
});

export const updateQrCodeSchema = z.object({
  label: z.string().trim().min(2).max(80).optional(),
  locationHint: z.string().trim().max(120).optional().nullable(),
  isActive: z.boolean().optional(),
  regenerate: z.boolean().optional(),
});

export const qrDownloadQuerySchema = z.object({
  format: z.enum(["svg", "png"]).default("svg"),
  size: z.coerce.number().int().min(128).max(1024).default(320),
  errorCorrectionLevel: z.enum(["L", "M", "Q", "H"]).default("M"),
  includeLogo: z
    .union([z.literal("true"), z.literal("false"), z.boolean()])
    .optional()
    .transform((v) => v === true || v === "true"),
  mode: z.enum(["qr", "slug"]).default("qr"),
});
