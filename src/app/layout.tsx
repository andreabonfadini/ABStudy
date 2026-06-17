import type { Metadata } from "next";
import { Crimson_Text, Inter } from "next/font/google";
import { Providers } from "@/components/Providers";
import "./globals.css";

const crimson = Crimson_Text({
  variable: "--font-crimson",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "ABStudy — Slide corsi",
  description: "Organizza slide universitarie, note e progresso di lettura",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="it"
      className={`${crimson.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-zinc-50 font-sans text-base leading-relaxed text-foreground">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
