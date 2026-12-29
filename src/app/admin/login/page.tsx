"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import "@/components/admin/admin.css";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error ?? "Login failed");
      }
      router.push("/admin");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
        background: "#f3f4f6",
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="adm-card"
        style={{ width: "100%", maxWidth: 400 }}
      >
        <h1 className="adm-title" style={{ marginBottom: 4 }}>
          SmartQR Admin Login
        </h1>
        <p className="adm-subtitle" style={{ marginBottom: 18 }}>
          Sign in to manage businesses, QR codes, and analytics.
        </p>

        {error && <div className="adm-error">{error}</div>}

        <div className="adm-field">
          <label htmlFor="email" className="adm-label">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            className="adm-input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@smartqr.local"
          />
        </div>

        <div className="adm-field">
          <label htmlFor="password" className="adm-label">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="adm-input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="adm-btn adm-btn-primary"
          style={{ width: "100%", justifyContent: "center", marginTop: 8 }}
        >
          {loading ? "Signing in..." : "Sign In"}
        </button>
      </form>
    </main>
  );
}
