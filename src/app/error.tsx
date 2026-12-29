"use client";

import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const isDev = process.env.NODE_ENV === "development";

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        background: "#f9fafb",
      }}
    >
      <section
        style={{
          maxWidth: "440px",
          width: "100%",
          background: "#ffffff",
          border: "1px solid #e5e7eb",
          borderRadius: "14px",
          padding: "28px",
          textAlign: "center",
        }}
      >
        <h1 style={{ fontSize: "20px", fontWeight: 700, margin: "0 0 8px", color: "#111827" }}>
          Something went wrong
        </h1>
        <p style={{ fontSize: "14px", color: "#4b5563", margin: "0 0 14px", lineHeight: 1.5 }}>
          We could not load this SmartQR page right now. Please try again.
        </p>
        {error.digest && (
          <p style={{ fontSize: "12px", color: "#6b7280", margin: "0 0 14px" }}>
            Reference ID: <code>{error.digest}</code>
          </p>
        )}
        {isDev && error.message && (
          <pre
            style={{
              textAlign: "left",
              fontSize: "11px",
              background: "#fef2f2",
              color: "#991b1b",
              padding: "10px",
              borderRadius: "8px",
              overflowX: "auto",
              margin: "0 0 16px",
            }}
          >
            {error.message}
          </pre>
        )}
        <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
          <button
            type="button"
            onClick={() => reset()}
            style={{
              padding: "10px 16px",
              borderRadius: "10px",
              border: "none",
              background: "#111827",
              color: "#ffffff",
              fontWeight: 600,
              fontSize: "14px",
              cursor: "pointer",
            }}
          >
            Try Again
          </button>
          <Link
            href="/"
            style={{
              padding: "10px 16px",
              borderRadius: "10px",
              border: "1px solid #d1d5db",
              background: "#ffffff",
              color: "#374151",
              textDecoration: "none",
              fontWeight: 600,
              fontSize: "14px",
            }}
          >
            Home
          </Link>
        </div>
      </section>
    </main>
  );
}
