import { notFound } from "next/navigation";
import { CustomerFlow } from "@/components/customer/CustomerFlow";
import { getPublicBusinessBySlug, NotFoundError } from "@/lib/services/business.service";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ qr?: string }>;
}

export default async function BusinessFeedbackEntryPage({
  params,
  searchParams,
}: PageProps) {
  const { slug } = await params;
  const { qr } = await searchParams;

  try {
    const business = await getPublicBusinessBySlug(slug);
    return <CustomerFlow business={business} qrCode={qr} />;
  } catch (err) {
    if (err instanceof NotFoundError) {
      notFound();
    }
    throw err;
  }
}
