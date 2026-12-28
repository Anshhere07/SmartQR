import { notFound, redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { BusinessWorkspaceClient } from "@/components/admin/BusinessWorkspaceClient";
import {
  assertBusinessAccess,
  AuthorizationError,
  getAdminSession,
} from "@/lib/auth/session";
import { getBusinessById, NotFoundError } from "@/lib/services/business.service";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ businessId: string }>;
}

export default async function AdminBusinessDetailPage({ params }: PageProps) {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const { businessId } = await params;

  try {
    assertBusinessAccess(session, businessId);
    const business = await getBusinessById(businessId);
    return (
      <AdminShell session={session}>
        <BusinessWorkspaceClient
          initialBusiness={business}
          isSuperAdmin={session.role === "SUPER_ADMIN"}
        />
      </AdminShell>
    );
  } catch (err) {
    if (err instanceof AuthorizationError) {
      redirect("/admin");
    }
    if (err instanceof NotFoundError) {
      notFound();
    }
    throw err;
  }
}
