import { redirect } from "next/navigation";
import { QrUnavailableView } from "@/components/routing/QrUnavailableView";
import {
  classifyErrorCategory,
  logServerError,
} from "@/lib/logging/server-logger";
import { resolveQrRoute } from "@/lib/services/routing.service";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ code: string }>;
}

export default async function DynamicQrCodeRoutePage({ params }: PageProps) {
  const { code } = await params;
  let result;
  try {
    result = await resolveQrRoute(code);
  } catch (error) {
    logServerError({
      qrCode: code,
      operation: "resolveQrRoute",
      errorCategory: classifyErrorCategory(error),
      status: 500,
      error,
    });
    throw error;
  }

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
