import { redirect } from "next/navigation";
import { QrUnavailableView } from "@/components/routing/QrUnavailableView";
import {
  classifyErrorCategory,
  logServerError,
} from "@/lib/logging/server-logger";
import { resolveSlugRoute } from "@/lib/services/routing.service";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export default async function DynamicSlugRoutePage({ params }: PageProps) {
  const { slug } = await params;
  let result;
  try {
    result = await resolveSlugRoute(slug);
  } catch (error) {
    logServerError({
      businessSlug: slug,
      operation: "resolveSlugRoute",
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

  redirect(`/b/${result.business.slug}`);
}
