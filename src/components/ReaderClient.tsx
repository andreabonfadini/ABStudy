"use client";

import dynamic from "next/dynamic";

const PdfReader = dynamic(
  () => import("@/components/PdfReader").then((m) => m.PdfReader),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-screen items-center justify-center text-zinc-500">
        Caricamento lettore...
      </div>
    ),
  }
);

type Props = {
  pdfId: string;
  initialPage?: number;
};

export function ReaderClient({ pdfId, initialPage }: Props) {
  return <PdfReader pdfId={pdfId} initialPage={initialPage} />;
}
