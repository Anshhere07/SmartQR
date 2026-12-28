import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { BusinessListClient } from "@/components/admin/BusinessListClient";
import { getAdminSession } from "@/lib/auth/session";
import { listBusinesses } from "@/lib/services/business.service";

export const dynamic = "force-dynamic";

export default async function AdminBusinessesPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const scopedBusinessId =
    session.role === "SUPER_ADMIN" ? null : session.businessId;
  const businesses = await listBusinesses(scopedBusinessId);

  return (
    <AdminShell session={session}>
      <BusinessListClient
        initialBusinesses={businesses}
        isSuperAdmin={session.role === "SUPER_ADMIN"}
      />
    </AdminShell>
  );
}
