import { redirect } from "next/navigation";
import { QrUnavailableView } from "@/components/routing/QrUnavailableView";
import { resolveSlugRoute } from "@/lib/services/routing.service";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export default async function DynamicSlugRoutePage({ params }: PageProps) {
  const { slug } = await params;
  const result = await resolveSlugRoute(slug);

  if (result.status === "unavailable") {
    return (
      <QrUnavailableView
        reason={result.reason}
        businessName={result.businessName}
      />
    );
  }

  redirect(`/b/${result.business.slug}`);
}
