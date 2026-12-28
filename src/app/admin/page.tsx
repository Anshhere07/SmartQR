import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { getAdminSession } from "@/lib/auth/session";
import { getPlatformOverviewAnalytics } from "@/lib/services/analytics.service";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const scopedBusinessId =
    session.role === "SUPER_ADMIN" ? null : session.businessId;
  const overview = await getPlatformOverviewAnalytics(scopedBusinessId);
  const { summary, businessPerformance } = overview;

  return (
    <AdminShell session={session}>
      <div className="adm-header">
        <div>
          <h1 className="adm-title">Dashboard Overview</h1>
          <p className="adm-subtitle">
            Multi-business QR scan, feedback session, and Google outbound link metrics.
          </p>
        </div>
        {session.role === "SUPER_ADMIN" && (
          <Link href="/admin/businesses" className="adm-btn adm-btn-primary">
            Manage Businesses
          </Link>
        )}
      </div>

      <div className="adm-note">
        <strong>Measurement Policy:</strong> &ldquo;Google Review Link Clicks&rdquo;
        tracks outbound redirects to a business&apos;s Google Review URL. SmartQR does
        not claim or verify whether a customer actually published a review on Google.
      </div>

      <div className="adm-grid-kpi">
        <div className="adm-kpi-card">
          <div className="adm-kpi-label">Registered Businesses</div>
          <div className="adm-kpi-value">{summary.totalBusinesses}</div>
        </div>
        <div className="adm-kpi-card">
          <div className="adm-kpi-label">Active Businesses</div>
          <div className="adm-kpi-value">{summary.activeBusinesses}</div>
        </div>
        <div className="adm-kpi-card">
          <div className="adm-kpi-label">Total QR Codes</div>
          <div className="adm-kpi-value">{summary.totalQrCodes}</div>
        </div>
        <div className="adm-kpi-card">
          <div className="adm-kpi-label">Total QR Scans</div>
          <div className="adm-kpi-value">{summary.totalQrScans}</div>
        </div>
        <div className="adm-kpi-card">
          <div className="adm-kpi-label">Feedback Sessions</div>
          <div className="adm-kpi-value">{summary.uniqueFeedbackSessions}</div>
        </div>
        <div className="adm-kpi-card">
          <div className="adm-kpi-label">Drafts Generated</div>
          <div className="adm-kpi-value">{summary.reviewDraftsGenerated}</div>
        </div>
        <div className="adm-kpi-card">
          <div className="adm-kpi-label">Google Link Clicks</div>
          <div className="adm-kpi-value">{summary.googleLinkClicks}</div>
        </div>
      </div>

      <div className="adm-card">
        <h2 className="adm-card-title">Business-Wise Analytics</h2>
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Business</th>
                <th>Category</th>
                <th>Status</th>
                <th>QR Codes</th>
                <th>QR Scans</th>
                <th>Sessions</th>
                <th>Drafts</th>
                <th>Google Link Clicks</th>
              </tr>
            </thead>
            <tbody>
              {businessPerformance.map((row) => (
                <tr key={row.businessId}>
                  <td>
                    <Link
                      href={`/admin/businesses/${row.businessId}`}
                      style={{ fontWeight: 600, color: "#0f172a" }}
                    >
                      {row.name}
                    </Link>
                  </td>
                  <td>{row.category}</td>
                  <td>
                    <span
                      className={`adm-badge ${
                        row.isActive ? "adm-badge-green" : "adm-badge-gray"
                      }`}
                    >
                      {row.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td>{row.qrCodesCount}</td>
                  <td>{row.qrScans}</td>
                  <td>{row.feedbackSessions}</td>
                  <td>{row.draftsGenerated}</td>
                  <td>{row.googleLinkClicks}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}
