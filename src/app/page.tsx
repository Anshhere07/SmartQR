import Link from "next/link";

export default function HomePage() {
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
          maxWidth: "460px",
          width: "100%",
          background: "#ffffff",
          border: "1px solid #e5e7eb",
          borderRadius: "16px",
          padding: "28px",
          textAlign: "center",
        }}
      >
        <h1 style={{ fontSize: "24px", fontWeight: 700, margin: "0 0 8px" }}>
          SmartQR
        </h1>
        <p style={{ fontSize: "14px", color: "#4b5563", margin: "0 0 20px", lineHeight: 1.5 }}>
          Multi-business QR customer feedback and Google Review assistance platform.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <Link
            href="/r/veda-clothing"
            style={{
              padding: "12px 16px",
              borderRadius: "10px",
              background: "#111827",
              color: "#ffffff",
              textDecoration: "none",
              fontWeight: 600,
              fontSize: "14px",
            }}
          >
            Open Veda Clothing SmartQR
          </Link>
          <Link
            href="/admin/login"
            style={{
              padding: "12px 16px",
              borderRadius: "10px",
              border: "1px solid #d1d5db",
              background: "#ffffff",
              color: "#374151",
              textDecoration: "none",
              fontWeight: 600,
              fontSize: "14px",
            }}
          >
            Admin Dashboard Login
          </Link>
        </div>
      </section>
    </main>
  );
}
