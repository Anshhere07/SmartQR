import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { getAdminSession } from "@/lib/auth/session";
import { getPlatformOverviewAnalytics } from "@/lib/services/analytics.service";

export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const scopedBusinessId =
    session.role === "SUPER_ADMIN" ? null : session.businessId;
  const { dailyScans, monthlyScans, businessPerformance } =
    await getPlatformOverviewAnalytics(scopedBusinessId);

  const maxDaily = Math.max(1, ...dailyScans.map((d) => d.scans));
  const maxMonthly = Math.max(1, ...monthlyScans.map((m) => m.scans));

  return (
    <AdminShell session={session}>
      <div className="adm-header">
        <div>
          <h1 className="adm-title">Analytics</h1>
          <p className="adm-subtitle">
            Daily &amp; monthly QR scan trends, completion rates, and outbound Google click rates.
          </p>
        </div>
      </div>

      <div className="adm-form-grid">
        <div className="adm-card">
          <h2 className="adm-card-title">Daily QR Scans (Last 14 Days)</h2>
          {dailyScans.length === 0 ? (
            <p className="adm-subtitle">No scan events recorded yet.</p>
          ) : (
            dailyScans.map((item) => (
              <div key={item.period} className="adm-bar-row">
                <span style={{ width: 90 }}>{item.period}</span>
                <div className="adm-bar-track">
                  <div
                    className="adm-bar-fill"
                    style={{ width: `${(item.scans / maxDaily) * 100}%` }}
                  />
                </div>
                <strong style={{ width: 32, textAlign: "right" }}>{item.scans}</strong>
              </div>
            ))
          )}
        </div>

        <div className="adm-card">
          <h2 className="adm-card-title">Monthly QR Scans (Last 6 Months)</h2>
          {monthlyScans.length === 0 ? (
            <p className="adm-subtitle">No scan events recorded yet.</p>
          ) : (
            monthlyScans.map((item) => (
              <div key={item.period} className="adm-bar-row">
                <span style={{ width: 90 }}>{item.period}</span>
                <div className="adm-bar-track">
                  <div
                    className="adm-bar-fill"
                    style={{ width: `${(item.scans / maxMonthly) * 100}%` }}
                  />
                </div>
                <strong style={{ width: 32, textAlign: "right" }}>{item.scans}</strong>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="adm-card">
        <h2 className="adm-card-title">Conversion &amp; Outbound Click Rates</h2>
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Business</th>
                <th>QR Scans</th>
                <th>Sessions</th>
                <th>Completion Rate</th>
                <th>Draft Selection Rate</th>
                <th>Google Outbound Click Rate</th>
              </tr>
            </thead>
            <tbody>
              {businessPerformance.map((row) => (
                <tr key={row.businessId}>
                  <td>
                    <strong>{row.name}</strong>
                  </td>
                  <td>{row.qrScans}</td>
                  <td>{row.feedbackSessions}</td>
                  <td>{row.feedbackCompletionRate}%</td>
                  <td>{row.draftSelectionRate}%</td>
                  <td>{row.googleOutboundClickRate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}
