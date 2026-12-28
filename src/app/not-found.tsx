import Link from "next/link";

export default function NotFoundPage() {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
      }}
    >
      <section
        style={{
          maxWidth: "420px",
          width: "100%",
          background: "#ffffff",
          border: "1px solid #e5e7eb",
          borderRadius: "12px",
          padding: "28px",
          textAlign: "center",
        }}
      >
        <h1 style={{ fontSize: "20px", fontWeight: 600, margin: "0 0 8px" }}>
          Page Not Found
        </h1>
        <p style={{ fontSize: "14px", color: "#4b5563", margin: "0 0 16px", lineHeight: 1.5 }}>
          The requested page does not exist.
        </p>
        <Link
          href="/"
          style={{
            fontSize: "14px",
            fontWeight: 600,
            color: "#111827",
          }}
        >
          Return to SmartQR Home
        </Link>
      </section>
    </main>
  );
}
