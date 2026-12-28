"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import type { AdminSessionPayload } from "@/lib/auth/session";
import "./admin.css";

interface AdminShellProps {
  session: AdminSessionPayload;
  children: ReactNode;
}

export function AdminShell({ session, children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  return (
    <div className="adm-layout">
      <aside className="adm-sidebar">
        <div className="adm-brand">SmartQR Admin</div>
        <nav className="adm-nav" aria-label="Admin navigation">
          <Link
            href="/admin"
            className={`adm-nav-link ${pathname === "/admin" ? "is-active" : ""}`}
          >
            Overview
          </Link>
          <Link
            href="/admin/businesses"
            className={`adm-nav-link ${pathname.startsWith("/admin/businesses") ? "is-active" : ""}`}
          >
            Businesses
          </Link>
          <Link
            href="/admin/analytics"
            className={`adm-nav-link ${pathname === "/admin/analytics" ? "is-active" : ""}`}
          >
            Analytics
          </Link>
        </nav>

        <div className="adm-sidebar-footer">
          <div style={{ fontWeight: 600, color: "#ffffff", marginBottom: 2 }}>
            {session.name || session.email}
          </div>
          <div style={{ marginBottom: 10 }}>{session.role}</div>
          <button
            type="button"
            className="adm-btn adm-btn-secondary"
            style={{ width: "100%", justifyContent: "center" }}
            onClick={handleLogout}
          >
            Sign Out
          </button>
        </div>
      </aside>
      <main className="adm-main">{children}</main>
    </div>
  );
}
