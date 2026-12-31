import Link from "next/link";
import { prisma } from "@/lib/db/prisma";
import "./home.css";

export const dynamic = "force-dynamic";

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

export default async function HomePage() {
  const businesses = await prisma.business.findMany({
    where: { isActive: true },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      category: true,
      location: true,
      logoUrl: true,
      primaryColor: true,
    },
  });

  return (
    <main className="hm-shell">
      <div className="hm-container">
        <header className="hm-topbar">
          <div>
            <h1 className="hm-brand">SmartQR</h1>
            <p className="hm-tagline">
              Multi-business QR feedback and Google Review assistance platform
            </p>
          </div>
          <Link href="/admin/login" className="hm-admin-link">
            Admin Dashboard
          </Link>
        </header>

        <div className="hm-main-grid">
          <section aria-labelledby="businesses-heading">
            <div className="hm-section-header">
              <h2 id="businesses-heading" className="hm-section-title">
                Active Businesses
              </h2>
              <span className="hm-section-count">
                {businesses.length} {businesses.length === 1 ? "business" : "businesses"}
              </span>
            </div>

            {businesses.length === 0 ? (
              <div className="hm-biz-card">
                <p className="hm-biz-location">
                  No active businesses configured yet. Sign in to the Admin Dashboard to add one.
                </p>
              </div>
            ) : (
              <div className="hm-biz-grid">
                {businesses.map((biz) => (
                  <article key={biz.id} className="hm-biz-card">
                    <div>
                      <div className="hm-biz-top">
                        {biz.logoUrl ? (
                          <img
                            src={biz.logoUrl}
                            alt={`${biz.name} logo`}
                            className="hm-biz-logo"
                          />
                        ) : (
                          <div
                            className="hm-biz-avatar"
                            style={{ background: biz.primaryColor || "#111827" }}
                            aria-hidden="true"
                          >
                            {getInitials(biz.name)}
                          </div>
                        )}
                        <div>
                          <p className="hm-biz-category">{biz.category}</p>
                          <h3 className="hm-biz-name">{biz.name}</h3>
                        </div>
                      </div>
                      <p className="hm-biz-location" style={{ marginTop: 12 }}>
                        {biz.location}
                      </p>
                    </div>

                    <Link href={`/r/${biz.slug}`} className="hm-biz-cta">
                      Open SmartQR
                    </Link>
                  </article>
                ))}
              </div>
            )}
          </section>

          <aside aria-labelledby="experience-smartqr-heading" className="hm-qr-card">
            <h2 id="experience-smartqr-heading" className="hm-qr-title">
              Experience SmartQR
            </h2>
            <p className="hm-qr-desc">
              Scan the QR code to explore the SmartQR experience.
            </p>
            <div className="hm-qr-frame">
              <img
                src="/magnumcare-homepage-qr.png"
                alt="MagnumCare SmartQR Homepage QR Code"
                width={184}
                height={184}
                style={{ display: "block", width: "184px", height: "184px" }}
              />
            </div>
            <a
              href="/magnumcare-homepage-qr.png"
              download="magnumcare-homepage-qr.png"
              className="hm-qr-download"
            >
              Download QR Code
            </a>
          </aside>
        </div>
      </div>
    </main>
  );
}
