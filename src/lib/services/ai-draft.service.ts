export interface DraftGenerationContext {
  businessName: string;
  businessCategory: string;
  businessLocation: string;
  aiTone: string;
  contextSummary: string | null;
  businessKeywords: string[];
  rating: number;
  answeredAspects: Array<{ prompt: string; answer: string }>;
  freeTextNote: string | null;
  draftCount: number;
}

export interface GeneratedDraftResult {
  drafts: string[];
  modelUsed: string;
}

function formatExperienceDetails(ctx: DraftGenerationContext): string[] {
  const parts: string[] = [];
  for (const item of ctx.answeredAspects) {
    if (item.answer.trim()) {
      parts.push(item.answer.trim());
    }
  }
  if (ctx.freeTextNote && ctx.freeTextNote.trim()) {
    parts.push(ctx.freeTextNote.trim());
  }
  return parts;
}

/**
 * Editable writing starters when the customer has not yet added details.
 * Never invents products, services, gender, or fabricated experiences.
 */
function buildEditableStarters(ctx: DraftGenerationContext): string[] {
  const locationSuffix = ctx.businessLocation ? ` in ${ctx.businessLocation}` : "";

  if (ctx.rating >= 4) {
    return [
      // 1. Natural and conversational
      `I visited ${ctx.businessName}${locationSuffix} recently. What stood out most to me was [share what you liked].`,
      // 2. Short and simple
      `${ctx.rating}/5 at ${ctx.businessName}. [Add a quick note about your visit].`,
      // 3. Detailed and descriptive
      `Visited ${ctx.businessName}${locationSuffix} (${ctx.businessCategory}). My experience with [mention what you explored] was [describe how it went].`,
      // 4. Friendly and enthusiastic
      `Had a ${ctx.rating}-star visit to ${ctx.businessName}! Really appreciated [mention a highlight from your visit].`,
    ];
  }

  if (ctx.rating === 3) {
    return [
      // 1. Natural and conversational
      `I visited ${ctx.businessName}${locationSuffix} and had an okay experience (${ctx.rating}/5). [Share what went well or could be better].`,
      // 2. Short and simple
      `3/5 visit to ${ctx.businessName}. [Add a brief note about your experience].`,
      // 3. Detailed and descriptive
      `Visited ${ctx.businessName}${locationSuffix} (${ctx.businessCategory}). Overall it was mixed because [describe your experience].`,
      // 4. Friendly and constructive
      `Stopped by ${ctx.businessName} recently. Sharing honest feedback: [mention what stood out or could improve].`,
    ];
  }

  return [
    // 1. Natural and conversational
    `I visited ${ctx.businessName}${locationSuffix} and my experience did not meet expectations (${ctx.rating}/5). [Share what happened].`,
    // 2. Short and simple
    `${ctx.rating}/5 at ${ctx.businessName}. [Add a brief note about the issue].`,
    // 3. Detailed and descriptive
    `Visited ${ctx.businessName}${locationSuffix} (${ctx.businessCategory}). Leaving honest feedback regarding [describe what fell short].`,
    // 4. Constructive
    `My recent visit to ${ctx.businessName} was disappointing because [share details]. Hope this feedback helps.`,
  ];
}

/**
 * Produces 4 distinct writing styles grounded strictly in customer-provided input
 * and verified business metadata without inventing claims or forcing 5-star tone.
 */
function buildGroundedFallbackDrafts(ctx: DraftGenerationContext): string[] {
  const details = formatExperienceDetails(ctx);
  if (details.length === 0) {
    return buildEditableStarters(ctx);
  }

  const detailSummary = details.join(", ");
  const locationSuffix = ctx.businessLocation ? ` in ${ctx.businessLocation}` : "";

  if (ctx.rating >= 4) {
    return [
      // 1. Natural and conversational
      `I visited ${ctx.businessName}${locationSuffix} and had a ${ctx.rating === 5 ? "really great" : "good"} experience. ${detailSummary}.`,
      // 2. Short and simple
      `${ctx.rating}/5 at ${ctx.businessName} — ${detailSummary}.`,
      // 3. Detailed and descriptive
      `Visited ${ctx.businessName}${locationSuffix} (${ctx.businessCategory}). Based on my visit: ${detailSummary}.`,
      // 4. Friendly and enthusiastic
      `Had a wonderful ${ctx.rating}-star visit to ${ctx.businessName}! ${detailSummary}.`,
    ];
  }

  if (ctx.rating === 3) {
    return [
      // 1. Natural and conversational
      `Visited ${ctx.businessName}${locationSuffix} and had an okay experience (${ctx.rating}/5). ${detailSummary}.`,
      // 2. Short and simple
      `3/5 at ${ctx.businessName} — ${detailSummary}.`,
      // 3. Detailed and descriptive
      `Visited ${ctx.businessName}${locationSuffix} (${ctx.businessCategory}). Sharing my honest feedback: ${detailSummary}.`,
      // 4. Constructive
      `My visit to ${ctx.businessName} was average overall. ${detailSummary}.`,
    ];
  }

  return [
    // 1. Natural and conversational
    `Visited ${ctx.businessName}${locationSuffix} and my experience fell short (${ctx.rating}/5). ${detailSummary}.`,
    // 2. Short and simple
    `${ctx.rating}/5 at ${ctx.businessName} — ${detailSummary}.`,
    // 3. Detailed and descriptive
    `Visited ${ctx.businessName}${locationSuffix} (${ctx.businessCategory}). Sharing honest feedback: ${detailSummary}.`,
    // 4. Constructive
    `My recent visit to ${ctx.businessName} was disappointing. ${detailSummary}.`,
  ];
}

/**
 * Generates 4 authentic review suggestions grounded strictly in customer input and
 * business-specific context. Returns editable starters if customer input is empty.
 */
export async function generateReviewDrafts(
  ctx: DraftGenerationContext
): Promise<GeneratedDraftResult> {
  const details = formatExperienceDetails(ctx);
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey || details.length === 0) {
    return {
      drafts: buildGroundedFallbackDrafts({ ...ctx, draftCount: 4 }),
      modelUsed: details.length === 0 ? "editable-starters-v1" : "grounded-template-v1",
    };
  }

  const prompt = [
    `You are helping a customer write 4 distinct, natural Google Review drafts.`,
    `STRICT RULES:`,
    `1. Match the customer's exact star rating (${ctx.rating}/5). Never generate 5-star praise for a 1-3 star rating.`,
    `2. Only reference facts the customer provided below. Never invent products, services, claims, or assume gender.`,
    `3. Return 4 styles in this exact order: (1) Natural and conversational, (2) Short and simple, (3) Detailed and descriptive, (4) Friendly and enthusiastic (or constructive if rating <= 3).`,
    `4. Do not force SEO keywords.`,
    `5. Return ONLY a JSON array of 4 strings.`,
    ``,
    `Business: ${ctx.businessName} (${ctx.businessCategory}, ${ctx.businessLocation})`,
    ctx.contextSummary ? `Business Context: ${ctx.contextSummary}` : "",
    `Tone: ${ctx.aiTone}`,
    `Customer Rating: ${ctx.rating} / 5`,
    `Customer Feedback: ${details.join(" | ")}`,
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.7,
          },
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`Gemini API returned ${response.status}`);
    }

    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error("Empty Gemini response");
    }

    const parsed = JSON.parse(rawText) as unknown;
    if (
      Array.isArray(parsed) &&
      parsed.length >= 4 &&
      parsed.every((item) => typeof item === "string" && item.trim().length > 0)
    ) {
      return {
        drafts: parsed.slice(0, 4).map((s) => s.trim()),
        modelUsed: "gemini-2.5-flash",
      };
    }

    throw new Error("Invalid draft array shape");
  } catch {
    return {
      drafts: buildGroundedFallbackDrafts({ ...ctx, draftCount: 4 }),
      modelUsed: "grounded-template-fallback",
    };
  }
}
