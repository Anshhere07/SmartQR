import Link from "next/link";

export default function HomePage() {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px 16px",
        background: "#f9fafb",
      }}
    >
      <div
        style={{
          maxWidth: "820px",
          width: "100%",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
          gap: "20px",
          alignItems: "stretch",
        }}
      >
        <section
          style={{
            background: "#ffffff",
            border: "1px solid #e5e7eb",
            borderRadius: "16px",
            padding: "28px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            textAlign: "center",
          }}
        >
          <h1 style={{ fontSize: "26px", fontWeight: 700, margin: "0 0 8px", color: "#111827" }}>
            SmartQR
          </h1>
          <p
            style={{
              fontSize: "14px",
              color: "#4b5563",
              margin: "0 0 22px",
              lineHeight: 1.5,
            }}
          >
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

        <section
          aria-labelledby="experience-smartqr-heading"
          style={{
            background: "#ffffff",
            border: "1px solid #e5e7eb",
            borderRadius: "16px",
            padding: "28px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
          }}
        >
          <h2
            id="experience-smartqr-heading"
            style={{ fontSize: "20px", fontWeight: 700, margin: "0 0 6px", color: "#111827" }}
          >
            Experience SmartQR
          </h2>
          <p
            style={{
              fontSize: "13px",
              color: "#4b5563",
              margin: "0 0 16px",
              lineHeight: 1.45,
            }}
          >
            Scan the QR code to explore the SmartQR experience.
          </p>

          <div
            style={{
              background: "#ffffff",
              padding: "16px",
              borderRadius: "14px",
              border: "1px solid #e5e7eb",
              marginBottom: "16px",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <img
              src="/magnumcare-homepage-qr.png"
              alt="MagnumCare SmartQR Homepage QR Code"
              width={200}
              height={200}
              style={{ display: "block", width: "200px", height: "200px" }}
            />
          </div>

          <a
            href="/magnumcare-homepage-qr.png"
            download="magnumcare-homepage-qr.png"
            style={{
              padding: "10px 18px",
              borderRadius: "10px",
              background: "#111827",
              color: "#ffffff",
              textDecoration: "none",
              fontWeight: 600,
              fontSize: "13px",
              display: "inline-block",
            }}
          >
            Download QR Code
          </a>
        </section>
      </div>
    </main>
  );
}
