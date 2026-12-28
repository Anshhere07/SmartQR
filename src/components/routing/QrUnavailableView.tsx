interface QrUnavailableViewProps {
  reason: "not_found" | "inactive";
  businessName?: string;
}

export function QrUnavailableView({
  reason,
  businessName,
}: QrUnavailableViewProps) {
  const title =
    reason === "inactive"
      ? "QR Code Temporarily Inactive"
      : "QR Code Not Found";

  const message =
    reason === "inactive"
      ? `${businessName ?? "This business"} has temporarily deactivated this QR code.`
      : "This SmartQR link is invalid, expired, or has been removed.";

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
          {title}
        </h1>
        <p style={{ fontSize: "14px", color: "#4b5563", margin: 0, lineHeight: 1.5 }}>
          {message}
        </p>
      </section>
    </main>
  );
}
