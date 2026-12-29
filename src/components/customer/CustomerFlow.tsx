"use client";

import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { copyTextToClipboard } from "@/components/customer/clipboard";
import type {
  GeneratedDraftItem,
  PublicBusinessData,
} from "@/components/customer/types";
import "./customer.css";

interface CustomerFlowProps {
  business: PublicBusinessData;
  qrCode?: string;
}

const VISITOR_STORAGE_KEY = "smartqr_anon_visitor_id";

function getOrCreateVisitorId(): string {
  if (typeof window === "undefined") return "server-visitor";
  try {
    const existing = window.localStorage.getItem(VISITOR_STORAGE_KEY);
    if (existing && existing.length >= 4) return existing;
    const created =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `v_${Math.random().toString(36).slice(2)}_${Date.now()}`;
    window.localStorage.setItem(VISITOR_STORAGE_KEY, created);
    return created;
  } catch {
    return `v_${Date.now()}`;
  }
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
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<GeneratedDraftItem[]>([]);
  const [selectedDraftId, setSelectedDraftId] = useState<string | null>(null);
  const [editedText, setEditedText] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">(
    "idle"
  );
  const [googleUrlResult, setGoogleUrlResult] = useState<string | null>(null);

  const themeVars = {
    "--brand-primary": business.primaryColor || "#111827",
    "--brand-secondary": business.secondaryColor || "#F9FAFB",
  } as CSSProperties;

  const fetchSuggestions = useCallback(async () => {
    setError(null);
    setCopyStatus("idle");
    setLoading(true);
    try {
      const visitorId = getOrCreateVisitorId();
      const res = await fetch("/api/public/suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(qrCode ? { qrCode } : { businessSlug: business.slug }),
          visitorId,
        }),
      });
      const json = (await res.json()) as {
        sessionId?: string;
        suggestions?: GeneratedDraftItem[];
        error?: string;
      };
      if (!res.ok || !json.suggestions || json.suggestions.length === 0) {
        throw new Error(json.error ?? "Unable to load review suggestions");
      }

      setSessionId(json.sessionId ?? null);
      setSuggestions(json.suggestions);
      setSelectedDraftId(json.suggestions[0].id);
      setEditedText(json.suggestions[0].draftText);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, [business.slug, qrCode]);

  useEffect(() => {
    void fetchSuggestions();
  }, [fetchSuggestions]);

  function handleSelectSuggestion(item: GeneratedDraftItem) {
    setSelectedDraftId(item.id);
    setEditedText(item.editedText ?? item.draftText);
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
      setError("Session expired. Please refresh the page.");
      return;
    }

    setSubmitting(true);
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
      setSubmitting(false);
    }
  }

  return (
    <main className="sq-shell" style={themeVars}>
      <div className="sq-card">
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
          <h1 className="sq-heading">{business.name}</h1>
          <p className="sq-subheading">{business.location}</p>
        </div>

        <div className="sq-top-bar">
          <p className="sq-subheading" style={{ fontWeight: 600, color: "#111827" }}>
            Choose &amp; edit a review example
          </p>
          <button
            type="button"
            className="sq-link-btn"
            disabled={loading}
            onClick={() => void fetchSuggestions()}
          >
            {loading ? "Loading..." : "More examples"}
          </button>
        </div>

        {loading && suggestions.length === 0 ? (
          <p className="sq-subheading" style={{ padding: "18px 0", textAlign: "center" }}>
            Preparing review writing examples...
          </p>
        ) : (
          <>
            <div
              className="sq-draft-list"
              role="radiogroup"
              aria-label="Review writing examples"
            >
              {suggestions.map((item) => {
                const isSelected = item.id === selectedDraftId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    className={`sq-draft-card ${isSelected ? "is-selected" : ""}`}
                    onClick={() => handleSelectSuggestion(item)}
                  >
                    <div className="sq-draft-style">
                      {item.styleLabel ?? "Writing Example"}
                    </div>
                    <p className="sq-draft-text">{item.draftText}</p>
                  </button>
                );
              })}
            </div>

            <textarea
              id="selected-review-editor"
              name="selectedReview"
              rows={4}
              className="sq-textarea"
              value={editedText}
              onChange={(e) => {
                setEditedText(e.target.value);
                setCopyStatus("idle");
              }}
              aria-label="Edit selected review"
            />
          </>
        )}

        {copyStatus === "copied" && (
          <div role="status" className="sq-alert-success">
            Your review has been copied. Paste it into Google&apos;s review box if it matches your experience.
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
            disabled={loading || !editedText.trim()}
            onClick={handleCopyOnly}
          >
            Copy
          </button>
          <button
            type="button"
            className="sq-btn-primary"
            disabled={loading || submitting || !editedText.trim()}
            onClick={handleContinueToGoogle}
          >
            {submitting ? "Opening..." : "Copy and Continue to Google"}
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
      </div>
    </main>
  );
}
