"use client";

import { useState, type CSSProperties } from "react";
import { StarRatingInput } from "@/components/customer/StarRatingInput";
import { copyTextToClipboard } from "@/components/customer/clipboard";
import type {
  CustomerStep,
  GeneratedDraftItem,
  PublicBusinessData,
} from "@/components/customer/types";
import "./customer.css";

interface CustomerFlowProps {
  business: PublicBusinessData;
  qrCode?: string;
}

function getStyleLabel(index: number, rating: number | null): string {
  const labels = [
    "Natural & Conversational",
    "Short & Simple",
    "Detailed & Descriptive",
    rating !== null && rating <= 3
      ? "Friendly & Constructive"
      : "Friendly & Enthusiastic",
  ];
  return labels[index] ?? "Natural";
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

export function CustomerFlow({ business, qrCode }: CustomerFlowProps) {
  const [step, setStep] = useState<CustomerStep>(1);
  const [rating, setRating] = useState<number | null>(null);
  const [freeTextNote, setFreeTextNote] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<GeneratedDraftItem[]>([]);
  const [selectedDraftId, setSelectedDraftId] = useState<string | null>(null);
  const [editedText, setEditedText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
  const [googleUrlResult, setGoogleUrlResult] = useState<string | null>(null);

  const themeVars = {
    "--brand-primary": business.primaryColor || "#111827",
    "--brand-secondary": business.secondaryColor || "#F9FAFB",
  } as CSSProperties;

  async function loadSuggestions(noteOverride?: string) {
    if (!rating) {
      setError("Please select a star rating.");
      return;
    }

    setError(null);
    setCopyStatus("idle");
    setLoading(true);

    try {
      let activeSessionId = sessionId;
      if (!activeSessionId) {
        const sessionRes = await fetch("/api/public/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            qrCode ? { qrCode } : { businessSlug: business.slug }
          ),
        });
        const sessionJson = (await sessionRes.json()) as {
          session?: { id: string };
          error?: string;
        };
        if (!sessionRes.ok || !sessionJson.session) {
          throw new Error(sessionJson.error ?? "Unable to start review session");
        }
        activeSessionId = sessionJson.session.id;
        setSessionId(activeSessionId);
      }

      const note = (noteOverride ?? freeTextNote).trim();
      const draftRes = await fetch(
        `/api/public/sessions/${activeSessionId}/drafts`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rating,
            freeTextNote: note || null,
            answers: [],
          }),
        }
      );

      const draftJson = (await draftRes.json()) as {
        drafts?: GeneratedDraftItem[];
        error?: string;
      };
      if (!draftRes.ok || !draftJson.drafts || draftJson.drafts.length === 0) {
        throw new Error(draftJson.error ?? "Unable to generate suggestions");
      }

      setDrafts(draftJson.drafts);
      setSelectedDraftId(draftJson.drafts[0].id);
      setEditedText(draftJson.drafts[0].draftText);
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  function handleSelectDraft(draft: GeneratedDraftItem) {
    setSelectedDraftId(draft.id);
    setEditedText(draft.editedText ?? draft.draftText);
    setCopyStatus("idle");
  }

  async function handleCopyOnly() {
    const text = editedText.trim();
    if (!text) return;
    const copied = await copyTextToClipboard(text);
    setCopyStatus(copied ? "copied" : "failed");
  }

  async function handleContinueToGoogle() {
    setError(null);
    const finalDraft = editedText.trim();
    if (finalDraft.length < 5) {
      setError("Please select or write at least 5 characters for your review.");
      return;
    }
    if (!sessionId) {
      setError("Session expired. Please select your rating again.");
      return;
    }

    setLoading(true);
    try {
      const copied = await copyTextToClipboard(finalDraft);
      setCopyStatus(copied ? "copied" : "failed");

      const completeRes = await fetch(
        `/api/public/sessions/${sessionId}/complete`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            selectedDraftId: selectedDraftId ?? undefined,
            editedText: finalDraft,
            copiedToClipboard: copied,
          }),
        }
      );

      const completeJson = (await completeRes.json()) as {
        googleReviewUrl?: string | null;
        error?: string;
      };
      if (!completeRes.ok) {
        throw new Error(completeJson.error ?? "Unable to continue to Google");
      }

      const targetUrl = completeJson.googleReviewUrl ?? null;
      setGoogleUrlResult(targetUrl);

      if (!targetUrl) {
        setError(
          `Google Review URL is not configured for ${business.name}. Please contact the business directly.`
        );
        return;
      }

      window.open(targetUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to continue");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="sq-shell" style={themeVars}>
      <div className="sq-card">
        <div className="sq-progress" aria-label={`Step ${step} of 2`}>
          <div className="sq-progress-bars">
            {[1, 2].map((n) => (
              <div
                key={n}
                className={`sq-progress-bar ${n <= step ? "is-active" : ""}`}
              />
            ))}
          </div>
          <span className="sq-progress-label">Step {step} of 2</span>
        </div>

        {/* SCREEN 1: STAR RATING */}
        {step === 1 && (
          <section aria-labelledby="rating-heading">
            <div className="sq-brand-header">
              {business.logoUrl ? (
                <img
                  src={business.logoUrl}
                  alt={`${business.name} logo`}
                  className="sq-logo-img"
                />
              ) : (
                <div className="sq-logo-monogram" aria-hidden="true">
                  {getInitials(business.name)}
                </div>
              )}
              <p className="sq-biz-name">{business.name}</p>
              <h1 id="rating-heading" className="sq-heading">
                How was your experience?
              </h1>
            </div>

            <StarRatingInput
              value={rating}
              onChange={(val) => {
                setRating(val);
                setError(null);
              }}
            />

            {error && (
              <div role="alert" className="sq-alert-error">
                {error}
              </div>
            )}

            <div className="sq-actions">
              <button
                type="button"
                className="sq-btn-primary"
                disabled={rating === null || loading}
                onClick={() => loadSuggestions()}
              >
                {loading ? "Loading..." : "Continue"}
              </button>
            </div>
          </section>
        )}

        {/* SCREEN 2: FOUR REVIEW SUGGESTIONS */}
        {step === 2 && (
          <section aria-labelledby="suggestions-heading">
            <div className="sq-top-bar">
              <div>
                <h1 id="suggestions-heading" className="sq-heading" style={{ fontSize: 18 }}>
                  Choose &amp; edit a review
                </h1>
                <p className="sq-subheading">
                  {business.name} · {rating}/5 stars
                </p>
              </div>
              <button
                type="button"
                className="sq-link-btn"
                onClick={() => {
                  setError(null);
                  setStep(1);
                }}
              >
                Change rating
              </button>
            </div>

            <div className="sq-note-box">
              <input
                type="text"
                className="sq-input"
                value={freeTextNote}
                onChange={(e) => setFreeTextNote(e.target.value)}
                placeholder="Briefly describe your experience (optional)"
                aria-label="Briefly describe your experience"
              />
              <button
                type="button"
                className="sq-btn-secondary"
                disabled={loading}
                onClick={() => loadSuggestions()}
              >
                {loading ? "..." : "Update"}
              </button>
            </div>

            <div className="sq-draft-list" role="radiogroup" aria-label="Review suggestions">
              {drafts.map((draft, idx) => {
                const isSelected = draft.id === selectedDraftId;
                return (
                  <button
                    key={draft.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    className={`sq-draft-card ${isSelected ? "is-selected" : ""}`}
                    onClick={() => handleSelectDraft(draft)}
                  >
                    <div className="sq-draft-style">
                      {getStyleLabel(idx, rating)}
                    </div>
                    <p className="sq-draft-text">{draft.draftText}</p>
                  </button>
                );
              })}
            </div>

            <textarea
              rows={3}
              className="sq-textarea"
              value={editedText}
              onChange={(e) => {
                setEditedText(e.target.value);
                setCopyStatus("idle");
              }}
              aria-label="Edit selected review"
            />

            {copyStatus === "copied" && (
              <div role="status" className="sq-alert-success">
                Your review has been copied. Paste it into Google&apos;s review box and choose your rating there.
              </div>
            )}

            {copyStatus === "failed" && (
              <div role="alert" className="sq-alert-error">
                Automatic copy was blocked by your browser. Tap &ldquo;Copy&rdquo; below to copy your review manually before posting on Google.
              </div>
            )}

            {error && (
              <div role="alert" className="sq-alert-error">
                {error}
              </div>
            )}

            <div className="sq-actions">
              <button
                type="button"
                className="sq-btn-secondary"
                onClick={handleCopyOnly}
              >
                Copy
              </button>
              <button
                type="button"
                className="sq-btn-primary"
                disabled={loading}
                onClick={handleContinueToGoogle}
              >
                {loading ? "Opening..." : "Continue to Google"}
              </button>
            </div>

            {googleUrlResult && (
              <div style={{ marginTop: 10, textAlign: "center" }}>
                <a
                  href={googleUrlResult}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sq-link-btn"
                >
                  Open Google Reviews directly
                </a>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
