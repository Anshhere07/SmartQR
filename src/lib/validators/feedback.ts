import { z } from "zod";

export const createSessionSchema = z.object({
  businessSlug: z.string().trim().min(2).max(80).optional(),
  qrCode: z.string().trim().min(2).max(32).optional(),
}).refine((data) => Boolean(data.businessSlug || data.qrCode), {
  message: "Either businessSlug or qrCode is required",
});

export const submitFeedbackAndDraftsSchema = z.object({
  rating: z.number().int().min(1).max(5),
  freeTextNote: z.string().trim().max(1000).optional().nullable(),
  answers: z
    .array(
      z.object({
        questionId: z.string().uuid(),
        answerValue: z.union([z.string().trim().min(1).max(500), z.array(z.string().trim().min(1).max(100)).min(1)]),
      })
    )
    .max(20)
    .default([]),
});

export const completeSessionSchema = z.object({
  selectedDraftId: z.string().uuid().optional(),
  editedText: z.string().trim().min(5).max(2000).optional(),
  copiedToClipboard: z.boolean().default(true),
});

export const adminLoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(6).max(128),
});
