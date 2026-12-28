"use client";

interface StarRatingInputProps {
  value: number | null;
  onChange: (rating: number) => void;
}

const RATING_LABELS: Record<number, string> = {
  1: "Poor",
  2: "Fair",
  3: "Okay",
  4: "Good",
  5: "Great",
};

export function StarRatingInput({ value, onChange }: StarRatingInputProps) {
  return (
    <div className="sq-star-wrapper">
      <div
        role="radiogroup"
        aria-label="Select your rating from 1 to 5 stars"
        className="sq-stars"
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = value !== null && star <= value;
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={value === star}
              aria-label={`${star} star${star > 1 ? "s" : ""} - ${RATING_LABELS[star]}`}
              className={`sq-star-btn ${filled ? "is-filled" : ""}`}
              onClick={() => onChange(star)}
            >
              <svg
                viewBox="0 0 24 24"
                width="36"
                height="36"
                fill={filled ? "currentColor" : "none"}
                stroke="currentColor"
                strokeWidth="1.75"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M11.48 3.499a.562.562 0 0 1 1.04 0l2.125 5.111a.563.563 0 0 0 .475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 0 0-.182.557l1.285 5.385a.562.562 0 0 1-.84.61l-4.725-2.885a.562.562 0 0 0-.586 0L6.982 20.54a.562.562 0 0 1-.84-.61l1.285-5.386a.562.562 0 0 0-.182-.557l-4.204-3.602a.562.562 0 0 1 .321-.988l5.518-.442a.563.563 0 0 0 .475-.345L11.48 3.5Z"
                />
              </svg>
            </button>
          );
        })}
      </div>
      <p className="sq-rating-caption" aria-live="polite">
        {value ? `${value} / 5 — ${RATING_LABELS[value]}` : "Tap a star to choose your rating"}
      </p>
    </div>
  );
}
