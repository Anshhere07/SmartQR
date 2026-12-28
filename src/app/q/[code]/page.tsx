import { redirect } from "next/navigation";
import { QrUnavailableView } from "@/components/routing/QrUnavailableView";
import { resolveQrRoute } from "@/lib/services/routing.service";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ code: string }>;
}

export default async function DynamicQrCodeRoutePage({ params }: PageProps) {
  const { code } = await params;
  const result = await resolveQrRoute(code);

  if (result.status === "unavailable") {
    return (
      <QrUnavailableView
        reason={result.reason}
        businessName={result.businessName}
      />
    );
  }

  redirect(`/b/${result.business.slug}?qr=${encodeURIComponent(result.qrCode ?? "")}`);
}
