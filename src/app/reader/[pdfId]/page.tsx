import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { ReaderClient } from "@/components/ReaderClient";

type Props = {
  params: Promise<{ pdfId: string }>;
  searchParams: Promise<{ page?: string }>;
};

export default async function ReaderPage({ params, searchParams }: Props) {
  const session = await auth();
  if (!session) redirect("/login");

  const { pdfId } = await params;
  const { page } = await searchParams;
  const initialPage = page ? parseInt(page, 10) : undefined;

  return <ReaderClient pdfId={pdfId} initialPage={initialPage} />;
}
